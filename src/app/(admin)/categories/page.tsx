"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { categoryService } from "@/lib/api/services";
import { ApiClientError } from "@/lib/api/client";
import type { Category, CategoryPayload } from "@/lib/api/types";
import { getErrorMessage } from "@/lib/format";
import { cn, safeId, slugify } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ImagePreview } from "@/components/ui/ImagePreview";
import { Drawer } from "@/components/ui/Drawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { FormField, inputClass, inputErrorClass } from "@/components/ui/FormField";
import { MediaUploadField } from "@/components/ui/MediaUploadField";
import { useToast } from "@/components/ui/ToastProvider";

export default function CategoriesPage() {
  const toast = useToast();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const limit = 15;

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Form fields
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [image, setImage] = useState("");
  const [parent, setParent] = useState("");
  const [displayOrder, setDisplayOrder] = useState("0");
  const [isActive, setIsActive] = useState(true);

  // Delete state
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteBlockedMessage, setDeleteBlockedMessage] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await categoryService.listAdmin();
      list.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      setCategories(list);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load categories."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadCategories();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setSlug("");
    setDescription("");
    setImage("");
    setParent("");
    setDisplayOrder(String(categories.length + 1));
    setIsActive(true);
    setFieldErrors({});
    setDrawerOpen(true);
  };

  const getImageUrl = (img: Category["image"]): string => {
    if (!img) return "";
    return typeof img === "string" ? img : img.url ?? "";
  };

  const openEdit = (cat: Category) => {
    setEditing(cat);
    setName(cat.name);
    setSlug(cat.slug);
    setDescription(cat.description ?? "");
    setImage(getImageUrl(cat.image));
    setParent(typeof cat.parent === "object" ? cat.parent?._id ?? "" : cat.parent ?? "");
    setDisplayOrder(String(cat.displayOrder ?? 0));
    setIsActive(Boolean(cat.isActive));
    setFieldErrors({});
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});

    const payload: CategoryPayload = {
      name: name.trim(),
      slug: slug.trim() || slugify(name),
      description: description.trim() || undefined,
      image: image.trim() ? { url: image.trim(), alt: name.trim() } : undefined,
      parent: parent || null,
      isActive,
      displayOrder: Number(displayOrder) || 0,
    };

    try {
      if (editing) {
        await categoryService.update(safeId(editing), payload);
        toast.success("Category updated", `${payload.name} saved successfully.`);
      } else {
        await categoryService.create(payload);
        toast.success("Category created", `${payload.name} added to catalog.`);
      }
      setDrawerOpen(false);
      void loadCategories();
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
    setDeleteBlockedMessage(null);
    try {
      await categoryService.remove(safeId(deleteTarget));
      toast.success("Category deleted", `${deleteTarget.name} removed.`);
      setDeleteTarget(null);
      void loadCategories();
    } catch (err) {
      const msg = getErrorMessage(err, "Category could not be deleted.");
      if (err instanceof ApiClientError && (err.statusCode === 400 || err.statusCode === 409)) {
        setDeleteBlockedMessage(
          `${msg} Please reassign or remove any linked products before deleting this category.`
        );
      } else {
        toast.error("Delete failed", msg);
      }
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleCategory = async (cat: Category) => {
    const id = safeId(cat);
    const nextActive = !cat.isActive;
    setTogglingId(id);
    try {
      await categoryService.update(id, { isActive: nextActive });
      toast.success(
        nextActive ? "Category activated" : "Category deactivated",
        `${cat.name} is now ${nextActive ? "visible on storefront" : "hidden"}.`
      );
      void loadCategories();
    } catch (err) {
      toast.error("Status update failed", getErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const resolveParentName = (cat: Category) => {
    if (!cat.parent) return "Top-level";
    if (typeof cat.parent === "object") return cat.parent.name ?? "Parent";
    const found = categories.find((item) => safeId(item) === cat.parent);
    return found?.name ?? "—";
  };

  const totalPages = Math.max(1, Math.ceil(categories.length / limit));
  const paginated = categories.slice((page - 1) * limit, page * limit);

  const columns: DataTableColumn<Category>[] = [
    {
      key: "category",
      header: "Category",
      render: (cat) => (
        <div className="flex items-center gap-3">
          <ImagePreview src={getImageUrl(cat.image)} alt={cat.name} className="h-10 w-10" />
          <div>
            <p className="font-medium text-[#141414]">{cat.name}</p>
            <p className="text-xs text-[#6B655D]">/{cat.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: "parent",
      header: "Parent",
      render: (cat) => <span className="text-xs text-[#6B655D]">{resolveParentName(cat)}</span>,
    },
    {
      key: "order",
      header: "Order",
      render: (cat) => (
        <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-[#F4EFE4] px-2 text-xs font-semibold text-[#84662E]">
          {cat.displayOrder ?? 0}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (cat) => (
        <StatusBadge
          status={cat.isActive ? "active" : "inactive"}
          label={cat.isActive ? "Active" : "Hidden"}
        />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      headerClassName: "text-right",
      className: "text-right",
      render: (cat) => (
        <div className="inline-flex items-center gap-2">
          <ToggleSwitch
            checked={Boolean(cat.isActive)}
            disabled={togglingId === safeId(cat)}
            label={cat.isActive ? `Deactivate ${cat.name}` : `Activate ${cat.name}`}
            title={cat.isActive ? "Click to hide/deactivate category" : "Click to activate category"}
            onChange={() => void handleToggleCategory(cat)}
          />
          <button
            type="button"
            onClick={() => openEdit(cat)}
            className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#141414] transition hover:border-[#B89758] hover:text-[#9A7B3E]"
            title="Edit category"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setDeleteBlockedMessage(null);
              setDeleteTarget(cat);
            }}
            className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#6B655D] transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
            title="Delete category"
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
        eyebrow="Catalog Taxonomy"
        title="Categories"
        subtitle="Organize jewellery collections, hierarchy, display ordering, and storefront visibility."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-[#2a2a2a]"
          >
            <Plus className="h-4 w-4" />
            Add Category
          </button>
        }
      />

      {deleteBlockedMessage && (
        <div className="flex items-start justify-between gap-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <p>{deleteBlockedMessage}</p>
          <button
            type="button"
            onClick={() => setDeleteBlockedMessage(null)}
            className="shrink-0 font-semibold text-amber-800 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      <DataTable
        columns={columns}
        data={paginated}
        rowKey={(item) => safeId(item)}
        loading={loading}
        error={error}
        onRetry={() => void loadCategories()}
        emptyTitle="No categories yet"
        emptyDescription="Create your first jewellery category such as Necklaces, Rings, or Bangles."
        pagination={{
          page,
          totalPages,
          total: categories.length,
          limit,
          onPageChange: setPage,
        }}
      />

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? "Edit Category" : "New Category"}
        subtitle="Configure collection metadata and storefront navigation order."
        widthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-xl border border-[#141414]/12 bg-white px-4 py-2 text-xs font-medium text-[#141414] hover:bg-[#FAF8F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="category-form"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-5 py-2 text-xs font-medium text-white hover:bg-[#2a2a2a] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editing ? "Save Category" : "Create Category"}
            </button>
          </>
        }
      >
        <form id="category-form" onSubmit={handleSave} className="space-y-4">
          <FormField label="Name" htmlFor="c-name" error={fieldErrors.name} required>
            <input
              id="c-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Bridal Necklaces"
              className={cn(inputClass, fieldErrors.name && inputErrorClass)}
            />
          </FormField>

          <FormField label="Slug" htmlFor="c-slug" error={fieldErrors.slug} required>
            <div className="flex gap-2">
              <input
                id="c-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="bridal-necklaces"
                className={cn(inputClass, fieldErrors.slug && inputErrorClass)}
              />
              <button
                type="button"
                onClick={() => setSlug(slugify(name))}
                className="shrink-0 rounded-xl border border-[#D9C49A] bg-[#F4EFE4] px-3 py-2 text-xs font-medium text-[#84662E]"
              >
                Auto
              </button>
            </div>
          </FormField>

          <FormField label="Description" htmlFor="c-desc" error={fieldErrors.description}>
            <textarea
              id="c-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </FormField>

          <FormField label="Thumbnail Image" htmlFor="c-img" error={fieldErrors.image}>
            <MediaUploadField
              value={image}
              onChange={setImage}
              accept="image"
              error={fieldErrors.image}
              previewAlt={name || "Category image"}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Parent Category" htmlFor="c-parent" error={fieldErrors.parent}>
              <select
                id="c-parent"
                value={parent}
                onChange={(e) => setParent(e.target.value)}
                className={inputClass}
              >
                <option value="">None (Top-level)</option>
                {categories
                  .filter((c) => !editing || safeId(c) !== safeId(editing))
                  .map((c) => (
                    <option key={safeId(c)} value={safeId(c)}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </FormField>

            <FormField label="Display Order" htmlFor="c-order" error={fieldErrors.displayOrder}>
              <input
                id="c-order"
                type="number"
                min="0"
                step="1"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 pt-1 text-sm text-[#141414]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#B89758]"
            />
            Visible on customer storefront
          </label>
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        loading={deleting}
        title="Delete category?"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? If products are linked to this category, deletion will be blocked until they are reassigned.`
            : ""
        }
        confirmLabel="Delete Category"
      />
    </div>
  );
}
