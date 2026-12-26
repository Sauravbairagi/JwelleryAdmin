import type { ApiErrorResponse, ApiResponse, FieldError, RefreshResponseData } from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") || "http://localhost:5000/api/v1";

const ACCESS_TOKEN_KEY = "aurelia_admin_access_token";
const USER_KEY = "aurelia_admin_user";

let memoryToken: string | null = null;
let refreshPromise: Promise<string | null> | null = null;
let unauthorizedHandler: (() => void) | null = null;

export class ApiClientError extends Error {
  statusCode: number;
  errors: FieldError[];
  isNetworkError: boolean;

  constructor(
    message: string,
    statusCode: number,
    errors: FieldError[] = [],
    isNetworkError = false
  ) {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
    this.errors = errors;
    this.isNetworkError = isNetworkError;
  }

  getFieldErrorMap(): Record<string, string> {
    const map: Record<string, string> = {};
    for (const err of this.errors) {
      if (err.field && err.message && !map[err.field]) {
        map[err.field] = err.message;
      }
    }
    return map;
  }
}

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function getAccessToken(): string | null {
  if (memoryToken) return memoryToken;
  if (typeof window === "undefined") return null;
  try {
    const token = window.localStorage.getItem(ACCESS_TOKEN_KEY);
    memoryToken = token;
    return token;
  } catch {
    return null;
  }
}

export function setAccessToken(token: string | null): void {
  memoryToken = token;
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function getStoredUserRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(USER_KEY);
  } catch {
    return null;
  }
}

export function setStoredUserRaw(value: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (value) {
      window.localStorage.setItem(USER_KEY, value);
    } else {
      window.localStorage.removeItem(USER_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearSessionStorage(): void {
  setAccessToken(null);
  setStoredUserRaw(null);
}

/**
 * Single-flight silent refresh via POST /auth/refresh using httpOnly cookie.
 * Concurrent 401 responses await the exact same in-flight promise.
 */
async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        clearSessionStorage();
        return null;
      }

      const payload = (await response.json()) as Partial<ApiResponse<RefreshResponseData>>;
      const newToken = payload.data?.accessToken;
      if (!newToken) {
        clearSessionStorage();
        return null;
      }

      setAccessToken(newToken);
      if (payload.data?.user) {
        setStoredUserRaw(JSON.stringify(payload.data.user));
      }
      return newToken;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

export interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuth?: boolean;
  skipRefresh?: boolean;
  query?: Record<string, string | number | boolean | undefined | null>;
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${API_BASE_URL}${normalizedPath}`);
  if (query) {
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    });
  }
  return url.toString();
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
  const { body, skipAuth = false, skipRefresh = false, query, headers: customHeaders, ...rest } = options;

  const url = buildUrl(path, query);
  const headers = new Headers(customHeaders);

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (!skipAuth) {
    const token = getAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const executeFetch = async (overrideToken?: string): Promise<Response> => {
    if (overrideToken) {
      headers.set("Authorization", `Bearer ${overrideToken}`);
    }
    return fetch(url, {
      ...rest,
      headers,
      credentials: "include",
      body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
    });
  };

  let response: Response;
  try {
    response = await executeFetch();
  } catch {
    throw new ApiClientError(
      "Unable to reach the Aurelia backend API. Please confirm the server is running and try again.",
      0,
      [],
      true
    );
  }

  // Single-flight silent refresh on 401
  if (response.status === 401 && !skipAuth && !skipRefresh) {
    const refreshedToken = await refreshAccessTokenSingleFlight();
    if (refreshedToken) {
      try {
        response = await executeFetch(refreshedToken);
      } catch {
        throw new ApiClientError(
          "Network error while retrying authenticated request.",
          0,
          [],
          true
        );
      }
    } else {
      clearSessionStorage();
      unauthorizedHandler?.();
      throw new ApiClientError("Your session has expired. Please sign in again.", 401);
    }
  }

  let json: unknown = null;
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      json = await response.json();
    } catch {
      json = null;
    }
  }

  if (!response.ok) {
    const errorPayload = (json && typeof json === "object" ? json : {}) as Partial<ApiErrorResponse>;
    const errors = Array.isArray(errorPayload.errors)
      ? errorPayload.errors.filter(
          (item): item is FieldError =>
            Boolean(item && typeof item.field === "string" && typeof item.message === "string")
        )
      : [];
    const message =
      errorPayload.message ||
      (response.status === 403
        ? "You do not have permission to perform this action."
        : response.status === 404
        ? "Requested resource was not found."
        : `Request failed with status ${response.status}.`);
    throw new ApiClientError(message, errorPayload.statusCode ?? response.status, errors);
  }

  if (json && typeof json === "object" && "data" in json) {
    return json as ApiResponse<T>;
  }

  // Fallback for endpoints (like /health) that might return raw JSON
  return {
    success: true,
    statusCode: response.status,
    message: "OK",
    data: json as T,
  };
}
