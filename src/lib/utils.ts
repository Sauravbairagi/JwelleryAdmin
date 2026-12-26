export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? "" : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  const csvLines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob([csvLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function safeId(item: { _id?: string; id?: string }): string {
  return item._id ?? item.id ?? "";
}

export function isFailedPaymentOrder(order: {
  paymentStatus?: string | null;
  status?: string | null;
}): boolean {
  const payment = String(order.paymentStatus ?? "").toLowerCase().trim();
  const status = String(order.status ?? "").toLowerCase().trim();
  return payment === "failed" || payment === "cancelled" || status === "failed";
}

export function extractArray<T>(input: unknown, keys: string[] = []): T[] {
  if (Array.isArray(input)) {
    return input as T[];
  }
  if (input && typeof input === "object") {
    const record = input as Record<string, unknown>;
    for (const key of ["items", "results", "docs", "data", ...keys]) {
      if (Array.isArray(record[key])) {
        return record[key] as T[];
      }
    }
  }
  return [];
}

export function extractEntity<T>(input: unknown, key: string): T | null {
  if (!input || typeof input !== "object") return null;
  const record = input as Record<string, unknown>;
  const nested = record[key];
  if (nested && typeof nested === "object" && !Array.isArray(nested)) {
    return nested as T;
  }
  return input as T;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function extractPagination(
  input: unknown,
  fallbackPage: number,
  fallbackLimit: number,
  itemCount: number
): PaginationMeta {
  if (input && typeof input === "object") {
    const record = input as Record<string, unknown>;
    const pagination =
      (record.pagination && typeof record.pagination === "object"
        ? (record.pagination as Record<string, unknown>)
        : null) ??
      (record.meta && typeof record.meta === "object"
        ? (record.meta as Record<string, unknown>)
        : null) ??
      record;

    const page = Number(pagination.page ?? fallbackPage) || fallbackPage;
    const limit = Number(pagination.limit ?? fallbackLimit) || fallbackLimit;
    const total = Number(pagination.total ?? pagination.totalDocs ?? pagination.count ?? itemCount);
    const computedPages = limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1;
    const totalPages = Number(pagination.totalPages ?? pagination.pages ?? computedPages) || computedPages;

    return {
      page,
      limit,
      total: Number.isFinite(total) ? total : itemCount,
      totalPages: Math.max(1, totalPages),
    };
  }
  return {
    page: fallbackPage,
    limit: fallbackLimit,
    total: itemCount,
    totalPages: 1,
  };
}
