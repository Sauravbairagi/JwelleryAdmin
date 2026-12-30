"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Gem,
  IndianRupee,
  Loader2,
  PackageCheck,
  RefreshCw,
  ShoppingBag,
  Users,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  dashboardService,
  healthService,
  inventoryService,
  orderService,
  productService,
  userService,
} from "@/lib/api/services";
import type { DashboardData, HealthStatus, LowStockProduct } from "@/lib/api/types";
import { ApiClientError } from "@/lib/api/client";
import { formatINR, formatLabel, formatNumber, getErrorMessage } from "@/lib/format";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatsCard } from "@/components/ui/StatsCard";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ImagePreview } from "@/components/ui/ImagePreview";
import { ApiErrorState } from "@/components/ui/ApiErrorState";
import { Modal } from "@/components/ui/Modal";
import { FormField, inputClass, inputErrorClass } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, isFailedPaymentOrder, safeId } from "@/lib/utils";

const STATUS_COLORS: Record<string, string> = {
  pending: "#D9C49A",
  confirmed: "#B89758",
  processing: "#84662E",
  shipped: "#4A7C9B",
  delivered: "#2E7D5B",
  cancelled: "#C25B56",
  failed: "#9E3B3B",
  expired: "#8B857C",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function readNum(obj: Record<string, unknown> | null, keys: string[]): number | undefined {
  if (!obj) return undefined;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "number" && Number.isFinite(val)) return val;
    if (typeof val === "string" && val.trim() !== "" && Number.isFinite(Number(val))) {
      return Number(val);
    }
  }
  return undefined;
}

function normalizeDashboardData(raw: unknown): DashboardData {
  const root = isRecord(raw) ? raw : {};
  const wrapper =
    (isRecord(root.dashboard) && root.dashboard) ||
    (isRecord(root.summary) && root.summary) ||
    (isRecord(root.metrics) && root.metrics) ||
    (isRecord(root.overview) && root.overview) ||
    (isRecord(root.stats) && root.stats) ||
    (isRecord(root.counts) && root.counts) ||
    null;

  const pickRoot = wrapper ?? root;
  const ordersObj = isRecord(pickRoot.orders) ? pickRoot.orders : isRecord(root.orders) ? root.orders : null;
  const productsObj = isRecord(pickRoot.products) ? pickRoot.products : isRecord(root.products) ? root.products : null;
  const customersObj =
    (isRecord(pickRoot.customers) && pickRoot.customers) ||
    (isRecord(pickRoot.users) && pickRoot.users) ||
    (isRecord(root.customers) && root.customers) ||
    (isRecord(root.users) && root.users) ||
    null;
  const inventoryObj =
    isRecord(pickRoot.inventory) ? pickRoot.inventory : isRecord(root.inventory) ? root.inventory : null;
  const revenueObj =
    isRecord(pickRoot.sales) ? pickRoot.sales : isRecord(root.sales) ? root.sales : null;

  const totalOrders =
    readNum(pickRoot, ["totalOrders", "ordersCount"]) ??
    readNum(root, ["totalOrders", "ordersCount"]) ??
    readNum(ordersObj, ["total", "totalOrders", "count"]) ??
    -1;

  const paidOrders =
    readNum(pickRoot, ["paidOrders", "paidOrdersCount"]) ??
    readNum(root, ["paidOrders", "paidOrdersCount"]) ??
    readNum(ordersObj, ["paid", "paidOrders", "paidCount"]) ??
    -1;

  const revenue =
    readNum(pickRoot, ["revenue", "totalRevenue", "grossRevenue"]) ??
    readNum(root, ["revenue", "totalRevenue", "grossRevenue"]) ??
    readNum(ordersObj, ["revenue", "totalRevenue"]) ??
    readNum(revenueObj, ["revenue", "totalRevenue", "total"]) ??
    -1;

  const totalCustomers =
    readNum(pickRoot, ["totalCustomers", "customersCount", "totalUsers"]) ??
    readNum(root, ["totalCustomers", "customersCount", "totalUsers"]) ??
    readNum(customersObj, ["total", "totalCustomers", "customers", "count"]) ??
    -1;

  const totalProducts =
    readNum(pickRoot, ["totalProducts", "productsCount"]) ??
    readNum(root, ["totalProducts", "productsCount"]) ??
    readNum(productsObj, ["total", "totalProducts", "count"]) ??
    -1;

  const activeProducts =
    readNum(pickRoot, ["activeProducts", "activeProductsCount"]) ??
    readNum(root, ["activeProducts", "activeProductsCount"]) ??
    readNum(productsObj, ["active", "activeProducts", "activeCount"]) ??
    -1;

  const lowStockCount =
    readNum(pickRoot, ["lowStockCount", "lowStockProductsCount"]) ??
    readNum(root, ["lowStockCount", "lowStockProductsCount"]) ??
    readNum(inventoryObj, ["lowStockCount", "lowStock", "count"]) ??
    -1;

  const rawBreakdown =
    pickRoot.orderStatusBreakdown ??
    pickRoot.statusBreakdown ??
    root.orderStatusBreakdown ??
    root.statusBreakdown ??
    ordersObj?.statusBreakdown ??
    ordersObj?.byStatus ??
    {};

  const lowStockProducts = Array.isArray(pickRoot.lowStockProducts)
    ? (pickRoot.lowStockProducts as LowStockProduct[])
    : Array.isArray(root.lowStockProducts)
    ? (root.lowStockProducts as LowStockProduct[])
    : Array.isArray(inventoryObj?.lowStockProducts)
    ? (inventoryObj.lowStockProducts as LowStockProduct[])
    : undefined;

  return {
    totalOrders,
    paidOrders,
    revenue,
    totalCustomers,
    totalProducts,
    activeProducts,
    lowStockCount,
    orderStatusBreakdown:
      Array.isArray(rawBreakdown) || isRecord(rawBreakdown)
        ? (rawBreakdown as DashboardData["orderStatusBreakdown"])
        : {},
    lowStockProducts,
  };
}

export default function DashboardOverviewPage() {
  const toast = useToast();

  const [data, setData] = useState<DashboardData | null>(null);
  const [lowStockFallback, setLowStockFallback] = useState<LowStockProduct[]>([]);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthOnline, setHealthOnline] = useState<boolean | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Quick stock adjustment modal
  const [adjustTarget, setAdjustTarget] = useState<LowStockProduct | null>(null);
  const [quantityChange, setQuantityChange] = useState("5");
  const [adjustReason, setAdjustReason] = useState("");
  const [adjustErrors, setAdjustErrors] = useState<Record<string, string>>({});
  const [adjusting, setAdjusting] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [healthRes, dashRes] = await Promise.allSettled([
      healthService.check(),
      dashboardService.getOverview(),
    ]);

    if (healthRes.status === "fulfilled") {
      setHealth(healthRes.value.data);
      setHealthOnline(true);
    } else {
      setHealth(null);
      setHealthOnline(false);
    }

    if (dashRes.status === "fulfilled") {
      const normalized = normalizeDashboardData(dashRes.value.data);

      // Fill any missing KPIs directly from live admin list endpoints so cards stay accurate
      const [productsAllRes, productsActiveRes, customersRes, ordersRes, lowStockRes] =
        await Promise.allSettled([
          normalized.totalProducts < 0
            ? productService.listAdmin({ page: 1, limit: 1 })
            : Promise.resolve(null),
          normalized.activeProducts < 0
            ? productService.listAdmin({ page: 1, limit: 1, status: "active" })
            : Promise.resolve(null),
          normalized.totalCustomers < 0
            ? userService.listAdmin({ page: 1, limit: 1, role: "customer" })
            : Promise.resolve(null),
          normalized.totalOrders < 0
            ? orderService.listAdmin({ page: 1, limit: 20 })
            : Promise.resolve(null),
          !normalized.lowStockProducts ||
          normalized.lowStockProducts.length === 0 ||
          normalized.lowStockCount < 0
            ? inventoryService.getLowStock(5, 1, 8)
            : Promise.resolve(null),
        ]);

      const resolvedTotalProducts =
        normalized.totalProducts >= 0
          ? normalized.totalProducts
          : productsAllRes.status === "fulfilled" && productsAllRes.value
          ? productsAllRes.value.total
          : 0;

      const resolvedActiveProducts =
        normalized.activeProducts >= 0
          ? normalized.activeProducts
          : productsActiveRes.status === "fulfilled" && productsActiveRes.value
          ? productsActiveRes.value.total
          : 0;

      const resolvedTotalCustomers =
        normalized.totalCustomers >= 0
          ? normalized.totalCustomers
          : customersRes.status === "fulfilled" && customersRes.value
          ? customersRes.value.total
          : 0;

      const resolvedOrdersList =
        ordersRes.status === "fulfilled" && ordersRes.value ? ordersRes.value : null;

      const validOrders = resolvedOrdersList
        ? resolvedOrdersList.items.filter((o) => !isFailedPaymentOrder(o))
        : null;

      const resolvedTotalOrders =
        normalized.totalOrders >= 0
          ? normalized.totalOrders
          : validOrders
          ? Math.max(
              validOrders.length,
              (resolvedOrdersList?.total ?? 0) -
                ((resolvedOrdersList?.items.length ?? 0) - validOrders.length)
            )
          : 0;

      const resolvedPaidOrders =
        normalized.paidOrders >= 0
          ? normalized.paidOrders
          : validOrders
          ? validOrders.filter((o) => o.paymentStatus === "paid").length
          : 0;

      const resolvedRevenue =
        normalized.revenue >= 0
          ? normalized.revenue
          : validOrders
          ? validOrders
              .filter((o) => o.paymentStatus === "paid")
              .reduce((sum, o) => sum + Number(o.totalAmount ?? o.total ?? 0), 0)
          : 0;

      const hasBreakdown = Array.isArray(normalized.orderStatusBreakdown)
        ? normalized.orderStatusBreakdown.length > 0
        : Object.keys(normalized.orderStatusBreakdown ?? {}).length > 0;

      const resolvedBreakdown: DashboardData["orderStatusBreakdown"] =
        hasBreakdown || !validOrders
          ? normalized.orderStatusBreakdown
          : validOrders.reduce<Record<string, number>>((acc, o) => {
              const key = o.status || "pending";
              acc[key] = (acc[key] ?? 0) + 1;
              return acc;
            }, {});

      const lowStockData =
        lowStockRes.status === "fulfilled" && lowStockRes.value ? lowStockRes.value : null;

      const resolvedLowStockCount =
        normalized.lowStockCount >= 0
          ? normalized.lowStockCount
          : lowStockData?.total ?? normalized.lowStockProducts?.length ?? 0;

      setData({
        ...normalized,
        totalOrders: resolvedTotalOrders,
        paidOrders: resolvedPaidOrders,
        revenue: resolvedRevenue,
        totalCustomers: resolvedTotalCustomers,
        totalProducts: resolvedTotalProducts,
        activeProducts: resolvedActiveProducts,
        lowStockCount: resolvedLowStockCount,
        orderStatusBreakdown: resolvedBreakdown,
      });

      if (!normalized.lowStockProducts || normalized.lowStockProducts.length === 0) {
        setLowStockFallback(lowStockData?.items ?? []);
      } else {
        setLowStockFallback([]);
      }
    } else {
      setData(null);
      setError(getErrorMessage(dashRes.reason, "Could not load dashboard metrics."));
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadDashboard]);

  const breakdownItems = useMemo(() => {
    if (!data?.orderStatusBreakdown) return [];
    const list = Array.isArray(data.orderStatusBreakdown)
      ? data.orderStatusBreakdown.map((item) => ({
          status: item.status,
          label: formatLabel(item.status),
          count: Number(item.count ?? 0),
        }))
      : Object.entries(data.orderStatusBreakdown).map(([status, count]) => ({
          status,
          label: formatLabel(status),
          count: Number(count ?? 0),
        }));
    return list.filter((item) => item.status.toLowerCase() !== "failed");
  }, [data]);

  const lowStockRows = useMemo(() => {
    if (data?.lowStockProducts && data.lowStockProducts.length > 0) {
      return data.lowStockProducts;
    }
    return lowStockFallback;
  }, [data, lowStockFallback]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setAdjustErrors({});

    const delta = Number(quantityChange);
    if (!Number.isInteger(delta) || delta === 0) {
      setAdjustErrors({ quantityChange: "quantityChange must be a non-zero integer (e.g. 5 or -2)." });
      return;
    }
    if (!adjustReason.trim()) {
      setAdjustErrors({ reason: "Please enter a brief reason for audit logs." });
      return;
    }

    setAdjusting(true);
    try {
      await inventoryService.adjustStock(safeId(adjustTarget), {
        quantityChange: delta,
        reason: adjustReason.trim(),
      });
      toast.success(
        "Stock updated",
        `Adjusted ${adjustTarget.name} by ${delta > 0 ? `+${delta}` : delta}.`
      );
      setAdjustTarget(null);
      window.dispatchEvent(new Event("aurelia:stock-updated"));
      void loadDashboard();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setAdjustErrors(err.getFieldErrorMap());
        toast.error("Adjustment failed", err.message);
      } else {
        toast.error("Adjustment failed", getErrorMessage(err));
      }
    } finally {
      setAdjusting(false);
    }
  };

  const lowStockColumns: DataTableColumn<LowStockProduct>[] = [
    {
      key: "product",
      header: "Product",
      render: (item) => (
        <div className="flex items-center gap-3">
          <ImagePreview
            src={item.images?.[0]?.url}
            alt={item.name}
            className="h-10 w-10"
          />
          <div className="min-w-0">
            <p className="truncate font-medium text-[#141414]">{item.name}</p>
            <p className="text-xs text-[#6B655D]">
              {item.sku || "No SKU"}
              {item.metal ? ` · ${formatLabel(item.metal)}` : ""}
              {item.purity ? ` ${item.purity}` : ""}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (item) => (
        <span className="text-xs text-[#6B655D]">
          {typeof item.category === "object" ? item.category?.name ?? "—" : item.category || "—"}
        </span>
      ),
    },
    {
      key: "stock",
      header: "Remaining",
      render: (item) => (
        <StatusBadge
          status={item.stock <= 0 ? "out_of_stock" : "medium"}
          tone={item.stock <= 0 ? "rose" : item.stock <= 2 ? "rose" : "amber"}
          label={item.stock <= 0 ? "Out of stock" : `${item.stock} left`}
        />
      ),
    },
    {
      key: "action",
      header: "Action",
      headerClassName: "text-right",
      className: "text-right",
      render: (item) => (
        <button
          type="button"
          onClick={() => {
            setAdjustTarget(item);
            setQuantityChange("5");
            setAdjustReason("");
            setAdjustErrors({});
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9C49A] bg-[#FAF8F5] px-3 py-1.5 text-xs font-medium text-[#84662E] transition hover:bg-[#141414] hover:border-[#141414] hover:text-white"
        >
          Adjust Stock
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Executive Overview"
        title="Atelier Command"
        subtitle="Real-time pulse of Aurelia Jewellery sales, catalog vitality, and inventory health."
        actions={
          <>
            {/* Quick API Health indicator */}
            <div
              className={cn(
                "inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium",
                healthOnline === true
                  ? "border-emerald-200 bg-emerald-50/80 text-emerald-800"
                  : healthOnline === false
                  ? "border-rose-200 bg-rose-50/80 text-rose-800"
                  : "border-[#141414]/10 bg-white text-[#6B655D]"
              )}
            >
              <Activity className="h-3.5 w-3.5" />
              <span>
                API {healthOnline === true ? health?.status || "Healthy" : healthOnline === false ? "Offline" : "Checking"}
              </span>
            </div>

            <button
              type="button"
              onClick={() => void loadDashboard()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs font-medium text-[#141414] transition hover:border-[#B89758] hover:bg-[#FAF8F5] disabled:opacity-50"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              Refresh
            </button>

            <Link
              href="/reports"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#141414] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2a2a2a]"
            >
              Sales Reports
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </>
        }
      />

      {error && !loading ? (
        <ApiErrorState
          title="Dashboard metrics unavailable"
          message={error}
          onRetry={() => void loadDashboard()}
        />
      ) : (
        <>
          {/* KPI Grid */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
            {loading ? (
              Array.from({ length: 7 }).map((_, idx) => (
                <div key={idx} className="aurelia-card rounded-2xl p-4 sm:p-5">
                  <div className="skeleton h-3 w-24 rounded" />
                  <div className="skeleton mt-5 h-8 w-32 rounded" />
                  <div className="skeleton mt-3 h-3 w-28 rounded" />
                </div>
              ))
            ) : (
              <>
                <StatsCard
                  label="Total Revenue"
                  value={formatINR(data?.revenue ?? 0)}
                  icon={IndianRupee}
                  accent="charcoal"
                  helper="Verified paid revenue (INR)"
                  className="sm:col-span-2 xl:col-span-2"
                />
                <StatsCard
                  label="Total Orders"
                  value={formatNumber(data?.totalOrders ?? 0)}
                  icon={ShoppingBag}
                  helper="All-time placed orders"
                />
                <StatsCard
                  label="Paid Orders"
                  value={formatNumber(data?.paidOrders ?? 0)}
                  icon={CheckCircle2}
                  accent="emerald"
                  helper={
                    data?.totalOrders
                      ? `${Math.round(((data.paidOrders ?? 0) / data.totalOrders) * 100)}% payment conversion`
                      : "Confirmed payments"
                  }
                />
                <StatsCard
                  label="Total Customers"
                  value={formatNumber(data?.totalCustomers ?? 0)}
                  icon={Users}
                  helper="Registered client accounts"
                />
                <StatsCard
                  label="Total Products"
                  value={formatNumber(data?.totalProducts ?? 0)}
                  icon={Gem}
                  helper="Includes drafts & inactive"
                />
                <StatsCard
                  label="Active Products"
                  value={formatNumber(data?.activeProducts ?? 0)}
                  icon={PackageCheck}
                  accent="emerald"
                  helper="Live on Aurelia storefront"
                />
                <StatsCard
                  label="Low Stock Alerts"
                  value={formatNumber(data?.lowStockCount ?? 0)}
                  icon={AlertTriangle}
                  accent={(data?.lowStockCount ?? 0) > 0 ? "rose" : "gold"}
                  helper="Items requiring replenishment"
                />
              </>
            )}
          </div>

          {/* Order Status Breakdown */}
          <div className="grid gap-5 sm:gap-6 xl:grid-cols-12">
            <section className="aurelia-card min-w-0 rounded-2xl p-4 sm:p-6 xl:col-span-7">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                <div>
                  <h2 className="font-editorial text-xl font-semibold text-[#141414] sm:text-2xl">
                    Order Status Breakdown
                  </h2>
                  <p className="mt-0.5 text-xs text-[#6B655D]">
                    Distribution of orders across fulfillment stages
                  </p>
                </div>
                <Link
                  href="/orders"
                  className="shrink-0 text-xs font-medium text-[#9A7B3E] hover:text-[#141414]"
                >
                  Manage orders →
                </Link>
              </div>

              {loading ? (
                <div className="skeleton mt-6 h-56 w-full rounded-xl sm:h-64" />
              ) : breakdownItems.length === 0 ? (
                <div className="mt-8 rounded-xl border border-dashed border-[#141414]/12 py-14 text-center text-xs text-[#6B655D]">
                  No order status breakdown data returned yet.
                </div>
              ) : (
                <div className="mt-5 h-56 w-full sm:mt-6 sm:h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={breakdownItems} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(20,20,20,0.06)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tick={{ fontSize: 11, fill: "#6B655D" }}
                        axisLine={{ stroke: "rgba(20,20,20,0.1)" }}
                        tickLine={false}
                      />
                      <YAxis
                        allowDecimals={false}
                        tick={{ fontSize: 11, fill: "#6B655D" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(184,151,88,0.08)" }}
                        contentStyle={{
                          borderRadius: "12px",
                          border: "1px solid rgba(20,20,20,0.1)",
                          boxShadow: "0 8px 24px rgba(20,20,20,0.08)",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={48}>
                        {breakdownItems.map((entry) => (
                          <Cell
                            key={entry.status}
                            fill={STATUS_COLORS[entry.status.toLowerCase()] ?? "#B89758"}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* Status summary cards */}
            <section className="aurelia-card flex min-w-0 flex-col rounded-2xl p-4 sm:p-6 xl:col-span-5">
              <h2 className="font-editorial text-xl font-semibold text-[#141414] sm:text-2xl">
                Fulfillment Snapshot
              </h2>
              <p className="mt-0.5 text-xs text-[#6B655D]">
                Quick glance counts by live order state
              </p>

              {loading ? (
                <div className="mt-6 space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="skeleton h-10 w-full rounded-xl" />
                  ))}
                </div>
              ) : breakdownItems.length === 0 ? (
                <p className="mt-8 text-xs text-[#6B655D]">No status entries available.</p>
              ) : (
                <div className="mt-5 divide-y divide-[#141414]/6">
                  {breakdownItems.map((item) => (
                    <div key={item.status} className="flex items-center justify-between py-3">
                      <StatusBadge status={item.status} />
                      <span className="font-editorial text-xl font-semibold text-[#141414]">
                        {formatNumber(item.count)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Low-Stock Alert Table */}
          <section className="space-y-3">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-editorial text-xl font-semibold text-[#141414] sm:text-2xl">
                  Low-Stock Alerts
                </h2>
                <p className="text-xs text-[#6B655D]">
                  Pieces running low in the vault — replenish immediately to avoid missed orders.
                </p>
              </div>
              <Link
                href="/inventory"
                className="shrink-0 text-xs font-medium text-[#9A7B3E] hover:text-[#141414]"
              >
                Open inventory console →
              </Link>
            </div>

            <DataTable
              columns={lowStockColumns}
              data={lowStockRows}
              rowKey={(item) => safeId(item)}
              loading={loading}
              skeletonRows={4}
              emptyTitle="Vault stock is healthy"
              emptyDescription="No low-stock products are currently flagged below the alert threshold."
            />
          </section>
        </>
      )}

      {/* Quick Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Quick Adjust Stock"
        subtitle={adjustTarget ? `${adjustTarget.name} · Current stock: ${adjustTarget.stock}` : ""}
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAdjustTarget(null)}
              className="rounded-xl border border-[#141414]/12 bg-white px-4 py-2 text-xs font-medium text-[#141414] hover:bg-[#FAF8F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="quick-adjust-form"
              disabled={adjusting}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a2a] disabled:opacity-60"
            >
              {adjusting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Adjustment
            </button>
          </>
        }
      >
        <form id="quick-adjust-form" onSubmit={handleAdjustSubmit} className="space-y-4">
          <FormField
            label="Quantity Change (+/-)"
            htmlFor="quick-qty-change"
            error={adjustErrors.quantityChange}
            hint="Non-zero integer: positive to add, negative to deduct."
            required
          >
            <input
              id="quick-qty-change"
              type="number"
              step={1}
              value={quantityChange}
              onChange={(e) => setQuantityChange(e.target.value)}
              className={cn(inputClass, adjustErrors.quantityChange && inputErrorClass)}
            />
          </FormField>
          <FormField
            label="Reason"
            htmlFor="quick-reason"
            error={adjustErrors.reason}
            required
          >
            <input
              id="quick-reason"
              type="text"
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
              placeholder="e.g., Received fresh batch from Jaipur karigar"
              className={cn(inputClass, adjustErrors.reason && inputErrorClass)}
            />
          </FormField>
        </form>
      </Modal>
    </div>
  );
}
