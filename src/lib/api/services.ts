import { apiRequest } from "./client";
import type {
  AdjustStockPayload,
  Appointment,
  AppointmentStatus,
  Category,
  CategoryPayload,
  CmsItem,
  CmsItemPayload,
  CmsSectionType,
  Coupon,
  CouponPayload,
  DashboardData,
  Enquiry,
  EnquiryStatus,
  ExchangeRequest,
  ExchangeUpdatePayload,
  HealthStatus,
  InventoryAuditLog,
  LoginPayload,
  LoginResponseData,
  LogoutPayload,
  LowStockProduct,
  MetalRate,
  MetalRateHistoryPoint,
  MetalRatePayload,
  Order,
  PaginatedResult,
  PricingBreakup,
  PricingBreakupPayload,
  Product,
  ProductListParams,
  ProductPayload,
  ReturnRequest,
  ReturnUpdatePayload,
  Review,
  SalesReportData,
  SupportPriority,
  SupportStatus,
  SupportTicket,
  UpdateOrderStatusPayload,
  UploadResponseData,
  User,
} from "./types";
import { extractArray, extractPagination } from "@/lib/utils";

// ---------------------------------------------------------------------------
// 1. Health
// ---------------------------------------------------------------------------
export const healthService = {
  check: () => apiRequest<HealthStatus>("/health", { skipAuth: true, skipRefresh: true }),
};

// ---------------------------------------------------------------------------
// 2. Auth
// ---------------------------------------------------------------------------
export const authService = {
  me: () => apiRequest<{ user: User }>("/auth/me"),

  login: (payload: LoginPayload) =>
    apiRequest<LoginResponseData>("/auth/login", {
      method: "POST",
      body: payload,
      skipAuth: true,
      skipRefresh: true,
    }),

  refresh: () =>
    apiRequest<{ accessToken: string; user?: User }>("/auth/refresh", {
      method: "POST",
      skipAuth: true,
      skipRefresh: true,
    }),

  logout: (payload: LogoutPayload = {}) =>
    apiRequest<null>("/auth/logout", {
      method: "POST",
      body: payload,
      skipRefresh: true,
    }),

  forgotPassword: (email: string) =>
    apiRequest<null>("/auth/forgot-password", {
      method: "POST",
      body: { email },
      skipAuth: true,
      skipRefresh: true,
    }),

  resetPassword: (payload: { token: string; password: string }) =>
    apiRequest<null>("/auth/reset-password", {
      method: "POST",
      body: payload,
      skipAuth: true,
      skipRefresh: true,
    }),
};

// ---------------------------------------------------------------------------
// 3. Dashboard & Reports
// ---------------------------------------------------------------------------
export const dashboardService = {
  getOverview: () => apiRequest<DashboardData>("/admin/dashboard"),

  getSalesReport: (startDate: string, endDate: string) =>
    apiRequest<SalesReportData>("/admin/reports/sales", {
      query: { startDate, endDate },
    }),
};

// ---------------------------------------------------------------------------
// 4. Categories
// ---------------------------------------------------------------------------
export const categoryService = {
  listAdmin: async (): Promise<Category[]> => {
    const res = await apiRequest<unknown>("/categories/admin");
    return extractArray<Category>(res.data, ["categories"]);
  },

  getByIdOrSlug: (idOrSlug: string) =>
    apiRequest<Category>(`/categories/${encodeURIComponent(idOrSlug)}`, {
      skipAuth: true,
    }),

  create: (payload: CategoryPayload) =>
    apiRequest<Category>("/categories", {
      method: "POST",
      body: payload,
    }),

  update: (id: string, payload: Partial<CategoryPayload>) =>
    apiRequest<Category>(`/categories/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),

  remove: (id: string) =>
    apiRequest<null>(`/categories/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

// ---------------------------------------------------------------------------
// 5. Products
// ---------------------------------------------------------------------------
export const productService = {
  listAdmin: async (params: ProductListParams): Promise<PaginatedResult<Product>> => {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const res = await apiRequest<unknown>("/products/admin", {
      query: {
        page,
        limit,
        q: params.q,
        search: params.search,
        category: params.category,
        metal: params.metal,
        purity: params.purity,
        occasion: params.occasion,
        status: params.status,
        isBisHallmarked: params.isBisHallmarked,
        isFeatured: params.isFeatured,
        isBestSeller: params.isBestSeller,
        isBridal: params.isBridal,
        isNew: params.isNew,
        inStock: params.inStock,
        minWeight: params.minWeight,
        maxWeight: params.maxWeight,
        minPrice: params.minPrice,
        maxPrice: params.maxPrice,
        sort: params.sort,
      },
    });
    const items = extractArray<Product>(res.data, ["products"]);
    const meta = extractPagination(res.data, page, limit, items.length);
    return { items, ...meta };
  },

  getBySlug: (slug: string) =>
    apiRequest<Product>(`/products/${encodeURIComponent(slug)}`),

  getRelated: async (slug: string): Promise<Product[]> => {
    const res = await apiRequest<unknown>(`/products/${encodeURIComponent(slug)}/related`, {
      skipAuth: true,
    });
    return extractArray<Product>(res.data, ["products"]);
  },

  create: (payload: ProductPayload) =>
    apiRequest<Product>("/products", {
      method: "POST",
      body: payload,
    }),

  update: (id: string, payload: Partial<ProductPayload>) =>
    apiRequest<Product>(`/products/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),

  remove: (id: string) =>
    apiRequest<null>(`/products/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

// ---------------------------------------------------------------------------
// 6. Live Metal Rates & Dynamic Pricing
// ---------------------------------------------------------------------------
export const rateService = {
  list: async (params?: { metal?: string; purity?: string }): Promise<MetalRate[]> => {
    const res = await apiRequest<unknown>("/rates", {
      query: { metal: params?.metal, purity: params?.purity },
    });
    return extractArray<MetalRate>(res.data, ["rates"]);
  },

  upsert: (payload: MetalRatePayload) =>
    apiRequest<MetalRate>("/rates", {
      method: "PUT",
      body: payload,
    }),

  history: async (metal: string, purity: string): Promise<MetalRateHistoryPoint[]> => {
    const res = await apiRequest<unknown>(
      `/rates/${encodeURIComponent(metal)}/${encodeURIComponent(purity)}/history`
    );
    return extractArray<MetalRateHistoryPoint>(res.data, ["history", "rates"]);
  },
};

export const pricingService = {
  getBreakup: (payload: PricingBreakupPayload) =>
    apiRequest<PricingBreakup>("/pricing/breakup", {
      method: "POST",
      body: payload,
      skipAuth: true,
    }),
};

// ---------------------------------------------------------------------------
// 7. Inventory
// ---------------------------------------------------------------------------
export const inventoryService = {
  getLowStock: async (
    threshold = 5,
    page = 1,
    limit = 20
  ): Promise<PaginatedResult<LowStockProduct>> => {
    const res = await apiRequest<unknown>("/admin/inventory/low-stock", {
      query: { threshold, page, limit },
    });
    const items = extractArray<LowStockProduct>(res.data, ["products", "lowStockProducts"]);
    const meta = extractPagination(res.data, page, limit, items.length);
    return { items, ...meta };
  },

  adjustStock: (productId: string, payload: AdjustStockPayload) =>
    apiRequest<Product>(`/admin/inventory/${encodeURIComponent(productId)}/stock`, {
      method: "PATCH",
      body: payload,
    }),

  getAuditLogs: async (params: {
    page?: number;
    limit?: number;
    productId?: string;
  }): Promise<PaginatedResult<InventoryAuditLog>> => {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const res = await apiRequest<unknown>("/admin/inventory/audit-logs", {
      query: { page, limit, productId: params.productId },
    });
    const items = extractArray<InventoryAuditLog>(res.data, ["logs", "auditLogs"]);
    const meta = extractPagination(res.data, page, limit, items.length);
    return { items, ...meta };
  },
};

// ---------------------------------------------------------------------------
// 8. Orders, Returns & Exchanges
// ---------------------------------------------------------------------------
export const orderService = {
  listAdmin: async (params: {
    page?: number;
    limit?: number;
    status?: string;
    paymentStatus?: string;
  }): Promise<PaginatedResult<Order>> => {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const res = await apiRequest<unknown>("/orders/admin", {
      query: {
        page,
        limit,
        status: params.status,
        paymentStatus: params.paymentStatus,
      },
    });
    const items = extractArray<Order>(res.data, ["orders"]);
    const meta = extractPagination(res.data, page, limit, items.length);
    return { items, ...meta };
  },

  getAdminDetail: (orderId: string) =>
    apiRequest<Order>(`/orders/admin/${encodeURIComponent(orderId)}`),

  updateStatus: (orderId: string, payload: UpdateOrderStatusPayload) =>
    apiRequest<Order>(`/orders/${encodeURIComponent(orderId)}/status`, {
      method: "PATCH",
      body: payload,
    }),

  listReturnsAdmin: async (params: {
    page?: number;
    limit?: number;
    status?: string;
    refundStatus?: string;
  }): Promise<PaginatedResult<ReturnRequest>> => {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const res = await apiRequest<unknown>("/orders/returns/admin", {
      query: {
        page,
        limit,
        status: params.status,
        refundStatus: params.refundStatus,
      },
    });
    const items = extractArray<ReturnRequest>(res.data, ["returns", "returnRequests"]);
    const meta = extractPagination(res.data, page, limit, items.length);
    return { items, ...meta };
  },

  updateReturn: (returnId: string, payload: ReturnUpdatePayload) =>
    apiRequest<ReturnRequest>(`/orders/returns/${encodeURIComponent(returnId)}`, {
      method: "PATCH",
      body: payload,
    }),

  listExchangesAdmin: async (params: {
    page?: number;
    limit?: number;
    status?: string;
  }): Promise<PaginatedResult<ExchangeRequest>> => {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const res = await apiRequest<unknown>("/orders/exchanges/admin", {
      query: {
        page,
        limit,
        status: params.status,
      },
    });
    const items = extractArray<ExchangeRequest>(res.data, ["exchanges", "exchangeRequests"]);
    const meta = extractPagination(res.data, page, limit, items.length);
    return { items, ...meta };
  },

  updateExchange: (exchangeId: string, payload: ExchangeUpdatePayload) =>
    apiRequest<ExchangeRequest>(`/orders/exchanges/${encodeURIComponent(exchangeId)}`, {
      method: "PATCH",
      body: payload,
    }),
};

// ---------------------------------------------------------------------------
// 9. Coupons
// ---------------------------------------------------------------------------
export const couponService = {
  list: async (): Promise<Coupon[]> => {
    const res = await apiRequest<unknown>("/coupons");
    return extractArray<Coupon>(res.data, ["coupons"]);
  },

  create: (payload: CouponPayload) =>
    apiRequest<Coupon>("/coupons", {
      method: "POST",
      body: payload,
    }),

  update: (id: string, payload: Partial<CouponPayload>) =>
    apiRequest<Coupon>(`/coupons/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),

  remove: (id: string) =>
    apiRequest<null>(`/coupons/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

// ---------------------------------------------------------------------------
// 10. Customers / Users
// ---------------------------------------------------------------------------
export const userService = {
  listAdmin: async (params: {
    page?: number;
    limit?: number;
    role?: string;
    isActive?: boolean;
    search?: string;
  }): Promise<PaginatedResult<User>> => {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const res = await apiRequest<unknown>("/admin/users", {
      query: {
        page,
        limit,
        role: params.role,
        isActive: params.isActive,
        search: params.search,
      },
    });
    const items = extractArray<User>(res.data, ["users"]);
    const meta = extractPagination(res.data, page, limit, items.length);
    return { items, ...meta };
  },

  getDetail: (userId: string) =>
    apiRequest<User>(`/admin/users/${encodeURIComponent(userId)}`),

  updateStatus: (userId: string, isActive: boolean) =>
    apiRequest<User>(`/admin/users/${encodeURIComponent(userId)}/status`, {
      method: "PATCH",
      body: { isActive },
    }),
};

// ---------------------------------------------------------------------------
// 11. Reviews, Appointments, Enquiries & Support
// ---------------------------------------------------------------------------
export const reviewService = {
  listByProduct: async (
    productId: string,
    page = 1,
    limit = 20
  ): Promise<PaginatedResult<Review>> => {
    const res = await apiRequest<unknown>(`/reviews/product/${encodeURIComponent(productId)}`, {
      query: { page, limit },
      skipAuth: true,
    });
    const items = extractArray<Review>(res.data, ["reviews"]);
    const meta = extractPagination(res.data, page, limit, items.length);
    return { items, ...meta };
  },

  remove: (reviewId: string) =>
    apiRequest<null>(`/reviews/${encodeURIComponent(reviewId)}`, {
      method: "DELETE",
    }),
};

export const appointmentService = {
  listAdmin: async (status?: string): Promise<Appointment[]> => {
    const res = await apiRequest<unknown>("/appointments/admin", {
      query: { status },
    });
    return extractArray<Appointment>(res.data, ["appointments"]);
  },

  update: (id: string, payload: { status?: AppointmentStatus; adminNote?: string }) =>
    apiRequest<Appointment>(`/appointments/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),

  remove: (id: string) =>
    apiRequest<null>(`/appointments/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

export const enquiryService = {
  listAdmin: async (status?: string): Promise<Enquiry[]> => {
    const res = await apiRequest<unknown>("/enquiries/admin", {
      query: { status },
    });
    return extractArray<Enquiry>(res.data, ["enquiries"]);
  },

  update: (id: string, payload: { status?: EnquiryStatus; adminResponse?: string }) =>
    apiRequest<Enquiry>(`/enquiries/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),

  remove: (id: string) =>
    apiRequest<null>(`/enquiries/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

export const supportService = {
  listAdmin: async (params?: { status?: string; priority?: string }): Promise<SupportTicket[]> => {
    const res = await apiRequest<unknown>("/support/admin", {
      query: { status: params?.status, priority: params?.priority },
    });
    return extractArray<SupportTicket>(res.data, ["tickets", "supportTickets"]);
  },

  update: (
    id: string,
    payload: { status?: SupportStatus; priority?: SupportPriority; adminNote?: string }
  ) =>
    apiRequest<SupportTicket>(`/support/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),

  remove: (id: string) =>
    apiRequest<null>(`/support/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

// ---------------------------------------------------------------------------
// 12. Storefront CMS (/cms & /admin/cms/:type)
// ---------------------------------------------------------------------------
export const cmsService = {
  getStorefrontPublic: () =>
    apiRequest<Record<string, CmsItem[]>>("/cms/storefront", {
      skipAuth: true,
    }),

  listPublicByType: async (type: CmsSectionType): Promise<CmsItem[]> => {
    const res = await apiRequest<unknown>(`/cms/${encodeURIComponent(type)}`, {
      skipAuth: true,
    });
    return extractArray<CmsItem>(res.data, ["items", type]);
  },

  listAdmin: async (type: CmsSectionType): Promise<CmsItem[]> => {
    const res = await apiRequest<unknown>(`/admin/cms/${encodeURIComponent(type)}`);
    return extractArray<CmsItem>(res.data, ["items", type]);
  },

  create: (type: CmsSectionType, payload: CmsItemPayload) =>
    apiRequest<CmsItem>(`/admin/cms/${encodeURIComponent(type)}`, {
      method: "POST",
      body: payload,
    }),

  update: (type: CmsSectionType, id: string, payload: Partial<CmsItemPayload>) =>
    apiRequest<CmsItem>(`/admin/cms/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: payload,
    }),

  remove: (type: CmsSectionType, id: string) =>
    apiRequest<null>(`/admin/cms/${encodeURIComponent(type)}/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
};

// ---------------------------------------------------------------------------
// 13. Uploads (multipart/form-data with field name 'file')
// ---------------------------------------------------------------------------
export const uploadService = {
  uploadFile: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest<UploadResponseData>("/uploads", {
      method: "POST",
      body: formData,
    });
  },
};
