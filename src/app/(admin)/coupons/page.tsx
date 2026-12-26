"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { categoryService, couponService } from "@/lib/api/services";
import { ApiClientError } from "@/lib/api/client";
import type { Category, Coupon, CouponPayload, DiscountType } from "@/lib/api/types";
import { formatDate, formatINR, getErrorMessage, toDateInputValue } from "@/lib/format";
import { cn, safeId } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { FormField, inputClass, inputErrorClass } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/ToastProvider";

export default function CouponsPage() {
  const toast = useToast();

  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const limit = 15;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<DiscountType>("percentage");
  const [discountValue, setDiscountValue] = useState("10");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("0");
  const [usageLimit, setUsageLimit] = useState("");
  const [applicableCategories, setApplicableCategories] = useState<string[]>([]);
  const [startsAt, setStartsAt] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [isActive, setIsActive] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState<Coupon | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, cats] = await Promise.all([
        couponService.list(),
        categoryService.listAdmin().catch(() => [] as Category[]),
      ]);
      setCoupons(list);
      setCategories(cats);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to fetch promo codes."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCoupons();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadCoupons]);

  const openCreate = () => {
    const today = new Date();
    const nextMonth = new Date();
    nextMonth.setDate(today.getDate() + 30);
    setEditing(null);
    setCode("");
    setDescription("");
    setDiscountType("percentage");
    setDiscountValue("10");
    setMaxDiscount("");
    setMinOrderAmount("0");
    setUsageLimit("");
    setApplicableCategories([]);
    setStartsAt(toDateInputValue(today));
    setExpiresAt(toDateInputValue(nextMonth));
    setIsActive(true);
    setFieldErrors({});
    setModalOpen(true);
  };

  const openEdit = (coupon: Coupon) => {
    setEditing(coupon);
    setCode(coupon.code);
    setDescription(coupon.description ?? "");
    setDiscountType(coupon.discountType);
    setDiscountValue(String(coupon.discountValue));
    setMaxDiscount(coupon.maxDiscount != null ? String(coupon.maxDiscount) : "");
    setMinOrderAmount(String(coupon.minOrderAmount ?? 0));
    setUsageLimit(coupon.usageLimit != null ? String(coupon.usageLimit) : "");
    setApplicableCategories(
      Array.isArray(coupon.applicableCategories)
        ? coupon.applicableCategories
            .map((cat) => (typeof cat === "object" ? cat._id ?? "" : cat))
            .filter(Boolean)
        : []
    );
    setStartsAt(coupon.startsAt ? coupon.startsAt.slice(0, 10) : "");
    setExpiresAt(coupon.expiresAt ? coupon.expiresAt.slice(0, 10) : "");
    setIsActive(Boolean(coupon.isActive));
    setFieldErrors({});
    setModalOpen(true);
  };

  const toggleCategory = (id: string) => {
    setApplicableCategories((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});

    const payload: CouponPayload = {
      code: code.trim().toUpperCase(),
      description: description.trim() || undefined,
      discountType,
      discountValue: Number(discountValue) || 0,
      maxDiscount: maxDiscount.trim() ? Number(maxDiscount) : null,
      minOrderAmount: Number(minOrderAmount) || 0,
      applicableCategories:
        applicableCategories.length > 0 ? applicableCategories : undefined,
      usageLimit: usageLimit.trim() ? Number(usageLimit) : null,
      startsAt,
      expiresAt,
      isActive,
    };

    try {
      if (editing) {
        await couponService.update(safeId(editing), payload);
        toast.success("Coupon updated", `${payload.code} saved.`);
      } else {
        await couponService.create(payload);
        toast.success("Coupon created", `${payload.code} is now ready.`);
      }
      setModalOpen(false);
      void loadCoupons();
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

  const handleToggleCoupon = async (coupon: Coupon) => {
    const id = safeId(coupon);
    const nextActive = !coupon.isActive;
    setTogglingId(id);
    try {
      await couponService.update(id, { isActive: nextActive });
      toast.success(
        nextActive ? "Coupon activated" : "Coupon deactivated",
        `${coupon.code} is now ${nextActive ? "active" : "inactive"}.`
      );
      void loadCoupons();
    } catch (err) {
      toast.error("Status update failed", getErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await couponService.remove(safeId(deleteTarget));
      toast.success("Coupon deleted", `${deleteTarget.code} removed.`);
      setDeleteTarget(null);
      void loadCoupons();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(coupons.length / limit));
  const paginated = coupons.slice((page - 1) * limit, page * limit);

  const columns: DataTableColumn<Coupon>[] = [
    {
      key: "code",
      header: "Code",
      render: (c) => (
        <div>
          <span className="inline-block rounded-lg border border-[#D9C49A] bg-[#F4EFE4] px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-[#84662E]">
            {c.code}
          </span>
          {c.description && <p className="mt-1 text-xs text-[#6B655D]">{c.description}</p>}
        </div>
      ),
    },
    {
      key: "discount",
      header: "Benefit",
      render: (c) => (
        <div>
          <p className="font-medium text-[#141414]">
            {c.discountType === "percentage"
              ? `${c.discountValue}% off`
              : `${formatINR(c.discountValue)} off`}
          </p>
          <p className="text-[11px] text-[#6B655D]">
            Min {formatINR(c.minOrderAmount ?? 0)}
            {c.maxDiscount ? ` · Cap ${formatINR(c.maxDiscount)}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "usage",
      header: "Usage",
      render: (c) => (
        <span className="text-xs text-[#6B655D]">
          {c.usedCount ?? 0} / {c.usageLimit ?? "∞"}
        </span>
      ),
    },
    {
      key: "validity",
      header: "Validity",
      render: (c) => (
        <span className="text-xs text-[#6B655D]">
          {formatDate(c.startsAt)} – {formatDate(c.expiresAt)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (c) => <StatusBadge status={c.isActive ? "active" : "inactive"} />,
    },
    {
      key: "actions",
      header: "Actions",
      headerClassName: "text-right",
      className: "text-right",
      render: (c) => (
        <div className="inline-flex items-center gap-2">
          <ToggleSwitch
            checked={Boolean(c.isActive)}
            disabled={togglingId === safeId(c)}
            label={c.isActive ? `Deactivate ${c.code}` : `Activate ${c.code}`}
            title={c.isActive ? "Click to deactivate coupon" : "Click to activate coupon"}
            onChange={() => void handleToggleCoupon(c)}
          />
          <button
            type="button"
            onClick={() => openEdit(c)}
            className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#141414] hover:border-[#B89758]"
            title="Edit coupon"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(c)}
            className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#6B655D] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
            title="Delete coupon"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Promotions"
        title="Coupons & Discounts"
        subtitle="Create festive codes, making-charge offers, and minimum-spend privileges."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#2a2a2a]"
          >
            <Plus className="h-4 w-4" />
            Create Coupon
          </button>
        }
      />

      <DataTable
        columns={columns}
        data={paginated}
        rowKey={(c) => safeId(c)}
        loading={loading}
        error={error}
        onRetry={() => void loadCoupons()}
        emptyTitle="No promo codes yet"
        emptyDescription="Launch your first seasonal privilege code for Aurelia shoppers."
        pagination={{
          page,
          totalPages,
          total: coupons.length,
          limit,
          onPageChange: setPage,
        }}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.code}` : "Create Promo Coupon"}
        subtitle="Coupon codes are automatically normalized to uppercase."
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-[#141414]/12 bg-white px-4 py-2 text-xs font-medium text-[#141414]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="coupon-form"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-5 py-2 text-xs font-medium text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editing ? "Save Coupon" : "Create Coupon"}
            </button>
          </>
        }
      >
        <form id="coupon-form" onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Coupon Code" htmlFor="cp-code" error={fieldErrors.code} required>
              <input
                id="cp-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="DIWALI25"
                className={cn(inputClass, "font-mono uppercase", fieldErrors.code && inputErrorClass)}
              />
            </FormField>

            <FormField label="Discount Type" htmlFor="cp-type" error={fieldErrors.discountType}>
              <select
                id="cp-type"
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as DiscountType)}
                className={inputClass}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (INR ₹)</option>
              </select>
            </FormField>
          </div>

          <FormField label="Description" htmlFor="cp-desc" error={fieldErrors.description}>
            <input
              id="cp-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Festive privilege on bridal gold & diamond sets"
              className={inputClass}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              label={discountType === "percentage" ? "Discount (%)" : "Discount (₹)"}
              htmlFor="cp-val"
              error={fieldErrors.discountValue}
              required
            >
              <input
                id="cp-val"
                type="number"
                min="0"
                step="0.01"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className={inputClass}
              />
            </FormField>

            <FormField label="Max Discount (₹)" htmlFor="cp-max" error={fieldErrors.maxDiscount}>
              <input
                id="cp-max"
                type="number"
                min="0"
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                placeholder="Optional cap"
                className={inputClass}
              />
            </FormField>

            <FormField label="Min Order (₹)" htmlFor="cp-min" error={fieldErrors.minOrderAmount}>
              <input
                id="cp-min"
                type="number"
                min="0"
                value={minOrderAmount}
                onChange={(e) => setMinOrderAmount(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Usage Limit" htmlFor="cp-limit" error={fieldErrors.usageLimit}>
              <input
                id="cp-limit"
                type="number"
                min="1"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                placeholder="Unlimited"
                className={inputClass}
              />
            </FormField>

            <FormField label="Starts At" htmlFor="cp-start" error={fieldErrors.startsAt} required>
              <input
                id="cp-start"
                type="date"
                required
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className={inputClass}
              />
            </FormField>

            <FormField label="Expires At" htmlFor="cp-end" error={fieldErrors.expiresAt} required>
              <input
                id="cp-end"
                type="date"
                required
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          {categories.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-[#141414]/85">
                Applicable Categories (Optional — leave empty for all)
              </p>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => {
                  const id = safeId(cat);
                  const active = applicableCategories.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleCategory(id)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition",
                        active
                          ? "border-[#141414] bg-[#141414] text-[#D9C49A]"
                          : "border-[#141414]/12 bg-white text-[#6B655D] hover:border-[#B89758]"
                      )}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <label className="inline-flex cursor-pointer items-center gap-2.5 pt-1 text-sm text-[#141414]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#B89758]"
            />
            Active and redeemable at checkout
          </label>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        loading={deleting}
        title="Delete coupon?"
        description={
          deleteTarget
            ? `Permanently delete coupon "${deleteTarget.code}"? Customers will no longer be able to apply it.`
            : ""
        }
        confirmLabel="Delete Coupon"
      />
    </div>
  );
}
