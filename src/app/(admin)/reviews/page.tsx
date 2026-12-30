"use client";

import { useCallback, useEffect, useState } from "react";
import { Star, Trash2 } from "lucide-react";
import { productService, reviewService } from "@/lib/api/services";
import type { Product, Review } from "@/lib/api/types";
import { formatDateTime, getErrorMessage } from "@/lib/format";
import { safeId } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

export default function ReviewsPage() {
  const toast = useToast();

  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [reviews, setReviews] = useState<Review[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Review | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadProducts = useCallback(async () => {
    try {
      const res = await productService.listAdmin({ page: 1, limit: 100 });
      setProducts(res.items);
      if (res.items.length > 0 && !selectedProductId) {
        setSelectedProductId(safeId(res.items[0]));
      }
    } catch {
      // Allow manual productId entry if offline
    }
  }, [selectedProductId]);

  const loadReviews = useCallback(async () => {
    if (!selectedProductId.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await reviewService.listByProduct(selectedProductId.trim(), page, 20);
      setReviews(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } catch (err) {
      setReviews([]);
      setError(getErrorMessage(err, "Unable to fetch product reviews."));
    } finally {
      setLoading(false);
    }
  }, [selectedProductId, page]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProducts();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadProducts]);

  useEffect(() => {
    if (!selectedProductId.trim()) return;
    const timer = window.setTimeout(() => {
      void loadReviews();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [selectedProductId, loadReviews]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await reviewService.remove(safeId(deleteTarget));
      toast.success("Review removed");
      setDeleteTarget(null);
      void loadReviews();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<Review>[] = [
    {
      key: "author",
      header: "Customer",
      render: (r) => (
        <div>
          <p className="font-medium text-[#141414]">
            {typeof r.user === "object" ? r.user?.name || r.user?.email || "Client" : "Client"}
          </p>
          {r.isVerifiedPurchase && (
            <StatusBadge status="active" tone="emerald" label="Verified Purchase" className="mt-1" />
          )}
        </div>
      ),
    },
    {
      key: "rating",
      header: "Rating",
      render: (r) => (
        <div className="inline-flex items-center gap-1 text-[#B89758]">
          <Star className="h-3.5 w-3.5 fill-[#B89758]" />
          <span className="text-sm font-semibold text-[#141414]">{r.rating} / 5</span>
        </div>
      ),
    },
    {
      key: "comment",
      header: "Review",
      render: (r) => (
        <div className="max-w-md">
          {r.title && <p className="font-medium text-[#141414]">{r.title}</p>}
          <p className="text-xs leading-relaxed text-[#6B655D]">{r.comment}</p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Posted",
      render: (r) => <span className="text-xs text-[#6B655D]">{formatDateTime(r.createdAt)}</span>,
    },
    {
      key: "action",
      header: "Action",
      headerClassName: "text-right",
      className: "text-right",
      render: (r) => (
        <button
          type="button"
          onClick={() => setDeleteTarget(r)}
          className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#6B655D] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
          title="Delete review"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reputation & Moderation"
        title="Product Reviews"
        subtitle="Inspect verified customer reviews per product and moderate inappropriate feedback."
      />

      <div className="aurelia-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <select
          value={selectedProductId}
          onChange={(e) => {
            setSelectedProductId(e.target.value);
            setPage(1);
          }}
          className="w-full min-w-0 rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:max-w-md sm:flex-1"
        >
          <option value="">Select a product...</option>
          {products.map((p) => (
            <option key={safeId(p)} value={safeId(p)}>
              {p.name} ({p.sku})
            </option>
          ))}
        </select>

        <input
          type="text"
          value={selectedProductId}
          onChange={(e) => {
            setSelectedProductId(e.target.value);
            setPage(1);
          }}
          placeholder="Or enter Product ID directly..."
          className="w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:max-w-xs"
        />
      </div>

      <DataTable
        columns={columns}
        data={reviews}
        rowKey={(r) => safeId(r)}
        loading={loading}
        error={error}
        onRetry={() => void loadReviews()}
        emptyTitle="No reviews found"
        emptyDescription="Select a product above to view and moderate customer reviews."
        pagination={{ page, totalPages, total, limit: 20, onPageChange: setPage }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        loading={deleting}
        title="Delete review?"
        description="Permanently delete this customer review from the storefront?"
        confirmLabel="Delete Review"
      />
    </div>
  );
}
