"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Calculator, Filter, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { categoryService, pricingService, productService, rateService } from "@/lib/api/services";
import { ApiClientError } from "@/lib/api/client";
import type { Category, MetalRate, Product, ProductPayload } from "@/lib/api/types";
import { formatGrams, formatINR, formatLabel, getErrorMessage } from "@/lib/format";
import { safeId } from "@/lib/utils";
import {
  // estimateLocalBreakup, // Commented out: prices must come strictly from backend
  normalizePricingBreakup,
  type NormalizedBreakup,
} from "@/lib/pricing";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ImagePreview } from "@/components/ui/ImagePreview";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { ProductFormDrawer } from "@/components/products/ProductFormDrawer";
import { useToast } from "@/components/ui/ToastProvider";

function ProductsCatalogContent({ initialSearch }: { initialSearch: string }) {
  const toast = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [rates, setRates] = useState<MetalRate[]>([]);
  const [breakupMap, setBreakupMap] = useState<Record<string, NormalizedBreakup>>({});
  const [breakupTarget, setBreakupTarget] = useState<{
    product: Product;
    breakup: NormalizedBreakup;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [categoryFilter, setCategoryFilter] = useState("");
  const [metalFilter, setMetalFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortFilter, setSortFilter] = useState("newest");
  const [minWeight, setMinWeight] = useState("");
  const [maxWeight, setMaxWeight] = useState("");
  const [searchTerm, setSearchTerm] = useState(initialSearch);

  // Drawer & Modal states
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    try {
      const [list, rateList] = await Promise.all([
        categoryService.listAdmin(),
        rateService.list().catch(() => [] as MetalRate[]),
      ]);
      setCategories(list);
      setRates(rateList);
    } catch {
      // Categories will still retry on next action
    }
  }, []);

  const fetchBreakupsForProducts = useCallback(async (items: Product[]) => {
    if (items.length === 0) return;
    const settled = await Promise.allSettled(
      items.map((p) =>
        pricingService
          .getBreakup({ productId: safeId(p), quantity: 1 })
          .then((res) => ({ id: safeId(p), breakup: normalizePricingBreakup(res.data) }))
      )
    );
    const next: Record<string, NormalizedBreakup> = {};
    for (const entry of settled) {
      if (entry.status === "fulfilled" && entry.value.breakup) {
        next[entry.value.id] = entry.value.breakup;
      }
    }
    if (Object.keys(next).length > 0) {
      setBreakupMap((prev) => ({ ...prev, ...next }));
    }
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await productService.listAdmin({
        page,
        limit: 12,
        category: categoryFilter || undefined,
        metal: metalFilter || undefined,
        status: statusFilter || undefined,
        sort: sortFilter || undefined,
        minWeight: minWeight || undefined,
        maxWeight: maxWeight || undefined,
        search: searchTerm.trim() || undefined,
      });
      setProducts(result.items);
      setTotal(result.total);
      setTotalPages(result.totalPages);
      void fetchBreakupsForProducts(result.items);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load products catalog."));
    } finally {
      setLoading(false);
    }
  }, [page, categoryFilter, metalFilter, statusFilter, sortFilter, minWeight, maxWeight, searchTerm, fetchBreakupsForProducts]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCategories();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadCategories]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProducts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadProducts]);

  const handleOpenCreate = () => {
    setEditingProduct(null);
    setFieldErrors({});
    setDrawerOpen(true);
  };

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setFieldErrors({});
    setDrawerOpen(true);
  };

  const handleSave = async (payload: ProductPayload, existingId?: string) => {
    setSaving(true);
    setFieldErrors({});
    try {
      if (existingId) {
        await productService.update(existingId, payload);
        toast.success("Product updated", `${payload.name} has been saved.`);
      } else {
        await productService.create(payload);
        toast.success("Product created", `${payload.name} added to catalog.`);
      }
      setDrawerOpen(false);
      window.dispatchEvent(new Event("aurelia:stock-updated"));
      void loadProducts();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFieldErrors(err.getFieldErrorMap());
        toast.error("Save failed", err.message);
      } else {
        toast.error("Save failed", getErrorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productService.remove(safeId(deleteTarget));
      toast.success("Product deleted", `${deleteTarget.name} was removed.`);
      setDeleteTarget(null);
      window.dispatchEvent(new Event("aurelia:stock-updated"));
      void loadProducts();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleProductStatus = async (item: Product) => {
    const id = safeId(item);
    const nextStatus = item.status === "active" ? "inactive" : "active";
    setTogglingId(id);
    try {
      await productService.update(id, { status: nextStatus });
      toast.success(
        nextStatus === "active" ? "Product activated" : "Product deactivated",
        `${item.name} is now ${nextStatus}.`
      );
      void loadProducts();
    } catch (err) {
      toast.error("Status update failed", getErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const categoryNameById = (cat: Product["category"]) => {
    if (typeof cat === "object" && cat?.name) return cat.name;
    const match = categories.find((c) => safeId(c) === cat);
    return match?.name ?? "—";
  };

  const columns: DataTableColumn<Product>[] = [
    {
      key: "product",
      header: "Creation",
      render: (item) => (
        <div className="flex min-w-0 items-center gap-2.5">
          <ImagePreview src={item.images?.[0]?.url} alt={item.name} className="h-9 w-9 shrink-0" />
          <div className="min-w-0 max-w-[155px] xl:max-w-[230px]">
            <div className="flex items-center gap-1">
              <p className="truncate text-[13px] font-medium text-[#141414]" title={item.name}>
                {item.name}
              </p>
              {item.isFeatured && (
                <Star className="h-3 w-3 shrink-0 fill-[#B89758] text-[#B89758]" />
              )}
            </div>
            <p className="truncate text-[11px] text-[#6B655D]">SKU: {item.sku}</p>
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      render: (item) => (
        <span
          className="block max-w-[100px] truncate text-xs text-[#6B655D] xl:max-w-[130px]"
          title={categoryNameById(item.category)}
        >
          {categoryNameById(item.category)}
        </span>
      ),
    },
    {
      key: "metal",
      header: "Metal",
      className: "whitespace-nowrap",
      render: (item) => (
        <div>
          <p className="text-xs font-medium text-[#141414]">
            {formatLabel(item.metal)} · {item.purity}
          </p>
          <p className="text-[11px] text-[#6B655D]">
            Net {formatGrams(item.weights?.netWeightGrams)}
          </p>
        </div>
      ),
    },
    {
      key: "price",
      header: "Price",
      className: "whitespace-nowrap",
      render: (item) => {
        const id = safeId(item);
        if (item.basePrice !== undefined && item.basePrice > 0) {
          return (
            <div className="flex flex-col items-start">
              <span className="font-medium text-[#141414]">{formatINR(item.basePrice)}</span>
              <span className="text-[10px] text-[#6B655D]">+ Making at checkout</span>
            </div>
          );
        }
        const serverBreakup = breakupMap[id];
        const directPrice = item.computedPrice ?? item.sellingPrice ?? item.price;

        if (serverBreakup) {
          return (
            <button
              type="button"
              onClick={() => setBreakupTarget({ product: item, breakup: serverBreakup })}
              title="Click to view server price breakup"
              className="group inline-flex flex-col items-start text-left"
            >
              <span className="inline-flex items-center gap-1 font-medium text-[#141414] transition group-hover:text-[#9A7B3E]">
                {formatINR(serverBreakup.grandTotal)}
                <Calculator className="h-3 w-3 text-[#B89758] opacity-70" />
              </span>
              <span className="text-[10px] text-[#6B655D]">Server breakup</span>
            </button>
          );
        }

        if (directPrice !== undefined) {
          return <span className="font-medium text-[#141414]">{formatINR(directPrice)}</span>;
        }

        return (
          <Link
            href="/rates"
            className="text-[11px] font-medium text-amber-700 hover:underline"
            title="Ensure an active metal rate exists for this purity"
          >
            Check {item.purity} rate →
          </Link>
        );
      },
    },
    {
      key: "stock",
      header: "Stock",
      className: "whitespace-nowrap",
      render: (item) => (
        <StatusBadge
          status={item.stock <= 0 ? "out_of_stock" : item.stock <= 5 ? "medium" : "active"}
          tone={item.stock <= 0 ? "rose" : item.stock <= 5 ? "amber" : "emerald"}
          label={`${item.stock} units`}
        />
      ),
    },
    {
      key: "status",
      header: "Status",
      className: "whitespace-nowrap",
      render: (item) => <StatusBadge status={item.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      headerClassName: "text-right",
      className: "text-right whitespace-nowrap",
      render: (item) => {
        const isActive = item.status === "active";
        const busy = togglingId === safeId(item);
        return (
          <div className="inline-flex items-center gap-1.5">
            <ToggleSwitch
              checked={isActive}
              disabled={busy}
              label={isActive ? `Deactivate ${item.name}` : `Activate ${item.name}`}
              title={isActive ? "Click to deactivate product" : "Click to activate product"}
              onChange={() => void handleToggleProductStatus(item)}
            />
            <button
              type="button"
              onClick={() => handleOpenEdit(item)}
              className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#141414] transition hover:border-[#B89758] hover:text-[#9A7B3E]"
              title="Edit product"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(item)}
              className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#6B655D] transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
              title="Delete product"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catalog Management"
        title="Product Vault"
        subtitle="Manage active, draft, inactive, and archived Aurelia jewellery pieces."
        actions={
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-[#2a2a2a]"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        }
      />

      {/* Filters */}
      <div className="aurelia-card rounded-2xl p-4">
        <div className="mb-3 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B89758]">
          <Filter className="h-3.5 w-3.5" />
          Filters & Weight Range
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Search name or SKU..."
            className="rounded-xl border border-[#141414]/12 bg-white px-3 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none"
          />

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#141414]/12 bg-white px-3 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={safeId(cat)} value={safeId(cat)}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={metalFilter}
            onChange={(e) => {
              setMetalFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#141414]/12 bg-white px-3 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none"
          >
            <option value="">All Metals</option>
            <option value="gold">Gold</option>
            <option value="silver">Silver</option>
            <option value="platinum">Platinum</option>
            <option value="rose_gold">Rose Gold</option>
            <option value="white_gold">White Gold</option>
            <option value="mixed">Mixed</option>
          </select>

          <input
            type="number"
            min="0"
            step="0.1"
            value={minWeight}
            onChange={(e) => {
              setMinWeight(e.target.value);
              setPage(1);
            }}
            placeholder="Min weight (g)"
            className="rounded-xl border border-[#141414]/12 bg-white px-3 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none"
          />

          <input
            type="number"
            min="0"
            step="0.1"
            value={maxWeight}
            onChange={(e) => {
              setMaxWeight(e.target.value);
              setPage(1);
            }}
            placeholder="Max weight (g)"
            className="rounded-xl border border-[#141414]/12 bg-white px-3 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none"
          />

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#141414]/12 bg-white px-3 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="inactive">Inactive</option>
            <option value="archived">Archived</option>
          </select>

          <select
            value={sortFilter}
            onChange={(e) => {
              setSortFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#141414]/12 bg-white px-3 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name_asc">Name A–Z</option>
            <option value="name_desc">Name Z–A</option>
            <option value="price_asc">Price Low–High</option>
            <option value="price_desc">Price High–Low</option>
            <option value="weight_asc">Lightest First</option>
            <option value="weight_desc">Heaviest First</option>
            <option value="rating">Top Rated</option>
          </select>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={products}
        rowKey={(item) => safeId(item)}
        loading={loading}
        error={error}
        onRetry={() => void loadProducts()}
        emptyTitle="No jewellery pieces match your filters"
        emptyDescription="Reset your filters or add a new SKU to the Aurelia vault."
        emptyAction={
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#141414] px-4 py-2 text-xs font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add Product
          </button>
        }
        pagination={{
          page,
          totalPages,
          total,
          limit: 12,
          onPageChange: setPage,
        }}
      />

      <ProductFormDrawer
        key={`${editingProduct ? safeId(editingProduct) : "new"}-${drawerOpen ? "open" : "closed"}`}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        product={editingProduct}
        categories={categories}
        rates={rates}
        saving={saving}
        fieldErrors={fieldErrors}
        onSubmit={handleSave}
      />

      {/* Price Breakup Modal */}
      <Modal
        open={Boolean(breakupTarget)}
        onClose={() => setBreakupTarget(null)}
        title="Live Price Breakup"
        subtitle={
          breakupTarget
            ? `${breakupTarget.product.name} · ${formatLabel(breakupTarget.product.metal)} ${breakupTarget.product.purity} (${formatGrams(breakupTarget.product.weights?.netWeightGrams)})`
            : ""
        }
        size="sm"
        footer={
          <button
            type="button"
            onClick={() => setBreakupTarget(null)}
            className="rounded-xl bg-[#141414] px-4 py-2 text-xs font-medium text-white"
          >
            Close
          </button>
        }
      >
        {breakupTarget && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#6B655D]">Source</span>
              <StatusBadge
                status={breakupTarget.breakup.source === "server" ? "active" : "pending"}
                label={
                  breakupTarget.breakup.source === "server"
                    ? "Server Authoritative"
                    : "Local Estimate (3% GST)"
                }
              />
            </div>

            <div className="divide-y divide-[#141414]/8 rounded-xl border border-[#141414]/8 bg-[#FAF8F5] px-4">
              {breakupTarget.breakup.metalRatePerGram !== undefined && (
                <div className="flex justify-between py-2.5">
                  <span className="text-[#6B655D]">Live Metal Rate</span>
                  <span className="font-medium text-[#141414]">
                    {formatINR(breakupTarget.breakup.metalRatePerGram, true)} / g
                  </span>
                </div>
              )}
              {breakupTarget.breakup.metalValue !== undefined && (
                <div className="flex justify-between py-2.5">
                  <span className="text-[#6B655D]">Metal Value</span>
                  <span className="font-medium text-[#141414]">
                    {formatINR(breakupTarget.breakup.metalValue, true)}
                  </span>
                </div>
              )}
              {breakupTarget.breakup.makingCharges !== undefined && (
                <div className="flex justify-between py-2.5">
                  <span className="text-[#6B655D]">Making Charges</span>
                  <span className="font-medium text-[#141414]">
                    {formatINR(breakupTarget.breakup.makingCharges, true)}
                  </span>
                </div>
              )}
              {(breakupTarget.breakup.stoneValue ?? 0) > 0 && (
                <div className="flex justify-between py-2.5">
                  <span className="text-[#6B655D]">Stone Value</span>
                  <span className="font-medium text-[#141414]">
                    {formatINR(breakupTarget.breakup.stoneValue, true)}
                  </span>
                </div>
              )}
              {breakupTarget.breakup.subtotal !== undefined && (
                <div className="flex justify-between py-2.5">
                  <span className="text-[#6B655D]">Subtotal</span>
                  <span className="font-medium text-[#141414]">
                    {formatINR(breakupTarget.breakup.subtotal, true)}
                  </span>
                </div>
              )}
              {breakupTarget.breakup.gstAmount !== undefined && (
                <div className="flex justify-between py-2.5">
                  <span className="text-[#6B655D]">GST</span>
                  <span className="font-medium text-[#141414]">
                    {formatINR(breakupTarget.breakup.gstAmount, true)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl bg-[#141414] px-4 py-3 text-white">
              <span className="text-xs font-medium text-white/80">Estimated Final Price</span>
              <span className="font-editorial text-2xl font-semibold text-[#D9C49A]">
                {formatINR(breakupTarget.breakup.grandTotal)}
              </span>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        loading={deleting}
        title="Delete product from vault?"
        description={
          deleteTarget
            ? `Are you sure you want to permanently remove "${deleteTarget.name}" (${deleteTarget.sku})?`
            : ""
        }
        confirmLabel="Delete Product"
      />
    </div>
  );
}

function ProductsCatalogWithParams() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get("search") ?? "";
  return <ProductsCatalogContent key={initialSearch} initialSearch={initialSearch} />;
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="skeleton h-64 w-full rounded-2xl" />}>
      <ProductsCatalogWithParams />
    </Suspense>
  );
}
