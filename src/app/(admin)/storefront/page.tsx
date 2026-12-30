"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ExternalLink,
  Film,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  Pencil,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { cmsService } from "@/lib/api/services";
import { ApiClientError } from "@/lib/api/client";
import type { CmsItem, CmsItemPayload, CmsSectionType } from "@/lib/api/types";
import { getErrorMessage } from "@/lib/format";
import { cn, safeId } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ImagePreview } from "@/components/ui/ImagePreview";
import { Drawer } from "@/components/ui/Drawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ApiErrorState } from "@/components/ui/ApiErrorState";
import { FormField, inputClass, inputErrorClass } from "@/components/ui/FormField";
import { MediaUploadField } from "@/components/ui/MediaUploadField";
import { LucideIconPicker, resolveTrustIcon } from "@/components/ui/LucideIconPicker";
import { useToast } from "@/components/ui/ToastProvider";

const TABS: Array<{ id: CmsSectionType; label: string; icon: typeof ImageIcon; hint: string }> = [
  { id: "hero-banners", label: "Hero Banners", icon: ImageIcon, hint: "Top homepage slider slides" },
  { id: "promo-banners", label: "Promo Banners", icon: Sparkles, hint: "Promotional showcase banners" },
  { id: "occasions", label: "Shop by Occasion", icon: ImageIcon, hint: "Wedding, Festive, Office cards" },
  { id: "style-stories", label: "Style Stories / Reels", icon: Film, hint: "Video reels & lookbook stories" },
  { id: "trust-cards", label: "Trust Assurance", icon: ShieldCheck, hint: "Hallmark & guarantee cards" },
  { id: "announcements", label: "Trust Bar", icon: Megaphone, hint: "Top header announcement strip" },
  { id: "social-links", label: "Social Links", icon: Share2, hint: "Footer & header social icon links" },
];

const SOCIAL_ICON_PRESETS = [
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "youtube", label: "YouTube" },
  { value: "pinterest", label: "Pinterest" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "twitter", label: "X / Twitter" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "globe", label: "Website / Globe" },
];

export default function StorefrontCmsPage() {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<CmsSectionType>("hero-banners");

  const [items, setItems] = useState<CmsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Drawer editor state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<CmsItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Backend-aligned fields
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [ctaText, setCtaText] = useState("");
  const [badge, setBadge] = useState("");
  const [icon, setIcon] = useState("shield-check");
  const [displayOrder, setDisplayOrder] = useState("1");
  const [isActive, setIsActive] = useState(true);

  // Extra rich fields stored in backend `metadata`
  const [metaHighlightWord, setMetaHighlightWord] = useState("");
  const [metaMobileImage, setMetaMobileImage] = useState("");
  const [metaSecondaryCtaLabel, setMetaSecondaryCtaLabel] = useState("");
  const [metaSecondaryCtaLink, setMetaSecondaryCtaLink] = useState("");
  const [metaMode, setMetaMode] = useState<"scrolling" | "static">("scrolling");

  // Delete dialog
  const [deleteTarget, setDeleteTarget] = useState<CmsItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadSection = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await cmsService.listAdmin(activeTab);
      list.sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
      setItems(list);
    } catch (err) {
      setItems([]);
      setError(getErrorMessage(err, `Unable to load ${activeTab} CMS items.`));
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadSection();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadSection]);

  const openCreate = () => {
    setEditing(null);
    setFieldErrors({});
    setTitle("");
    setSubtitle("");
    setDescription("");
    setImageUrl("");
    setVideoUrl("");
    setLinkUrl("");
    setCtaText("");
    setBadge("");
    setIcon(activeTab === "social-links" ? "instagram" : "shield-check");
    setDisplayOrder(String(items.length + 1));
    setIsActive(true);
    setMetaHighlightWord("");
    setMetaMobileImage("");
    setMetaSecondaryCtaLabel("");
    setMetaSecondaryCtaLink("");
    setMetaMode("scrolling");
    setDrawerOpen(true);
  };

  const openEdit = (item: CmsItem) => {
    const meta = (item.metadata ?? {}) as Record<string, unknown>;
    setEditing(item);
    setFieldErrors({});
    setTitle(item.title ?? "");
    setSubtitle(item.subtitle ?? "");
    setDescription(item.description ?? "");
    setImageUrl(item.imageUrl ?? "");
    setVideoUrl(item.videoUrl ?? "");
    setLinkUrl(item.linkUrl ?? "");
    setCtaText(item.ctaText ?? "");
    setBadge(item.badge ?? "");
    setIcon(item.icon ?? (activeTab === "social-links" ? "instagram" : "shield-check"));
    setDisplayOrder(String(item.displayOrder ?? 1));
    setIsActive(Boolean(item.isActive));
    setMetaHighlightWord(typeof meta.highlightWord === "string" ? meta.highlightWord : "");
    setMetaMobileImage(typeof meta.mobileImage === "string" ? meta.mobileImage : "");
    setMetaSecondaryCtaLabel(typeof meta.secondaryCtaLabel === "string" ? meta.secondaryCtaLabel : "");
    setMetaSecondaryCtaLink(typeof meta.secondaryCtaLink === "string" ? meta.secondaryCtaLink : "");
    setMetaMode(meta.mode === "static" ? "static" : "scrolling");
    setDrawerOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});

    const metadata: Record<string, unknown> = {};
    if (activeTab === "hero-banners") {
      if (metaHighlightWord.trim()) metadata.highlightWord = metaHighlightWord.trim();
      if (metaMobileImage.trim()) metadata.mobileImage = metaMobileImage.trim();
      if (metaSecondaryCtaLabel.trim()) metadata.secondaryCtaLabel = metaSecondaryCtaLabel.trim();
      if (metaSecondaryCtaLink.trim()) metadata.secondaryCtaLink = metaSecondaryCtaLink.trim();
    } else if (activeTab === "promo-banners") {
      if (metaMobileImage.trim()) metadata.mobileImage = metaMobileImage.trim();
    } else if (activeTab === "announcements") {
      metadata.mode = metaMode;
    }

    const payload: CmsItemPayload = {
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      description: description.trim() || undefined,
      imageUrl: imageUrl.trim() || undefined,
      videoUrl: videoUrl.trim() || undefined,
      linkUrl: linkUrl.trim() || undefined,
      ctaText: ctaText.trim() || undefined,
      badge: badge.trim() || undefined,
      icon:
        activeTab === "trust-cards" || activeTab === "social-links"
          ? icon.trim() || undefined
          : undefined,
      displayOrder: Number(displayOrder) || 1,
      isActive,
      metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    };

    try {
      if (editing) {
        await cmsService.update(activeTab, safeId(editing), payload);
        toast.success("CMS item updated", `"${payload.title}" saved.`);
      } else {
        await cmsService.create(activeTab, payload);
        toast.success("CMS item created", `"${payload.title}" published.`);
      }
      setDrawerOpen(false);
      void loadSection();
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

  const toggleActive = async (item: CmsItem) => {
    const id = safeId(item);
    setTogglingId(id);
    try {
      await cmsService.update(activeTab, id, { isActive: !item.isActive });
      toast.success(!item.isActive ? "Item published live" : "Item hidden from site");
      void loadSection();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await cmsService.remove(activeTab, safeId(deleteTarget));
      toast.success("Item deleted", `"${deleteTarget.title}" removed.`);
      setDeleteTarget(null);
      void loadSection();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const activeMeta = TABS.find((t) => t.id === activeTab);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Editorial Studio"
        title="Storefront CMS"
        subtitle="Manage live hero slides, promo banners, occasions, video reels, trust cards, and announcement bars."
        actions={
          <>
            <button
              type="button"
              onClick={() => void loadSection()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs font-medium text-[#141414] hover:border-[#B89758]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a2a]"
            >
              <Plus className="h-4 w-4" />
              Add Entry
            </button>
          </>
        }
      />

      {/* Tabs */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-[#141414]/10 pb-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition",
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

      {error && !loading ? (
        <ApiErrorState message={error} onRetry={() => void loadSection()} />
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="skeleton h-52 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="aurelia-card rounded-2xl p-8 text-center sm:p-14">
          <p className="font-editorial text-2xl font-semibold text-[#141414]">
            No {activeMeta?.label ?? "CMS"} items yet
          </p>
          <p className="mt-1 text-xs text-[#6B655D]">
            {activeMeta?.hint || "Add your first block to populate this storefront section."}
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-[#141414] px-4 py-2 text-xs font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" /> Add Entry
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <div
              key={safeId(item)}
              className="aurelia-card flex flex-col overflow-hidden rounded-2xl transition hover:border-[#B89758]/60"
            >
              {activeTab !== "trust-cards" &&
                activeTab !== "announcements" &&
                activeTab !== "social-links" && (
                <div className="relative h-40 w-full overflow-hidden bg-[#FAF8F5]">
                  <ImagePreview
                    src={item.imageUrl}
                    alt={item.title}
                    className="h-full w-full"
                    rounded="rounded-none"
                  />
                  <span className="absolute left-3 top-3 rounded-full bg-[#141414]/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#D9C49A] backdrop-blur-sm">
                    Order #{item.displayOrder}
                  </span>
                </div>
              )}

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {item.badge && (
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#B89758]">
                        {item.badge}
                      </p>
                    )}
                    {activeTab === "trust-cards" && item.icon && (() => {
                      const matched = resolveTrustIcon(item.icon);
                      const TrustIcon = matched?.icon;
                      return (
                        <div className="mb-1.5 flex items-center gap-2">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D9C49A]/70 bg-[#F4EFE4] text-[#9A7B3E]">
                            {TrustIcon ? (
                              <TrustIcon className="h-4 w-4" strokeWidth={1.75} />
                            ) : (
                              <span className="text-[10px] font-bold">?</span>
                            )}
                          </span>
                          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B89758]">
                            {item.icon} · Order #{item.displayOrder}
                            {!matched && (
                              <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] text-amber-800">
                                Check name
                              </span>
                            )}
                          </p>
                        </div>
                      );
                    })()}
                    {activeTab === "social-links" && item.icon && (
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B89758]">
                        Icon: {item.icon} · Order #{item.displayOrder}
                      </p>
                    )}
                    {activeTab === "announcements" && (
                      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#B89758]">
                        {String((item.metadata as Record<string, unknown>)?.mode ?? "scrolling")} · Order #{item.displayOrder}
                      </p>
                    )}
                    <h3 className="mt-1 font-editorial text-xl font-semibold leading-snug text-[#141414]">
                      {item.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    disabled={togglingId === safeId(item)}
                    onClick={() => void toggleActive(item)}
                    title={item.isActive ? "Click to hide on storefront" : "Click to publish live"}
                    className="cursor-pointer rounded-full transition hover:opacity-85 hover:ring-2 hover:ring-[#B89758]/25 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <StatusBadge
                      status={item.isActive ? "active" : "inactive"}
                      label={item.isActive ? "Live" : "Hidden"}
                    />
                  </button>
                </div>

                {activeTab === "social-links" && item.linkUrl && (
                  <a
                    href={item.linkUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex max-w-full items-center gap-1.5 truncate text-xs font-medium text-[#9A7B3E] hover:text-[#141414]"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{item.linkUrl}</span>
                  </a>
                )}

                {item.subtitle && (
                  <p className="mt-1 text-xs font-medium text-[#6B655D]">{item.subtitle}</p>
                )}
                {item.description && (
                  <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#6B655D]">
                    {item.description}
                  </p>
                )}

                <div className="mt-auto flex items-center justify-end gap-1.5 border-t border-[#141414]/8 pt-4">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="rounded-lg border border-[#141414]/12 bg-white p-1.5 text-[#141414] hover:border-[#B89758]"
                      title="Edit"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="rounded-lg border border-[#141414]/12 bg-white p-1.5 text-[#6B655D] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Editor Drawer */}
      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editing ? "Edit Storefront Block" : "Add Storefront Block"}
        subtitle={activeMeta?.hint ?? "Manage storefront content"}
        widthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="rounded-xl border border-[#141414]/12 bg-white px-4 py-2 text-xs font-medium text-[#141414]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="cms-editor-form"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-5 py-2 text-xs font-medium text-white hover:bg-[#2a2a2a] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {editing ? "Save Changes" : "Create Entry"}
            </button>
          </>
        }
      >
        <form id="cms-editor-form" onSubmit={handleSave} className="space-y-4">
          <FormField
            label={activeTab === "announcements" ? "Announcement Message" : "Title / Headline"}
            htmlFor="cms-title"
            error={fieldErrors.title}
            required
          >
            <input
              id="cms-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={cn(inputClass, fieldErrors.title && inputErrorClass)}
            />
          </FormField>

          {activeTab !== "announcements" && activeTab !== "social-links" && (
            <FormField label="Subtitle" htmlFor="cms-sub" error={fieldErrors.subtitle}>
              <input
                id="cms-sub"
                type="text"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                className={inputClass}
              />
            </FormField>
          )}

          {(activeTab === "hero-banners" ||
            activeTab === "promo-banners" ||
            activeTab === "trust-cards") && (
            <FormField label="Description" htmlFor="cms-desc" error={fieldErrors.description}>
              <textarea
                id="cms-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={inputClass}
              />
            </FormField>
          )}

          {activeTab !== "trust-cards" &&
            activeTab !== "announcements" &&
            activeTab !== "social-links" && (
            <FormField
              label={
                activeTab === "hero-banners"
                  ? "Eyebrow / Badge"
                  : activeTab === "style-stories"
                  ? "Hashtag / Badge (e.g. #BridalGlow)"
                  : "Promo Chip / Badge"
              }
              htmlFor="cms-badge"
              error={fieldErrors.badge}
            >
              <input
                id="cms-badge"
                type="text"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                className={inputClass}
              />
            </FormField>
          )}

          {activeTab === "hero-banners" && (
            <FormField label="Highlight Word (metadata.highlightWord)">
              <input
                type="text"
                value={metaHighlightWord}
                onChange={(e) => setMetaHighlightWord(e.target.value)}
                placeholder="Eternity"
                className={inputClass}
              />
            </FormField>
          )}

          {activeTab !== "trust-cards" &&
            activeTab !== "announcements" &&
            activeTab !== "social-links" && (
            <FormField
              label={activeTab === "style-stories" ? "Poster Image" : "Desktop Image"}
              htmlFor="cms-img"
              error={fieldErrors.imageUrl}
            >
              <MediaUploadField
                value={imageUrl}
                onChange={setImageUrl}
                accept="image"
                error={fieldErrors.imageUrl}
                previewAlt={title || "CMS image"}
              />
            </FormField>
          )}

          {(activeTab === "hero-banners" || activeTab === "promo-banners") && (
            <FormField label="Mobile Image (Optional)">
              <MediaUploadField
                value={metaMobileImage}
                onChange={setMetaMobileImage}
                accept="image"
                previewAlt={`${title || "CMS"} mobile`}
              />
            </FormField>
          )}

          {activeTab === "style-stories" && (
            <FormField label="Story Video (MP4)" htmlFor="cms-video" error={fieldErrors.videoUrl}>
              <MediaUploadField
                value={videoUrl}
                onChange={setVideoUrl}
                accept="video"
                error={fieldErrors.videoUrl}
                placeholder="https://.../reel.mp4"
              />
            </FormField>
          )}

          {activeTab === "social-links" && (
            <FormField
              label="Social Icon Key"
              htmlFor="cms-social-icon"
              error={fieldErrors.icon}
              hint="Choose a preset or enter a custom icon identifier."
              required
            >
              <div className="space-y-2">
                <select
                  value={SOCIAL_ICON_PRESETS.some((p) => p.value === icon) ? icon : "custom"}
                  onChange={(e) => {
                    if (e.target.value !== "custom") setIcon(e.target.value);
                  }}
                  className={inputClass}
                >
                  {SOCIAL_ICON_PRESETS.map((preset) => (
                    <option key={preset.value} value={preset.value}>
                      {preset.label} ({preset.value})
                    </option>
                  ))}
                  <option value="custom">Custom icon key...</option>
                </select>
                <input
                  id="cms-social-icon"
                  type="text"
                  value={icon}
                  onChange={(e) => setIcon(e.target.value)}
                  placeholder="instagram"
                  className={inputClass}
                />
              </div>
            </FormField>
          )}

          {activeTab === "trust-cards" && (
            <FormField
              label="Card Icon"
              htmlFor="cms-icon"
              error={fieldErrors.icon}
              hint="Click an icon to select it — no need to memorize Lucide names."
            >
              <LucideIconPicker value={icon} onChange={setIcon} />
            </FormField>
          )}

          {activeTab !== "trust-cards" && (
            <div className={cn("grid gap-3", activeTab !== "announcements" && activeTab !== "social-links" && "sm:grid-cols-2")}>
              <FormField
                label={activeTab === "social-links" ? "Profile URL" : "Target Link URL"}
                htmlFor="cms-link"
                error={fieldErrors.linkUrl}
                required={activeTab === "social-links"}
              >
                <input
                  id="cms-link"
                  type={activeTab === "social-links" ? "url" : "text"}
                  required={activeTab === "social-links"}
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder={
                    activeTab === "social-links"
                      ? "https://instagram.com/aureliajewellery"
                      : "/collections/bridal"
                  }
                  className={inputClass}
                />
              </FormField>
              {activeTab !== "announcements" && activeTab !== "social-links" && (
                <FormField label="CTA Button Label" htmlFor="cms-cta" error={fieldErrors.ctaText}>
                  <input
                    id="cms-cta"
                    type="text"
                    value={ctaText}
                    onChange={(e) => setCtaText(e.target.value)}
                    placeholder="Explore Bridal"
                    className={inputClass}
                  />
                </FormField>
              )}
            </div>
          )}

          {activeTab === "hero-banners" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField label="Secondary CTA Label">
                <input
                  type="text"
                  value={metaSecondaryCtaLabel}
                  onChange={(e) => setMetaSecondaryCtaLabel(e.target.value)}
                  className={inputClass}
                />
              </FormField>
              <FormField label="Secondary CTA Link">
                <input
                  type="text"
                  value={metaSecondaryCtaLink}
                  onChange={(e) => setMetaSecondaryCtaLink(e.target.value)}
                  className={inputClass}
                />
              </FormField>
            </div>
          )}

          {activeTab === "announcements" && (
            <FormField label="Display Mode">
              <select
                value={metaMode}
                onChange={(e) => setMetaMode(e.target.value === "static" ? "static" : "scrolling")}
                className={inputClass}
              >
                <option value="scrolling">Scrolling Marquee</option>
                <option value="static">Static Banner</option>
              </select>
            </FormField>
          )}

          <div className="grid gap-4 border-t border-[#141414]/8 pt-4 sm:grid-cols-2">
            <FormField label="Display Order" htmlFor="cms-order">
              <input
                id="cms-order"
                type="number"
                min="0"
                value={displayOrder}
                onChange={(e) => setDisplayOrder(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <div className="flex items-end pb-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-[#141414]">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#B89758]"
                />
                Active on storefront
              </label>
            </div>
          </div>
        </form>
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        loading={deleting}
        title="Delete CMS item?"
        description={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" from ${activeTab}?`
            : ""
        }
        confirmLabel="Delete"
      />
    </div>
  );
}
