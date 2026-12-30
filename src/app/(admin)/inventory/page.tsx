"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, ClipboardList, Loader2, SlidersHorizontal } from "lucide-react";
import { inventoryService, productService } from "@/lib/api/services";
import { ApiClientError } from "@/lib/api/client";
import type { InventoryAuditLog, LowStockProduct, Product } from "@/lib/api/types";
import { formatDateTime, formatLabel, getErrorMessage } from "@/lib/format";
import { cn, safeId } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ImagePreview } from "@/components/ui/ImagePreview";
import { FormField, inputClass, inputErrorClass } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/ToastProvider";

type InventoryTab = "low-stock" | "adjust" | "audit";

export default function InventoryPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<InventoryTab>("low-stock");

  // Low stock state
  const [threshold, setThreshold] = useState(5);
  const [lowStockItems, setLowStockItems] = useState<LowStockProduct[]>([]);
  const [lowStockPage, setLowStockPage] = useState(1);
  const [lowStockTotal, setLowStockTotal] = useState(0);
  const [lowStockPages, setLowStockPages] = useState(1);
  const [lowStockLoading, setLowStockLoading] = useState(true);
  const [lowStockError, setLowStockError] = useState<string | null>(null);

  // Adjust stock state (PATCH /admin/inventory/:productId/stock -> { quantityChange, reason, variantId? })
  const [catalogProducts, setCatalogProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [variantId, setVariantId] = useState("");
  const [quantityChange, setQuantityChange] = useState("5");
  const [reason, setReason] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [adjustErrors, setAdjustErrors] = useState<Record<string, string>>({});

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<InventoryAuditLog[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPages, setAuditPages] = useState(1);
  const [auditProductFilter, setAuditProductFilter] = useState("");
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const loadLowStock = useCallback(async () => {
    setLowStockLoading(true);
    setLowStockError(null);
    try {
      const res = await inventoryService.getLowStock(threshold, lowStockPage, 20);
      setLowStockItems(res.items);
      setLowStockTotal(res.total);
      setLowStockPages(res.totalPages);
    } catch (err) {
      setLowStockError(getErrorMessage(err, "Unable to fetch low-stock inventory."));
    } finally {
      setLowStockLoading(false);
    }
  }, [threshold, lowStockPage]);

  const loadCatalogProducts = useCallback(async () => {
    try {
      const res = await productService.listAdmin({ page: 1, limit: 100 });
      setCatalogProducts(res.items);
    } catch {
      // Optional dropdown helper
    }
  }, []);

  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    setAuditError(null);
    try {
      const res = await inventoryService.getAuditLogs({
        page: auditPage,
        limit: 20,
        productId: auditProductFilter.trim() || undefined,
      });
      setAuditLogs(res.items);
      setAuditTotal(res.total);
      setAuditPages(res.totalPages);
    } catch (err) {
      setAuditError(getErrorMessage(err, "Unable to fetch inventory audit logs."));
    } finally {
      setAuditLoading(false);
    }
  }, [auditPage, auditProductFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (activeTab === "low-stock") void loadLowStock();
      if (activeTab === "adjust") void loadCatalogProducts();
      if (activeTab === "audit") void loadAuditLogs();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activeTab, loadLowStock, loadCatalogProducts, loadAuditLogs]);

  const jumpToAdjust = (productId: string) => {
    setSelectedProductId(productId);
    setVariantId("");
    setQuantityChange("5");
    setAdjustErrors({});
    setActiveTab("adjust");
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdjustErrors({});

    if (!selectedProductId.trim()) {
      setAdjustErrors({ productId: "Please select or enter a product ID." });
      return;
    }
    const delta = Number(quantityChange);
    if (!Number.isInteger(delta) || delta === 0) {
      setAdjustErrors({ quantityChange: "quantityChange must be a non-zero integer (e.g. 5 or -2)." });
      return;
    }
    if (!reason.trim()) {
      setAdjustErrors({ reason: "Please enter a brief reason for the audit log." });
      return;
    }

    setAdjusting(true);
    try {
      await inventoryService.adjustStock(selectedProductId.trim(), {
        quantityChange: delta,
        reason: reason.trim(),
        variantId: variantId.trim() || undefined,
      });
      toast.success(
        "Stock updated",
        `Adjusted stock by ${delta > 0 ? `+${delta}` : delta} units.`
      );
      setReason("");
      setVariantId("");
      setQuantityChange("5");
      window.dispatchEvent(new Event("aurelia:stock-updated"));
      void loadLowStock();
      void loadCatalogProducts();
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
          <ImagePreview src={item.images?.[0]?.url} alt={item.name} className="h-10 w-10" />
          <div>
            <p className="font-medium text-[#141414]">{item.name}</p>
            <p className="text-xs text-[#6B655D]">
              {item.sku || safeId(item)}
              {item.metal ? ` · ${formatLabel(item.metal)}` : ""}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: "stock",
      header: "Current Stock",
      render: (item) => (
        <StatusBadge
          status={item.stock <= 0 ? "out_of_stock" : "medium"}
          tone={item.stock <= 0 ? "rose" : "amber"}
          label={item.stock <= 0 ? "Out of stock" : `${item.stock} remaining`}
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
          onClick={() => jumpToAdjust(safeId(item))}
          className="rounded-lg border border-[#D9C49A] bg-[#F4EFE4] px-3 py-1.5 text-xs font-medium text-[#84662E] transition hover:bg-[#141414] hover:border-[#141414] hover:text-white"
        >
          Adjust Stock
        </button>
      ),
    },
  ];

  const auditColumns: DataTableColumn<InventoryAuditLog>[] = [
    {
      key: "date",
      header: "Timestamp",
      render: (log) => <span className="text-xs text-[#6B655D]">{formatDateTime(log.createdAt)}</span>,
    },
    {
      key: "product",
      header: "Product",
      render: (log) => (
        <div>
          <p className="text-sm font-medium text-[#141414]">
            {log.product?.name || log.productId || "—"}
          </p>
          <p className="text-[11px] text-[#6B655D]">
            {log.product?.sku || ""}
            {log.variantId ? ` · Variant ${log.variantId}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "delta",
      header: "Change",
      render: (log) => {
        const change = log.quantityChange ?? ((log.newStock ?? 0) - (log.previousStock ?? 0));
        return (
          <StatusBadge
            status={change >= 0 ? "active" : "failed"}
            dot={false}
            label={change >= 0 ? `+${change}` : String(change)}
          />
        );
      },
    },
    {
      key: "stockRange",
      header: "Before → After",
      render: (log) =>
        log.previousStock !== undefined && log.newStock !== undefined ? (
          <span className="text-xs text-[#6B655D]">
            {log.previousStock} → <strong className="text-[#141414]">{log.newStock}</strong>
          </span>
        ) : (
          <span className="text-xs text-[#6B655D]">—</span>
        ),
    },
    {
      key: "reason",
      header: "Note / Reason",
      render: (log) => <span className="text-xs text-[#141414]">{log.note || log.reason || "—"}</span>,
    },
    {
      key: "actor",
      header: "Changed By",
      render: (log) => (
        <span className="text-xs text-[#6B655D]">
          {typeof log.changedBy === "object"
            ? log.changedBy?.name || log.changedBy?.email || "Admin"
            : log.changedBy || "System"}
        </span>
      ),
    },
  ];

  const tabs: Array<{ id: InventoryTab; label: string; icon: typeof AlertTriangle }> = [
    { id: "low-stock", label: "Low Stock", icon: AlertTriangle },
    { id: "adjust", label: "Adjust Stock", icon: SlidersHorizontal },
    { id: "audit", label: "Audit Logs", icon: ClipboardList },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Vault Operations"
        title="Inventory & Audits"
        subtitle="Monitor low-stock alerts, execute audited stock adjustments, and inspect change history."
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
                  : "bg-white text-[#6B655D] border border-[#141414]/10 hover:border-[#B89758] hover:text-[#141414]"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Low Stock */}
      {activeTab === "low-stock" && (
        <div className="space-y-4">
          <div className="aurelia-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <label htmlFor="inv-threshold" className="text-xs font-medium text-[#6B655D]">
                Alert threshold (units ≤)
              </label>
              <input
                id="inv-threshold"
                type="number"
                min="0"
                max="100"
                value={threshold}
                onChange={(e) => {
                  setThreshold(Math.max(0, Number(e.target.value) || 0));
                  setLowStockPage(1);
                }}
                className="w-24 rounded-xl border border-[#141414]/12 bg-white px-3 py-1.5 text-sm font-medium text-[#141414] focus:border-[#B89758] focus:outline-none"
              />
            </div>
            <p className="text-xs text-[#6B655D]">
              Showing <strong className="text-[#141414]">{lowStockTotal}</strong> flagged pieces
            </p>
          </div>

          <DataTable
            columns={lowStockColumns}
            data={lowStockItems}
            rowKey={(item) => safeId(item)}
            loading={lowStockLoading}
            error={lowStockError}
            onRetry={() => void loadLowStock()}
            emptyTitle="All items comfortably stocked"
            emptyDescription={`No products currently have stock at or below ${threshold} units.`}
            pagination={{
              page: lowStockPage,
              totalPages: lowStockPages,
              total: lowStockTotal,
              limit: 20,
              onPageChange: setLowStockPage,
            }}
          />
        </div>
      )}

      {/* Tab 2: Adjust Stock */}
      {activeTab === "adjust" && (
        <form
          onSubmit={handleAdjustSubmit}
          className="aurelia-card max-w-2xl space-y-5 rounded-2xl p-4 sm:p-8"
        >
          <div>
            <h2 className="font-editorial text-2xl font-semibold text-[#141414]">
              Record Stock Adjustment
            </h2>
            <p className="mt-0.5 text-xs text-[#6B655D]">
              Every adjustment writes an immutable audit log entry attributed to your admin account.
            </p>
          </div>

          <FormField
            label="Select Product"
            htmlFor="adj-select"
            error={adjustErrors.productId}
            required
          >
            <select
              id="adj-select"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              className={cn(inputClass, adjustErrors.productId && inputErrorClass)}
            >
              <option value="">Choose a product from catalog...</option>
              {catalogProducts.map((p) => (
                <option key={safeId(p)} value={safeId(p)}>
                  {p.name} ({p.sku}) — Stock: {p.stock}
                </option>
              ))}
            </select>
          </FormField>

          {/* <FormField
            label="Or Enter Product ID Directly"
            htmlFor="adj-id"
            hint="Useful if adjusting a product outside the first 100 catalog records."
          >
            <input
              id="adj-id"
              type="text"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
              placeholder="Mongo ObjectId or product ID"
              className={inputClass}
            />
          </FormField> */}

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Quantity Change (+/-)"
              htmlFor="adj-delta"
              error={adjustErrors.quantityChange}
              hint="Non-zero integer: positive to add (e.g. 5), negative to deduct (e.g. -2)."
              required
            >
              <input
                id="adj-delta"
                type="number"
                step={1}
                value={quantityChange}
                onChange={(e) => setQuantityChange(e.target.value)}
                className={cn(inputClass, adjustErrors.quantityChange && inputErrorClass)}
              />
            </FormField>

            <FormField label="Variant ID (Optional)" htmlFor="adj-var" error={adjustErrors.variantId}>
              <input
                id="adj-var"
                type="text"
                value={variantId}
                onChange={(e) => setVariantId(e.target.value)}
                placeholder="Optional variant ID"
                className={inputClass}
              />
            </FormField>
          </div>

          <FormField label="Audit Reason" htmlFor="adj-reason" error={adjustErrors.reason} required>
            <textarea
              id="adj-reason"
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Restock batch #JB-204 received from Jaipur workshop"
              className={cn(inputClass, adjustErrors.reason && inputErrorClass)}
            />
          </FormField>

          <button
            type="submit"
            disabled={adjusting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-6 py-2.5 text-xs font-medium text-white transition hover:bg-[#2a2a2a] disabled:opacity-60"
          >
            {adjusting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Apply Adjustment
          </button>
        </form>
      )}

      {/* Tab 3: Audit Logs */}
      {activeTab === "audit" && (
        <div className="space-y-4">
          <div className="aurelia-card flex flex-wrap items-center gap-3 rounded-2xl p-4">
            <input
              type="text"
              value={auditProductFilter}
              onChange={(e) => {
                setAuditProductFilter(e.target.value);
                setAuditPage(1);
              }}
              placeholder="Filter by Product ID..."
              className="w-full max-w-xs rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none"
            />
          </div>

          <DataTable
            columns={auditColumns}
            data={auditLogs}
            rowKey={(log) => safeId(log)}
            loading={auditLoading}
            error={auditError}
            onRetry={() => void loadAuditLogs()}
            emptyTitle="No audit logs found"
            emptyDescription="Stock adjustments made through this console will appear here."
            pagination={{
              page: auditPage,
              totalPages: auditPages,
              total: auditTotal,
              limit: 20,
              onPageChange: setAuditPage,
            }}
          />
        </div>
      )}
    </div>
  );
}
