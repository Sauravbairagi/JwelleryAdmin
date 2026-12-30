"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowLeftRight, ExternalLink, Loader2, Pencil, RotateCcw, ShoppingBag } from "lucide-react";
import { orderService } from "@/lib/api/services";
import { ApiClientError } from "@/lib/api/client";
import type {
  ExchangeRequest,
  ExchangeStatus,
  Order,
  OrderStatus,
  RefundStatus,
  ReturnRequest,
  ReturnStatus,
} from "@/lib/api/types";
import { formatDateTime, formatINR, formatLabel, getErrorMessage } from "@/lib/format";
import { cn, extractEntity, isFailedPaymentOrder, safeId } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StatusSelect } from "@/components/ui/StatusSelect";
import { Drawer } from "@/components/ui/Drawer";
import { FormField, inputClass } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/ToastProvider";

type OrdersTab = "orders" | "returns" | "exchanges";

const ORDER_STATUS_OPTIONS: OrderStatus[] = [
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
  "expired",
];

const ORDERS_PAGE_SIZE = 20;
const ORDERS_MAX_SCAN_PAGES = 10;

const RETURN_STATUS_OPTIONS: ReturnStatus[] = [
  "requested",
  "approved",
  "rejected",
  "picked_up",
  "refunded",
];

const REFUND_STATUS_OPTIONS: RefundStatus[] = ["pending", "initiated", "completed", "failed"];

const EXCHANGE_STATUS_OPTIONS: ExchangeStatus[] = [
  "requested",
  "valued",
  "approved",
  "rejected",
  "completed",
];

export default function OrdersPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<OrdersTab>("orders");

  // --- All Orders state ---
  const [orders, setOrders] = useState<Order[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Order detail drawer
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [nextStatus, setNextStatus] = useState<OrderStatus>("confirmed");
  const [statusNote, setStatusNote] = useState("");
  const [carrier, setCarrier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [trackingUrl, setTrackingUrl] = useState("");
  const [updatingOrder, setUpdatingOrder] = useState(false);
  const [orderErrors, setOrderErrors] = useState<Record<string, string>>({});
  const [inlineBusyId, setInlineBusyId] = useState<string | null>(null);

  // --- Returns list & drawer state ---
  const [returnsList, setReturnsList] = useState<ReturnRequest[]>([]);
  const [returnsPage, setReturnsPage] = useState(1);
  const [returnsTotal, setReturnsTotal] = useState(0);
  const [returnsPages, setReturnsPages] = useState(1);
  const [returnStatusFilter, setReturnStatusFilter] = useState("");
  const [refundStatusFilter, setRefundStatusFilter] = useState("");
  const [returnsLoading, setReturnsLoading] = useState(false);
  const [returnsError, setReturnsError] = useState<string | null>(null);

  const [selectedReturn, setSelectedReturn] = useState<ReturnRequest | null>(null);
  const [editReturnStatus, setEditReturnStatus] = useState<ReturnStatus>("approved");
  const [editRefundStatus, setEditRefundStatus] = useState<RefundStatus>("pending");
  const [editReturnNote, setEditReturnNote] = useState("");
  const [returnSaving, setReturnSaving] = useState(false);
  const [returnErrors, setReturnErrors] = useState<Record<string, string>>({});

  // --- Exchanges list & drawer state ---
  const [exchangesList, setExchangesList] = useState<ExchangeRequest[]>([]);
  const [exchangesPage, setExchangesPage] = useState(1);
  const [exchangesTotal, setExchangesTotal] = useState(0);
  const [exchangesPages, setExchangesPages] = useState(1);
  const [exchangeStatusFilter, setExchangeStatusFilter] = useState("");
  const [exchangesLoading, setExchangesLoading] = useState(false);
  const [exchangesError, setExchangesError] = useState<string | null>(null);

  const [selectedExchange, setSelectedExchange] = useState<ExchangeRequest | null>(null);
  const [editExchangeStatus, setEditExchangeStatus] = useState<ExchangeStatus>("valued");
  const [valMetalRate, setValMetalRate] = useState("");
  const [valNetWeight, setValNetWeight] = useState("");
  const [valDeduction, setValDeduction] = useState("0");
  const [valExchangeValue, setValExchangeValue] = useState("");
  const [valNote, setValNote] = useState("");
  const [exchangeSaving, setExchangeSaving] = useState(false);
  const [exchangeErrors, setExchangeErrors] = useState<Record<string, string>>({});

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const collected: Order[] = [];
      let hiddenCount = 0;
      let fetchPage = 1;
      let serverTotal = 0;
      let serverTotalPages = 1;
      let reachedEnd = false;

      while (fetchPage <= ORDERS_MAX_SCAN_PAGES) {
        const res = await orderService.listAdmin({
          page: fetchPage,
          limit: ORDERS_PAGE_SIZE,
          status: statusFilter || undefined,
          paymentStatus: paymentFilter || undefined,
        });
        serverTotal = res.total;
        serverTotalPages = res.totalPages;

        const visible = res.items.filter((order) => !isFailedPaymentOrder(order));
        hiddenCount += res.items.length - visible.length;
        collected.push(...visible);

        if (fetchPage >= serverTotalPages || res.items.length === 0) {
          reachedEnd = true;
          break;
        }
        if (collected.length >= page * ORDERS_PAGE_SIZE) {
          break;
        }
        fetchPage += 1;
      }

      const startIndex = (page - 1) * ORDERS_PAGE_SIZE;
      const pageItems = collected.slice(startIndex, startIndex + ORDERS_PAGE_SIZE);
      const adjustedTotal = reachedEnd
        ? collected.length
        : Math.max(collected.length, serverTotal - hiddenCount);

      setOrders(pageItems);
      setTotal(adjustedTotal);
      setTotalPages(Math.max(1, Math.ceil(adjustedTotal / ORDERS_PAGE_SIZE)));
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load orders."));
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, paymentFilter]);

  const loadReturns = useCallback(async () => {
    setReturnsLoading(true);
    setReturnsError(null);
    try {
      const res = await orderService.listReturnsAdmin({
        page: returnsPage,
        limit: 20,
        status: returnStatusFilter || undefined,
        refundStatus: refundStatusFilter || undefined,
      });
      setReturnsList(res.items);
      setReturnsTotal(res.total);
      setReturnsPages(res.totalPages);
    } catch (err) {
      setReturnsError(getErrorMessage(err, "Unable to load return requests."));
    } finally {
      setReturnsLoading(false);
    }
  }, [returnsPage, returnStatusFilter, refundStatusFilter]);

  const loadExchanges = useCallback(async () => {
    setExchangesLoading(true);
    setExchangesError(null);
    try {
      const res = await orderService.listExchangesAdmin({
        page: exchangesPage,
        limit: 20,
        status: exchangeStatusFilter || undefined,
      });
      setExchangesList(res.items);
      setExchangesTotal(res.total);
      setExchangesPages(res.totalPages);
    } catch (err) {
      setExchangesError(getErrorMessage(err, "Unable to load exchange requests."));
    } finally {
      setExchangesLoading(false);
    }
  }, [exchangesPage, exchangeStatusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (activeTab === "orders") void loadOrders();
      if (activeTab === "returns") void loadReturns();
      if (activeTab === "exchanges") void loadExchanges();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeTab, loadOrders, loadReturns, loadExchanges]);

  // Open single order detail using GET /orders/admin/:id
  const openOrderDetail = async (order: Order) => {
    setSelectedOrder(order);
    setNextStatus(ORDER_STATUS_OPTIONS.includes(order.status) ? order.status : "confirmed");
    setStatusNote("");
    setCarrier(order.tracking?.carrier ?? "");
    setTrackingNumber(order.tracking?.trackingNumber ?? "");
    setTrackingUrl(order.tracking?.url ?? "");
    setOrderErrors({});
    setDetailLoading(true);
    try {
      const res = await orderService.getAdminDetail(safeId(order));
      const full = extractEntity<Order>(res.data, "order");
      if (full && (full._id || full.id || full.orderNumber)) {
        const merged: Order = {
          ...order,
          ...full,
          status: full.status ?? order.status,
          paymentStatus: full.paymentStatus ?? order.paymentStatus,
          items: Array.isArray(full.items) ? full.items : order.items,
        };
        setSelectedOrder(merged);
        setNextStatus(ORDER_STATUS_OPTIONS.includes(merged.status) ? merged.status : "confirmed");
        setCarrier(merged.tracking?.carrier ?? "");
        setTrackingNumber(merged.tracking?.trackingNumber ?? "");
        setTrackingUrl(merged.tracking?.url ?? "");
      }
    } catch {
      // Keep list object preview if detail fetch fails
    } finally {
      setDetailLoading(false);
    }
  };

  const handleUpdateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setUpdatingOrder(true);
    setOrderErrors({});

    try {
      await orderService.updateStatus(safeId(selectedOrder), {
        status: nextStatus,
        note: statusNote.trim() || undefined,
        tracking:
          carrier.trim() || trackingNumber.trim() || trackingUrl.trim()
            ? {
                carrier: carrier.trim() || undefined,
                trackingNumber: trackingNumber.trim() || undefined,
                url: trackingUrl.trim() || undefined,
              }
            : undefined,
      });
      toast.success(
        "Order updated",
        `Order ${selectedOrder.orderNumber ?? safeId(selectedOrder).slice(-6)} set to ${nextStatus}.`
      );
      setSelectedOrder(null);
      void loadOrders();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setOrderErrors(err.getFieldErrorMap());
        toast.error("Update failed", err.message);
      } else {
        toast.error("Update failed", getErrorMessage(err));
      }
    } finally {
      setUpdatingOrder(false);
    }
  };

  const openReturnDrawer = (item: ReturnRequest) => {
    setSelectedReturn(item);
    setEditReturnStatus(item.status);
    setEditRefundStatus(item.refundStatus);
    setEditReturnNote(item.adminNote ?? "");
    setReturnErrors({});
  };

  const handleUpdateReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReturn) return;
    setReturnSaving(true);
    setReturnErrors({});
    try {
      await orderService.updateReturn(safeId(selectedReturn), {
        status: editReturnStatus,
        refundStatus: editRefundStatus,
        adminNote: editReturnNote.trim() || undefined,
      });
      toast.success("Return updated", `Return request updated to ${editReturnStatus}.`);
      setSelectedReturn(null);
      void loadReturns();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setReturnErrors(err.getFieldErrorMap());
        toast.error("Return update failed", err.message);
      } else {
        toast.error("Return update failed", getErrorMessage(err));
      }
    } finally {
      setReturnSaving(false);
    }
  };

  const openExchangeDrawer = (item: ExchangeRequest) => {
    setSelectedExchange(item);
    setEditExchangeStatus(item.status);
    setValMetalRate(
      item.valuation?.metalRatePerGram !== undefined ? String(item.valuation.metalRatePerGram) : ""
    );
    setValNetWeight(
      item.valuation?.netWeightGrams !== undefined ? String(item.valuation.netWeightGrams) : ""
    );
    setValDeduction(
      item.valuation?.deductionPercent !== undefined ? String(item.valuation.deductionPercent) : "0"
    );
    setValExchangeValue(
      item.valuation?.exchangeValue !== undefined ? String(item.valuation.exchangeValue) : ""
    );
    setValNote(item.valuation?.note ?? "");
    setExchangeErrors({});
  };

  const handleUpdateExchange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedExchange) return;
    setExchangeSaving(true);
    setExchangeErrors({});

    const hasValuation =
      valMetalRate.trim() || valNetWeight.trim() || valExchangeValue.trim() || valNote.trim();

    try {
      await orderService.updateExchange(safeId(selectedExchange), {
        status: editExchangeStatus,
        valuation: hasValuation
          ? {
              metalRatePerGram: valMetalRate.trim() ? Number(valMetalRate) : undefined,
              netWeightGrams: valNetWeight.trim() ? Number(valNetWeight) : undefined,
              deductionPercent: valDeduction.trim() ? Number(valDeduction) : undefined,
              exchangeValue: valExchangeValue.trim() ? Number(valExchangeValue) : undefined,
              note: valNote.trim() || undefined,
            }
          : undefined,
      });
      toast.success("Exchange updated", `Exchange request updated to ${editExchangeStatus}.`);
      setSelectedExchange(null);
      void loadExchanges();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setExchangeErrors(err.getFieldErrorMap());
        toast.error("Exchange update failed", err.message);
      } else {
        toast.error("Exchange update failed", getErrorMessage(err));
      }
    } finally {
      setExchangeSaving(false);
    }
  };

  const handleInlineOrderStatus = async (order: Order, status: OrderStatus) => {
    if (status === order.status) return;
    const id = safeId(order);
    setInlineBusyId(id);
    try {
      await orderService.updateStatus(id, { status });
      toast.success("Order status updated", `Marked as ${formatLabel(status)}.`);
      void loadOrders();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setInlineBusyId(null);
    }
  };

  const handleInlineReturnUpdate = async (
    item: ReturnRequest,
    patch: { status?: ReturnStatus; refundStatus?: RefundStatus }
  ) => {
    const id = safeId(item);
    setInlineBusyId(id);
    try {
      await orderService.updateReturn(id, patch);
      toast.success("Return updated");
      void loadReturns();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setInlineBusyId(null);
    }
  };

  const handleInlineExchangeStatus = async (item: ExchangeRequest, status: ExchangeStatus) => {
    if (status === item.status) return;
    const id = safeId(item);
    setInlineBusyId(id);
    try {
      await orderService.updateExchange(id, { status });
      toast.success("Exchange status updated", `Marked as ${formatLabel(status)}.`);
      void loadExchanges();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setInlineBusyId(null);
    }
  };

  const resolveOrderTotal = (order: Order): number => {
    const raw = order as unknown as Record<string, unknown>;
    const pricing =
      raw.pricing && typeof raw.pricing === "object" && !Array.isArray(raw.pricing)
        ? (raw.pricing as Record<string, unknown>)
        : raw.pricingSnapshot &&
          typeof raw.pricingSnapshot === "object" &&
          !Array.isArray(raw.pricingSnapshot)
        ? (raw.pricingSnapshot as Record<string, unknown>)
        : null;
    const val =
      order.totalAmount ??
      order.total ??
      raw.grandTotal ??
      raw.amount ??
      pricing?.grandTotal ??
      pricing?.total ??
      pricing?.totalAmount ??
      0;
    const num = Number(val);
    return Number.isFinite(num) ? num : 0;
  };

  const resolveCustomer = (order: Order) => {
    if (order.customerName) return { name: order.customerName, email: order.customerEmail ?? "" };
    if (typeof order.user === "object" && order.user) {
      return {
        name:
          order.user.name ||
          [order.user.firstName, order.user.lastName].filter(Boolean).join(" ") ||
          "Client",
        email: order.user.email,
      };
    }
    return {
      name: order.shippingAddress?.fullName || order.shippingAddress?.name || "Client",
      email: order.customerEmail ?? "",
    };
  };

  const orderColumns: DataTableColumn<Order>[] = [
    {
      key: "order",
      header: "Order",
      render: (order) => (
        <div>
          <p className="font-semibold text-[#141414]">
            {order.orderNumber || `#${safeId(order).slice(-8).toUpperCase()}`}
          </p>
          <p className="text-[11px] text-[#6B655D]">{formatDateTime(order.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (order) => {
        const customer = resolveCustomer(order);
        return (
          <div>
            <p className="text-sm font-medium text-[#141414]">{customer.name}</p>
            <p className="text-xs text-[#6B655D]">{customer.email || "—"}</p>
          </div>
        );
      },
    },
    {
      key: "items",
      header: "Items",
      render: (order) => <span className="text-xs text-[#6B655D]">{order.items?.length ?? 0} pcs</span>,
    },
    {
      key: "total",
      header: "Total",
      render: (order) => (
        <span className="font-medium text-[#141414]">
          {formatINR(resolveOrderTotal(order))}
        </span>
      ),
    },
    {
      key: "payment",
      header: "Payment",
      render: (order) => <StatusBadge status={order.paymentStatus} />,
    },
    {
      key: "status",
      header: "Fulfillment",
      render: (order) => (
        <StatusSelect
          value={order.status}
          options={ORDER_STATUS_OPTIONS}
          disabled={inlineBusyId === safeId(order)}
          label={`Change status for order ${order.orderNumber ?? safeId(order)}`}
          onChange={(next) => void handleInlineOrderStatus(order, next)}
        />
      ),
    },
    {
      key: "action",
      header: "Action",
      headerClassName: "text-right",
      className: "text-right",
      render: (order) => (
        <button
          type="button"
          onClick={() => void openOrderDetail(order)}
          className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#141414] transition hover:border-[#B89758] hover:text-[#9A7B3E]"
          title="Edit order & tracking"
          aria-label="Edit order"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      ),
    },
  ];

  const returnColumns: DataTableColumn<ReturnRequest>[] = [
    {
      key: "order",
      header: "Return / Order",
      render: (r) => (
        <div>
          <p className="font-semibold text-[#141414]">
            {r.orderNumber ||
              (typeof r.order === "object" ? r.order?.orderNumber : "") ||
              `#${safeId(r).slice(-8).toUpperCase()}`}
          </p>
          <p className="text-[11px] text-[#6B655D]">{formatDateTime(r.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (r) => (
        <span className="text-xs text-[#141414]">
          {typeof r.user === "object" ? r.user?.name || r.user?.email || "Client" : "Client"}
        </span>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      render: (r) => <p className="max-w-xs truncate text-xs text-[#6B655D]">{r.reason || "—"}</p>,
    },
    {
      key: "status",
      header: "Return Status",
      render: (r) => (
        <StatusSelect
          value={r.status}
          options={RETURN_STATUS_OPTIONS}
          disabled={inlineBusyId === safeId(r)}
          label="Change return status"
          onChange={(status) => void handleInlineReturnUpdate(r, { status })}
        />
      ),
    },
    {
      key: "refund",
      header: "Refund",
      render: (r) => (
        <StatusSelect
          value={r.refundStatus}
          options={REFUND_STATUS_OPTIONS}
          disabled={inlineBusyId === safeId(r)}
          label="Change refund status"
          onChange={(refundStatus) => void handleInlineReturnUpdate(r, { refundStatus })}
        />
      ),
    },
    {
      key: "action",
      header: "Action",
      headerClassName: "text-right",
      className: "text-right",
      render: (r) => (
        <button
          type="button"
          onClick={() => openReturnDrawer(r)}
          className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#141414] transition hover:border-[#B89758] hover:text-[#9A7B3E]"
          title="Edit return notes"
          aria-label="Edit return"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      ),
    },
  ];

  const exchangeColumns: DataTableColumn<ExchangeRequest>[] = [
    {
      key: "order",
      header: "Exchange / Order",
      render: (x) => (
        <div>
          <p className="font-semibold text-[#141414]">
            {x.orderNumber ||
              (typeof x.order === "object" ? x.order?.orderNumber : "") ||
              `#${safeId(x).slice(-8).toUpperCase()}`}
          </p>
          <p className="text-[11px] text-[#6B655D]">{formatDateTime(x.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (x) => (
        <span className="text-xs text-[#141414]">
          {typeof x.user === "object" ? x.user?.name || x.user?.email || "Client" : "Client"}
        </span>
      ),
    },
    {
      key: "reason",
      header: "Reason",
      render: (x) => <p className="max-w-xs truncate text-xs text-[#6B655D]">{x.reason || "—"}</p>,
    },
    {
      key: "valuation",
      header: "Valuation",
      render: (x) => (
        <span className="font-medium text-[#141414]">
          {x.valuation?.exchangeValue !== undefined ? formatINR(x.valuation.exchangeValue) : "Pending"}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (x) => (
        <StatusSelect
          value={x.status}
          options={EXCHANGE_STATUS_OPTIONS}
          disabled={inlineBusyId === safeId(x)}
          label="Change exchange status"
          onChange={(status) => void handleInlineExchangeStatus(x, status)}
        />
      ),
    },
    {
      key: "action",
      header: "Action",
      headerClassName: "text-right",
      className: "text-right",
      render: (x) => (
        <button
          type="button"
          onClick={() => openExchangeDrawer(x)}
          className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#141414] transition hover:border-[#B89758] hover:text-[#9A7B3E]"
          title="Edit exchange valuation"
          aria-label="Edit exchange"
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
      ),
    },
  ];

  const tabs: Array<{ id: OrdersTab; label: string; icon: typeof ShoppingBag }> = [
    { id: "orders", label: "All Orders", icon: ShoppingBag },
    { id: "returns", label: "Returns Processing", icon: RotateCcw },
    { id: "exchanges", label: "Exchanges Processing", icon: ArrowLeftRight },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Fulfillment Desk"
        title="Orders, Returns & Exchanges"
        subtitle="Track insured deliveries, update courier details, and adjudicate return or gold exchange requests."
      />

      {/* Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-[#141414]/10 pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:px-4",
                active
                  ? "bg-[#141414] text-[#D9C49A]"
                  : "border border-[#141414]/10 bg-white text-[#6B655D] hover:border-[#B89758] hover:text-[#141414]"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: All Orders */}
      {activeTab === "orders" && (
        <div className="space-y-4">
          <div className="aurelia-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:flex-wrap sm:items-center">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:w-auto"
            >
              <option value="">All Order Statuses</option>
              <option value="pending">Pending</option>
              {ORDER_STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </option>
              ))}
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => {
                setPaymentFilter(e.target.value);
                setPage(1);
              }}
              className="w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:w-auto"
            >
              <option value="">All Payment States</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="refunded">Refunded</option>
            </select>
          </div>

          <DataTable
            columns={orderColumns}
            data={orders}
            rowKey={(order) => safeId(order)}
            loading={loading}
            error={error}
            onRetry={() => void loadOrders()}
            emptyTitle="No orders found"
            emptyDescription="Placed customer orders will appear here."
            pagination={{ page, totalPages, total, limit: 20, onPageChange: setPage }}
          />
        </div>
      )}

      {/* Tab 2: Returns Processing */}
      {activeTab === "returns" && (
        <div className="space-y-4">
          <div className="aurelia-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:flex-wrap sm:items-center">
            <select
              value={returnStatusFilter}
              onChange={(e) => {
                setReturnStatusFilter(e.target.value);
                setReturnsPage(1);
              }}
              className="w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:w-auto"
            >
              <option value="">All Return Statuses</option>
              <option value="requested">Requested</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="picked_up">Picked Up</option>
              <option value="refunded">Refunded</option>
            </select>

            <select
              value={refundStatusFilter}
              onChange={(e) => {
                setRefundStatusFilter(e.target.value);
                setReturnsPage(1);
              }}
              className="w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:w-auto"
            >
              <option value="">All Refund Statuses</option>
              <option value="pending">Pending</option>
              <option value="initiated">Initiated</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </select>
          </div>

          <DataTable
            columns={returnColumns}
            data={returnsList}
            rowKey={(r) => safeId(r)}
            loading={returnsLoading}
            error={returnsError}
            onRetry={() => void loadReturns()}
            emptyTitle="No return requests"
            emptyDescription="Customer 15-day return requests will appear here."
            pagination={{
              page: returnsPage,
              totalPages: returnsPages,
              total: returnsTotal,
              limit: 20,
              onPageChange: setReturnsPage,
            }}
          />
        </div>
      )}

      {/* Tab 3: Exchanges Processing */}
      {activeTab === "exchanges" && (
        <div className="space-y-4">
          <div className="aurelia-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:flex-wrap sm:items-center">
            <select
              value={exchangeStatusFilter}
              onChange={(e) => {
                setExchangeStatusFilter(e.target.value);
                setExchangesPage(1);
              }}
              className="w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:w-auto"
            >
              <option value="">All Exchange Statuses</option>
              <option value="requested">Requested</option>
              <option value="valued">Valued</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="completed">Completed</option>
            </select>
          </div>

          <DataTable
            columns={exchangeColumns}
            data={exchangesList}
            rowKey={(x) => safeId(x)}
            loading={exchangesLoading}
            error={exchangesError}
            onRetry={() => void loadExchanges()}
            emptyTitle="No exchange requests"
            emptyDescription="Lifetime gold & diamond exchange requests will appear here."
            pagination={{
              page: exchangesPage,
              totalPages: exchangesPages,
              total: exchangesTotal,
              limit: 20,
              onPageChange: setExchangesPage,
            }}
          />
        </div>
      )}

      {/* Order Detail & Status Drawer */}
      <Drawer
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={
          selectedOrder
            ? `Order ${selectedOrder.orderNumber || `#${safeId(selectedOrder).slice(-8).toUpperCase()}`}`
            : "Order Details"
        }
        subtitle={selectedOrder ? `Placed ${formatDateTime(selectedOrder.createdAt)}` : ""}
        widthClass="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              className="rounded-xl border border-[#141414]/12 bg-white px-4 py-2 text-xs font-medium text-[#141414]"
            >
              Close
            </button>
            <button
              type="submit"
              form="order-update-form"
              disabled={updatingOrder}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-5 py-2 text-xs font-medium text-white disabled:opacity-60"
            >
              {updatingOrder && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Update Order
            </button>
          </>
        }
      >
        {selectedOrder && (
          <div className="space-y-6">
            {detailLoading && <div className="skeleton h-10 w-full rounded-xl" />}

            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge status={selectedOrder.status} />
              <StatusBadge status={selectedOrder.paymentStatus} />
              {selectedOrder.couponCode && (
                <StatusBadge status="featured" label={`Coupon: ${selectedOrder.couponCode}`} />
              )}
            </div>

            <div className="rounded-2xl border border-[#141414]/8 bg-[#FAF8F5]/60 p-4">
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#B89758]">
                Order Items
              </h3>
              <div className="divide-y divide-[#141414]/8">
                {(selectedOrder.items ?? []).map((item, idx) => (
                  <div key={item._id ?? idx} className="flex flex-col gap-1 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <p className="font-medium text-[#141414]">
                        {item.name ||
                          (typeof item.product === "object" ? item.product?.name : "Jewellery Piece")}
                      </p>
                      <p className="text-[#6B655D]">
                        Qty {item.quantity}
                        {item.variant?.size ? ` · Size ${item.variant.size}` : ""}
                      </p>
                    </div>
                    <p className="shrink-0 font-medium text-[#141414]">
                      {formatINR(
                        item.totalPrice ?? (item.unitPrice ?? item.price ?? 0) * item.quantity
                      )}
                    </p>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#141414]/10 pt-3 text-sm font-semibold text-[#141414]">
                <span>Total (Server-Authoritative)</span>
                <span className="font-editorial text-xl">
                  {formatINR(resolveOrderTotal(selectedOrder))}
                </span>
              </div>
            </div>

            {selectedOrder.shippingAddress && (
              <div className="rounded-2xl border border-[#141414]/8 bg-white p-4 text-xs leading-relaxed text-[#6B655D]">
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B89758]">
                  Shipping Destination
                </h3>
                <p className="font-medium text-[#141414]">
                  {selectedOrder.shippingAddress.fullName || selectedOrder.shippingAddress.name}
                </p>
                <p>{selectedOrder.shippingAddress.line1}</p>
                {selectedOrder.shippingAddress.line2 && <p>{selectedOrder.shippingAddress.line2}</p>}
                <p>
                  {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.state}{" "}
                  {selectedOrder.shippingAddress.postalCode ?? selectedOrder.shippingAddress.pincode}
                </p>
                {selectedOrder.shippingAddress.phone && <p>{selectedOrder.shippingAddress.phone}</p>}
              </div>
            )}

            <form
              id="order-update-form"
              onSubmit={handleUpdateOrder}
              className="space-y-4 border-t border-[#141414]/8 pt-5"
            >
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B89758]">
                Update Status & Tracking
              </h3>

              <FormField label="Order Status" htmlFor="ord-status" error={orderErrors.status}>
                <select
                  id="ord-status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                  className={inputClass}
                >
                  {ORDER_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </option>
                  ))}
                </select>
              </FormField>

              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Carrier" htmlFor="ord-carrier" error={orderErrors["tracking.carrier"]}>
                  <input
                    id="ord-carrier"
                    type="text"
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    placeholder="BlueDart, Sequel, Delhivery"
                    className={inputClass}
                  />
                </FormField>
                <FormField
                  label="Tracking Number"
                  htmlFor="ord-trk-num"
                  error={orderErrors["tracking.trackingNumber"]}
                >
                  <input
                    id="ord-trk-num"
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="AWB123456789"
                    className={inputClass}
                  />
                </FormField>
              </div>

              <FormField label="Tracking URL" htmlFor="ord-trk-url" error={orderErrors["tracking.url"]}>
                <div className="flex gap-2">
                  <input
                    id="ord-trk-url"
                    type="url"
                    value={trackingUrl}
                    onChange={(e) => setTrackingUrl(e.target.value)}
                    placeholder="https://track.sequel247.com/..."
                    className={inputClass}
                  />
                  {trackingUrl && (
                    <a
                      href={trackingUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex shrink-0 items-center justify-center rounded-xl border border-[#141414]/12 px-3 text-[#141414] hover:border-[#B89758]"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </FormField>

              <FormField label="Internal / Customer Note" htmlFor="ord-note" error={orderErrors.note}>
                <textarea
                  id="ord-note"
                  rows={2}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Hallmarking passed, dispatched in tamper-evident vault box."
                  className={inputClass}
                />
              </FormField>
            </form>
          </div>
        )}
      </Drawer>

      {/* Manage Return Drawer */}
      <Drawer
        open={Boolean(selectedReturn)}
        onClose={() => setSelectedReturn(null)}
        title="Process Return Request"
        subtitle={selectedReturn ? `Return ID: ${safeId(selectedReturn)}` : ""}
        widthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSelectedReturn(null)}
              className="rounded-xl border border-[#141414]/12 bg-white px-4 py-2 text-xs font-medium text-[#141414]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="return-update-form"
              disabled={returnSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-5 py-2 text-xs font-medium text-white disabled:opacity-60"
            >
              {returnSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Return Update
            </button>
          </>
        }
      >
        {selectedReturn && (
          <form id="return-update-form" onSubmit={handleUpdateReturn} className="space-y-4">
            <div className="rounded-xl border border-[#141414]/8 bg-[#FAF8F5] p-4 text-xs">
              <p className="font-semibold text-[#141414]">Customer Reason</p>
              <p className="mt-1 text-[#6B655D]">{selectedReturn.reason || "No reason specified."}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Return Status" htmlFor="ret-status" error={returnErrors.status}>
                <select
                  id="ret-status"
                  value={editReturnStatus}
                  onChange={(e) => setEditReturnStatus(e.target.value as ReturnStatus)}
                  className={inputClass}
                >
                  <option value="requested">Requested</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="picked_up">Picked Up</option>
                  <option value="refunded">Refunded</option>
                </select>
              </FormField>
              <FormField label="Refund Status" htmlFor="ret-refund" error={returnErrors.refundStatus}>
                {selectedReturn.refundStatus === "completed" ? (
                  <div className="py-1.5">
                    <StatusBadge status="completed" />
                  </div>
                ) : (
                  <select
                    id="ret-refund"
                    value={editRefundStatus}
                    onChange={(e) => setEditRefundStatus(e.target.value as RefundStatus)}
                    className={inputClass}
                  >
                    <option value="pending">Pending</option>
                    <option value="initiated">Initiated</option>
                    <option value="completed">Completed</option>
                    <option value="failed">Failed</option>
                  </select>
                )}
              </FormField>
            </div>

            <FormField label="Admin Note" htmlFor="ret-note" error={returnErrors.adminNote}>
              <textarea
                id="ret-note"
                rows={4}
                value={editReturnNote}
                onChange={(e) => setEditReturnNote(e.target.value)}
                placeholder="Inspection remarks, courier AWB, or refund reference..."
                className={inputClass}
              />
            </FormField>
          </form>
        )}
      </Drawer>

      {/* Manage Exchange Valuation Drawer */}
      <Drawer
        open={Boolean(selectedExchange)}
        onClose={() => setSelectedExchange(null)}
        title="Exchange Valuation"
        subtitle={selectedExchange ? `Exchange ID: ${safeId(selectedExchange)}` : ""}
        widthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSelectedExchange(null)}
              className="rounded-xl border border-[#141414]/12 bg-white px-4 py-2 text-xs font-medium text-[#141414]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="exchange-update-form"
              disabled={exchangeSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-5 py-2 text-xs font-medium text-white disabled:opacity-60"
            >
              {exchangeSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Valuation
            </button>
          </>
        }
      >
        {selectedExchange && (
          <form id="exchange-update-form" onSubmit={handleUpdateExchange} className="space-y-4">
            <div className="rounded-xl border border-[#141414]/8 bg-[#FAF8F5] p-4 text-xs">
              <p className="font-semibold text-[#141414]">Customer Reason</p>
              <p className="mt-1 text-[#6B655D]">{selectedExchange.reason || "No reason specified."}</p>
            </div>

            <FormField label="Exchange Status" htmlFor="exc-status" error={exchangeErrors.status}>
              {selectedExchange.status === "completed" ? (
                <div className="py-1">
                  <StatusBadge status="completed" />
                </div>
              ) : (
                <select
                  id="exc-status"
                  value={editExchangeStatus}
                  onChange={(e) => setEditExchangeStatus(e.target.value as ExchangeStatus)}
                  className={inputClass}
                >
                  <option value="requested">Requested</option>
                  <option value="valued">Valued</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="completed">Completed</option>
                </select>
              )}
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Metal Rate / Gram (₹)"
                htmlFor="exc-rate"
                error={exchangeErrors["valuation.metalRatePerGram"]}
              >
                <input
                  id="exc-rate"
                  type="number"
                  min="0"
                  step="0.01"
                  value={valMetalRate}
                  onChange={(e) => setValMetalRate(e.target.value)}
                  className={inputClass}
                />
              </FormField>
              <FormField
                label="Net Weight (g)"
                htmlFor="exc-wt"
                error={exchangeErrors["valuation.netWeightGrams"]}
              >
                <input
                  id="exc-wt"
                  type="number"
                  min="0"
                  step="0.01"
                  value={valNetWeight}
                  onChange={(e) => setValNetWeight(e.target.value)}
                  className={inputClass}
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Deduction (%)"
                htmlFor="exc-ded"
                error={exchangeErrors["valuation.deductionPercent"]}
              >
                <input
                  id="exc-ded"
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={valDeduction}
                  onChange={(e) => setValDeduction(e.target.value)}
                  className={inputClass}
                />
              </FormField>
              <FormField
                label="Exchange Value (₹)"
                htmlFor="exc-val"
                error={exchangeErrors["valuation.exchangeValue"]}
              >
                <input
                  id="exc-val"
                  type="number"
                  min="0"
                  step="1"
                  value={valExchangeValue}
                  onChange={(e) => setValExchangeValue(e.target.value)}
                  className={inputClass}
                />
              </FormField>
            </div>

            <FormField label="Valuation Note" htmlFor="exc-note" error={exchangeErrors["valuation.note"]}>
              <textarea
                id="exc-note"
                rows={3}
                value={valNote}
                onChange={(e) => setValNote(e.target.value)}
                placeholder="Karatmeter check completed, 22K purity confirmed..."
                className={inputClass}
              />
            </FormField>
          </form>
        )}
      </Drawer>
    </div>
  );
}
