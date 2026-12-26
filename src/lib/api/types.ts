// Core API envelope types

export interface FieldError {
  field: string;
  message: string;
}

export interface ApiResponse<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  statusCode: number;
  message: string;
  errors?: FieldError[];
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// Health
export interface HealthStatus {
  status?: string;
  uptime?: number;
  timestamp?: string;
  database?: string;
  environment?: string;
}

// Auth & Users
export type UserRole = "admin" | "customer" | "staff" | string;

export interface UserAddress {
  _id?: string;
  label?: string;
  fullName?: string;
  phone?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  pincode?: string;
  country?: string;
  isDefault?: boolean;
}

export interface User {
  _id: string;
  id?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone?: string;
  role: UserRole;
  ringSize?: string;
  occasionDate?: string;
  isActive?: boolean;
  isEmailVerified?: boolean;
  avatar?: string;
  orderCount?: number;
  totalSpent?: number;
  createdAt?: string;
  updatedAt?: string;
  lastLoginAt?: string;
  addresses?: UserAddress[];
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponseData {
  user: User;
  accessToken: string;
}

export interface RefreshResponseData {
  accessToken: string;
  user?: User;
}

export interface LogoutPayload {
  allSessions?: boolean;
}

// Dashboard
export interface OrderStatusBreakdownItem {
  status: string;
  count: number;
}

export interface LowStockProduct {
  _id: string;
  id?: string;
  sku?: string;
  name: string;
  stock: number;
  category?: string | { _id?: string; name?: string };
  metal?: string;
  purity?: string;
  images?: ProductImage[];
  price?: number;
  sellingPrice?: number;
  variants?: ProductVariant[];
}

export interface DashboardData {
  totalOrders: number;
  paidOrders: number;
  revenue: number;
  totalCustomers: number;
  totalProducts: number;
  activeProducts: number;
  lowStockCount: number;
  orderStatusBreakdown: Record<string, number> | OrderStatusBreakdownItem[];
  lowStockProducts?: LowStockProduct[];
}

// Sales Reports
export interface DailySalePoint {
  date: string;
  revenue: number;
  orders: number;
}

export interface TopSellingProduct {
  productId?: string;
  _id?: string;
  sku?: string;
  name: string;
  quantitySold: number;
  revenue: number;
  category?: string;
  image?: string;
}

export interface SalesReportData {
  revenue: number;
  paidOrders: number;
  averageOrderValue: number;
  dailySales: DailySalePoint[];
  topSellingProducts: TopSellingProduct[];
}

// Categories
export interface CategoryImage {
  url: string;
  alt?: string;
}

export interface Category {
  _id: string;
  id?: string;
  name: string;
  slug: string;
  description?: string;
  image?: string | CategoryImage | null;
  parent?: string | { _id?: string; name?: string; slug?: string } | null;
  isActive: boolean;
  displayOrder: number;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryPayload {
  name: string;
  slug?: string;
  description?: string;
  image?: CategoryImage;
  parent?: string | null;
  isActive?: boolean;
  displayOrder?: number;
}

// Products
export type MetalType =
  | "gold"
  | "silver"
  | "platinum"
  | "rose_gold"
  | "white_gold"
  | "mixed";

export type MakingChargeType = "flat" | "per_gram" | "percentage";
export type ProductStatus = "draft" | "active" | "inactive" | "archived";

export interface ProductWeights {
  grossWeightGrams: number;
  netWeightGrams: number;
  stoneWeightGrams?: number;
}

export interface MakingCharges {
  type: MakingChargeType;
  value: number;
}

export interface ProductStone {
  type?: string;
  name?: string;
  carat?: number;
  weightGrams?: number;
  clarity?: string;
  color?: string;
  cut?: string;
  count?: number;
  price?: number;
}

export interface ProductImage {
  url: string;
  alt?: string;
  isPrimary?: boolean;
  displayOrder?: number;
}

export interface ProductVariant {
  _id?: string;
  sku?: string;
  size?: string;
  metal?: string;
  purity?: string;
  weightGrams?: number;
  stock: number;
  priceAdjustment?: number;
}

export interface ProductHallmark {
  isBisHallmarked: boolean;
  huid?: string;
  bisLicenseNumber?: string;
  assayCenter?: string;
}

export interface Product {
  _id: string;
  id?: string;
  sku: string;
  name: string;
  slug: string;
  description?: string;
  category: string | { _id: string; name?: string; slug?: string };
  metal: MetalType;
  purity: string;
  weights: ProductWeights;
  makingCharges: MakingCharges;
  basePrice?: number;
  stones?: ProductStone[];
  images?: ProductImage[];
  variants?: ProductVariant[];
  stock: number;
  status: ProductStatus;
  isFeatured: boolean;
  isBestSeller?: boolean;
  isBridal?: boolean;
  isNew?: boolean;
  isBisHallmarked?: boolean;
  occasion?: string[];
  hallmark?: ProductHallmark;
  bisHallmark?: string;
  price?: number;
  computedPrice?: number;
  sellingPrice?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductPayload {
  sku: string;
  name: string;
  slug?: string;
  description?: string;
  category: string;
  metal: MetalType;
  purity: string;
  weights: ProductWeights;
  makingCharges: MakingCharges;
  basePrice?: number;
  stones?: ProductStone[];
  images?: ProductImage[];
  variants?: ProductVariant[];
  stock?: number;
  status?: ProductStatus;
  isFeatured?: boolean;
  isBestSeller?: boolean;
  isBridal?: boolean;
  isNew?: boolean;
  occasion?: string[];
  hallmark?: ProductHallmark;
  // bisHallmark?: string;
}

export interface ProductListParams {
  page?: number;
  limit?: number;
  q?: string;
  search?: string;
  category?: string;
  metal?: string;
  purity?: string;
  occasion?: string;
  status?: string;
  isBisHallmarked?: boolean;
  isFeatured?: boolean;
  isBestSeller?: boolean;
  isBridal?: boolean;
  isNew?: boolean;
  inStock?: boolean;
  minWeight?: string;
  maxWeight?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
}

// Live Metal Rates & Pricing Breakup
export interface MetalRate {
  _id?: string;
  id?: string;
  metal: MetalType | string;
  purity: string;
  ratePerGram: number;
  source?: string;
  effectiveDate?: string;
  isActive: boolean;
  note?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface MetalRatePayload {
  metal: string;
  purity: string;
  ratePerGram: number;
  source?: string;
  effectiveDate?: string;
  isActive?: boolean;
  note?: string;
}

export interface MetalRateHistoryPoint {
  _id?: string;
  metal?: string;
  purity?: string;
  ratePerGram: number;
  source?: string;
  effectiveDate?: string;
  note?: string;
  createdAt?: string;
}

export interface PricingBreakupPayload {
  productId?: string;
  slug?: string;
  variantId?: string;
  quantity?: number;
  discount?: {
    type: "flat" | "percentage";
    value: number;
  };
  shippingFee?: number;
  gstType?: "cgst_sgst" | "igst";
}

export interface PricingBreakup {
  metalRatePerGram?: number;
  metalValue?: number;
  stoneValue?: number;
  makingCharges?: number;
  subtotal?: number;
  discount?: number;
  taxableAmount?: number;
  cgst?: number;
  sgst?: number;
  igst?: number;
  gstAmount?: number;
  shippingFee?: number;
  grandTotal?: number;
  total?: number;
  [key: string]: unknown;
}

// Inventory (PATCH /admin/inventory/:productId/stock -> { quantityChange, reason, variantId? })
export interface AdjustStockPayload {
  quantityChange: number;
  reason: string;
  variantId?: string;
}

export interface InventoryAuditLog {
  _id: string;
  id?: string;
  productId?: string;
  product?: { _id?: string; name?: string; sku?: string };
  variantId?: string;
  previousStock?: number;
  newStock?: number;
  quantityChange?: number;
  reason?: string;
  note?: string;
  changedBy?: { _id?: string; name?: string; email?: string } | string;
  createdAt: string;
}

// Orders, Returns, Exchanges
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "failed"
  | "cancelled"
  | "expired";

export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "cancelled"
  | "refunded"
  | "partially_refunded";

export interface OrderTracking {
  carrier?: string;
  trackingNumber?: string;
  url?: string;
}

export interface OrderItem {
  _id?: string;
  product?: string | { _id?: string; name?: string; sku?: string; images?: ProductImage[] };
  productId?: string;
  name?: string;
  sku?: string;
  quantity: number;
  unitPrice?: number;
  price?: number;
  totalPrice?: number;
  variant?: { size?: string; metal?: string; purity?: string };
}

export interface Order {
  _id: string;
  id?: string;
  orderNumber?: string;
  user?: User | string;
  customerEmail?: string;
  customerName?: string;
  items: OrderItem[];
  subtotal?: number;
  discountAmount?: number;
  discount?: number;
  taxAmount?: number;
  gst?: number;
  shippingFee?: number;
  totalAmount?: number;
  total?: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod?: string;
  tracking?: OrderTracking;
  shippingAddress?: {
    name?: string;
    fullName?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    pincode?: string;
    country?: string;
  };
  couponCode?: string;
  statusHistory?: Array<{
    status: string;
    note?: string;
    updatedAt?: string;
    createdAt?: string;
  }>;
  createdAt: string;
  updatedAt?: string;
}

export interface UpdateOrderStatusPayload {
  status: OrderStatus;
  note?: string;
  tracking?: OrderTracking;
}

export type ReturnStatus = "requested" | "approved" | "rejected" | "picked_up" | "refunded";
export type RefundStatus = "pending" | "initiated" | "completed" | "failed";

export interface ReturnRequest {
  _id: string;
  id?: string;
  order?: Order | string;
  orderNumber?: string;
  user?: User | string;
  reason?: string;
  status: ReturnStatus;
  refundStatus: RefundStatus;
  refundAmount?: number;
  adminNote?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReturnUpdatePayload {
  status?: ReturnStatus;
  refundStatus?: RefundStatus;
  adminNote?: string;
}

export type ExchangeStatus = "requested" | "valued" | "approved" | "rejected" | "completed";

export interface ExchangeValuation {
  metalRatePerGram?: number;
  netWeightGrams?: number;
  deductionPercent?: number;
  exchangeValue?: number;
  note?: string;
}

export interface ExchangeRequest {
  _id: string;
  id?: string;
  order?: Order | string;
  orderNumber?: string;
  user?: User | string;
  reason?: string;
  status: ExchangeStatus;
  valuation?: ExchangeValuation;
  createdAt?: string;
  updatedAt?: string;
}

export interface ExchangeUpdatePayload {
  status?: ExchangeStatus;
  valuation?: ExchangeValuation;
}

// Coupons
export type DiscountType = "percentage" | "fixed";

export interface Coupon {
  _id: string;
  id?: string;
  code: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  maxDiscount?: number | null;
  minOrderAmount?: number;
  applicableCategories?: Array<string | { _id?: string; name?: string }>;
  usageLimit?: number | null;
  usedCount?: number;
  startsAt?: string;
  expiresAt?: string;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CouponPayload {
  code: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  maxDiscount?: number | null;
  minOrderAmount?: number;
  applicableCategories?: string[];
  usageLimit?: number | null;
  startsAt: string;
  expiresAt: string;
  isActive?: boolean;
}

// Reviews
export interface Review {
  _id: string;
  id?: string;
  product?: string | { _id?: string; name?: string; slug?: string };
  user?: User | string;
  rating: number;
  title?: string;
  comment: string;
  isVerifiedPurchase?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// Appointments
export type AppointmentStatus =
  | "pending"
  | "scheduled"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "no_show";

export interface Appointment {
  _id: string;
  id?: string;
  customerName?: string;
  customerEmail?: string;
  name?: string;
  email?: string;
  phone?: string;
  user?: User | string;
  userId?: User | string;
  customer?: User | string;
  type?: "in_store" | "virtual_consultation" | "virtual" | "boutique" | string;
  storeLocation?: string;
  preferredDate?: string;
  preferredTime?: string;
  timeSlot?: string;
  scheduledAt?: string;
  interest?: string;
  notes?: string;
  message?: string;
  status: AppointmentStatus;
  adminNote?: string;
  createdAt?: string;
  updatedAt?: string;
}

// Enquiries
export type EnquiryStatus = "open" | "in_progress" | "resolved" | "closed";

export interface Enquiry {
  _id: string;
  id?: string;
  ticketNumber?: string;
  name?: string;
  email?: string;
  phone?: string;
  subject?: string;
  message?: string;
  status: EnquiryStatus;
  adminResponse?: string;
  createdAt?: string;
  updatedAt?: string;
}

// Support Tickets
export type SupportStatus = "open" | "in_progress" | "resolved" | "closed";
export type SupportPriority = "low" | "medium" | "high";

export interface SupportTicket {
  _id: string;
  id?: string;
  ticketNumber?: string;
  category?: string;
  subject?: string;
  message?: string;
  description?: string;
  user?: User;
  email?: string;
  name?: string;
  orderId?: string;
  orderNumber?: string;
  status: SupportStatus;
  priority: SupportPriority;
  adminNote?: string;
  createdAt?: string;
  updatedAt?: string;
}

// Storefront CMS (/cms & /admin/cms/:type)
export type CmsSectionType =
  | "hero-banners"
  | "promo-banners"
  | "occasions"
  | "style-stories"
  | "trust-cards"
  | "announcements"
  | "social-links";

export interface CmsItem {
  _id: string;
  id?: string;
  type?: CmsSectionType;
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl?: string;
  videoUrl?: string;
  linkUrl?: string;
  ctaText?: string;
  badge?: string;
  icon?: string;
  displayOrder: number;
  isActive: boolean;
  metadata?: Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface CmsItemPayload {
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl?: string;
  videoUrl?: string;
  linkUrl?: string;
  ctaText?: string;
  badge?: string;
  icon?: string;
  displayOrder?: number;
  isActive?: boolean;
  metadata?: Record<string, unknown>;
}

// Uploads
export interface UploadRequestPayload {
  filename: string;
  mimeType: string;
}

export interface UploadResponseData {
  uploadUrl?: string;
  url?: string;
  publicId?: string;
  [key: string]: unknown;
}
