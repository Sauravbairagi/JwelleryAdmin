"use client";

import { useState } from "react";
import { Calculator, Loader2, Plus, Sparkles, Trash2 } from "lucide-react";
import { Drawer } from "@/components/ui/Drawer";
import { FormField, inputClass, inputErrorClass } from "@/components/ui/FormField";
import { MediaUploadField } from "@/components/ui/MediaUploadField";
import { cn, safeId, slugify } from "@/lib/utils";
import { getDefaultPurityForMetal, getPurityOptionsForMetal } from "@/lib/metals";
import { formatINR } from "@/lib/format";
import {
  estimateLocalBreakup,
  normalizePricingBreakup,
  type NormalizedBreakup,
} from "@/lib/pricing";
import { pricingService } from "@/lib/api/services";
import type {
  Category,
  MakingChargeType,
  MetalRate,
  MetalType,
  Product,
  ProductImage,
  ProductPayload,
  ProductStatus,
  ProductStone,
  ProductVariant,
} from "@/lib/api/types";

const METALS: Array<{ value: MetalType; label: string }> = [
  { value: "gold", label: "Gold" },
  { value: "silver", label: "Silver" },
  { value: "platinum", label: "Platinum" },
  { value: "rose_gold", label: "Rose Gold" },
  { value: "white_gold", label: "White Gold" },
  { value: "mixed", label: "Mixed" },
];

const MAKING_TYPES: Array<{ value: MakingChargeType; label: string }> = [
  { value: "per_gram", label: "Per Gram (₹/g)" },
  { value: "percentage", label: "Percentage (%)" },
  { value: "flat", label: "Flat Fee (₹)" },
];

const STATUS_OPTIONS: Array<{ value: ProductStatus; label: string }> = [
  { value: "draft", label: "Draft" },
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
  { value: "archived", label: "Archived" },
];

const OCCASION_OPTIONS = ["Wedding", "Festive", "Engagement", "Daily Wear", "Office", "Party"];

const NAVBAR_SECTIONS = [
  { key: "home", label: "Home", slugs: [] as string[], keywords: [] as string[] },
  { key: "rings", label: "Rings", slugs: ["rings", "ring"], keywords: ["ring", "rings", "solitaire", "band"] },
  { key: "necklaces", label: "Necklaces", slugs: ["necklaces", "necklace"], keywords: ["necklace", "necklaces", "choker", "haar", "chain", "pendant", "mala"] },
  { key: "earrings", label: "Earrings", slugs: ["earrings", "earring"], keywords: ["earring", "earrings", "jhumka", "jhumkas", "stud", "studs", "chandbali"] },
  { key: "bangles", label: "Bangles & Bracelets", slugs: ["bangles-bracelets", "bangles", "bracelets"], keywords: ["bangle", "bangles", "bracelet", "bracelets", "kada", "kangan"] },
  { key: "mangalsutras", label: "Mangalsutras", slugs: ["mangalsutras", "mangalsutra"], keywords: ["mangalsutra", "mangalsutras"] },
  { key: "bridal", label: "Bridal", slugs: ["bridal"], keywords: ["bridal", "wedding", "shaadi"] },
] as const;

function matchesWholeWord(text: string, keywords: readonly string[]): boolean {
  const normalized = text.toLowerCase().replace(/[-_/]+/g, " ");
  return keywords.some((kw) => new RegExp(`\\b${kw}\\b`, "i").test(normalized));
}

interface ProductFormDrawerProps {
  open: boolean;
  onClose: () => void;
  product: Product | null;
  categories: Category[];
  rates?: MetalRate[];
  saving: boolean;
  fieldErrors: Record<string, string>;
  onSubmit: (payload: ProductPayload, existingId?: string) => Promise<void>;
}

export function ProductFormDrawer({
  open,
  onClose,
  product,
  categories,
  rates = [],
  saving,
  fieldErrors,
  onSubmit,
}: ProductFormDrawerProps) {
  const [sku, setSku] = useState(() => product?.sku ?? "");
  const [name, setName] = useState(() => product?.name ?? "");
  const [slug, setSlug] = useState(() => product?.slug ?? "");
  const [description, setDescription] = useState(() => product?.description ?? "");
  const [category, setCategory] = useState(() =>
    product
      ? typeof product.category === "object"
        ? product.category?._id ?? ""
        : product.category ?? ""
      : categories[0]
        ? safeId(categories[0])
        : ""
  );
  const [metal, setMetal] = useState<MetalType>(() => product?.metal ?? "gold");
  const [purity, setPurity] = useState(() => product?.purity ?? "22K");
  const [purityCustom, setPurityCustom] = useState(() => {
    const m = product?.metal ?? "gold";
    const p = product?.purity ?? "22K";
    return !getPurityOptionsForMetal(m).includes(p);
  });
  const [grossWeight, setGrossWeight] = useState(() => String(product?.weights?.grossWeightGrams ?? 0));
  const [netWeight, setNetWeight] = useState(() => String(product?.weights?.netWeightGrams ?? 0));
  const [stoneWeight, setStoneWeight] = useState(() => String(product?.weights?.stoneWeightGrams ?? 0));
  const [makingType, setMakingType] = useState<MakingChargeType>(() => product?.makingCharges?.type ?? "per_gram");
  const [makingValue, setMakingValue] = useState(() => String(product?.makingCharges?.value ?? 0));
  const [basePrice, setBasePrice] = useState(() =>
    product?.basePrice !== undefined && product.basePrice > 0 ? String(product.basePrice) : ""
  );
  const [stock, setStock] = useState(() => String(product?.stock ?? 1));
  const [status, setStatus] = useState<ProductStatus>(() => product?.status ?? "draft");
  const [isFeatured, setIsFeatured] = useState(() => Boolean(product?.isFeatured));

  const [stones, setStones] = useState<ProductStone[]>(() =>
    product?.stones ? product.stones.map((s) => ({ ...s })) : []
  );
  const [images, setImages] = useState<ProductImage[]>(() =>
    product?.images
      ? product.images.map((i) => ({ ...i }))
      : [{ url: "", alt: "", isPrimary: true }]
  );
  const [variants, setVariants] = useState<ProductVariant[]>(() =>
    product?.variants ? product.variants.map((v) => ({ ...v })) : []
  );

  // Optional future backend fields
  const [isBestSeller, setIsBestSeller] = useState(() => Boolean(product?.isBestSeller));
  const [isBridal, setIsBridal] = useState(() => Boolean(product?.isBridal));
  const [isNew, setIsNew] = useState(() => Boolean(product?.isNew));
  const [occasion, setOccasion] = useState<string[]>(() =>
    Array.isArray(product?.occasion) ? [...product.occasion] : []
  );
  const [isBisHallmarked, setIsBisHallmarked] = useState(() =>
    Boolean(product?.hallmark?.isBisHallmarked ?? product?.isBisHallmarked));
  const [huid, setHuid] = useState(() => product?.hallmark?.huid ?? "");
  const [bisLicenseNumber, setBisLicenseNumber] = useState(
    () => product?.hallmark?.bisLicenseNumber ?? product?.bisHallmark ?? ""
  );
  const [assayCenter, setAssayCenter] = useState(
    () => product?.hallmark?.assayCenter ?? ""
  );
  // product?.bisHallmark ?? "");

  const [serverBreakup, setServerBreakup] = useState<NormalizedBreakup | null>(null);
  const [breakupLoading, setBreakupLoading] = useState(false);
  const [navNotice, setNavNotice] = useState<string | null>(null);

  const liveEstimate = estimateLocalBreakup({
    metal,
    purity,
    netWeightGrams: Number(netWeight) || 0,
    makingType,
    makingValue: Number(makingValue) || 0,
    rates,
  });

  // Compute preview using admin-entered basePrice when provided
  const parsedBasePrice = Number(basePrice);
  const hasBasePrice = basePrice.trim() !== "" && Number.isFinite(parsedBasePrice) && parsedBasePrice > 0;
  const adminMakingAmount = (() => {
    const val = Number(makingValue) || 0;
    if (makingType === "flat") return val;
    if (makingType === "per_gram") return val * (Number(netWeight) || 0);
    if (makingType === "percentage") {
      const basis = hasBasePrice ? parsedBasePrice : (liveEstimate?.metalValue ?? 0);
      return (basis * val) / 100;
    }
    return 0;
  })();

  const handleFetchServerBreakup = async () => {
    if (!product) return;
    setBreakupLoading(true);
    try {
      const res = await pricingService.getBreakup({
        productId: safeId(product),
        quantity: 1,
      });
      setServerBreakup(normalizePricingBreakup(res.data));
    } catch {
      setServerBreakup(null);
    } finally {
      setBreakupLoading(false);
    }
  };

  const toggleOccasion = (occ: string) => {
    setOccasion((prev) =>
      prev.includes(occ) ? prev.filter((item) => item !== occ) : [...prev, occ]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedImages = images
      .filter((img) => img.url.trim().length > 0)
      .map((img, idx) => ({
        url: img.url.trim(),
        alt: img.alt?.trim() || name.trim(),
        isPrimary: idx === 0 ? true : Boolean(img.isPrimary),
        displayOrder: idx,
      }));

    const payload: ProductPayload = {
      sku: sku.trim(),
      name: name.trim(),
      slug: slug.trim() || slugify(name),
      description: description.trim() || undefined,
      category,
      metal,
      purity: purity.trim(),
      weights: {
        grossWeightGrams: Number(grossWeight) || 0,
        netWeightGrams: Number(netWeight) || 0,
        stoneWeightGrams: Number(stoneWeight) || 0,
      },
      makingCharges: {
        type: makingType,
        value: Number(makingValue) || 0,
      },
      basePrice: hasBasePrice ? parsedBasePrice : undefined,
      stones: stones.filter((s) => (s.name || s.type || "").trim().length > 0),
      images: cleanedImages,
      variants: variants.map((v) => ({
        ...v,
        stock: Number(v.stock) || 0,
        weightGrams: v.weightGrams !== undefined ? Number(v.weightGrams) : undefined,
        priceAdjustment:
          v.priceAdjustment !== undefined ? Number(v.priceAdjustment) : undefined,
      })),
      stock: Number(stock) || 0,
      status,
      isFeatured,
      // Optional future backend fields
      isBestSeller,
      isBridal,
      isNew,
      occasion,
      hallmark: {
        isBisHallmarked,
        huid: huid.trim() || undefined,
        bisLicenseNumber: bisLicenseNumber.trim(),
        assayCenter: assayCenter.trim(),
      },
    };

    await onSubmit(payload, product ? safeId(product) : undefined);
  };

  return (
    <Drawer
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={product ? "Edit Jewellery Piece" : "Add New Jewellery Piece"}
      subtitle={
        product
          ? `Updating SKU ${product.sku}`
          : "All pricing totals remain server-authoritative using live metal rates."
      }
      widthClass="max-w-2xl"
      footer={
        <>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-[#141414]/12 bg-white px-4 py-2 text-xs font-medium text-[#141414] hover:bg-[#FAF8F5]"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="product-form"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-5 py-2 text-xs font-medium text-white transition hover:bg-[#2a2a2a] disabled:opacity-60"
          >
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {product ? "Save Changes" : "Create Product"}
          </button>
        </>
      }
    >
      <form id="product-form" onSubmit={handleSubmit} className="space-y-6">
        {/* Core Identity */}
        <section className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B89758]">
            Core Identity
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="SKU" htmlFor="p-sku" error={fieldErrors.sku} required>
              <input
                id="p-sku"
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="AUR-NK-22K-001"
                className={cn(inputClass, fieldErrors.sku && inputErrorClass)}
              />
            </FormField>

            <FormField label="Category" htmlFor="p-cat" error={fieldErrors.category} required>
              <select
                id="p-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className={cn(inputClass, fieldErrors.category && inputErrorClass)}
              >
                <option value="">Select category...</option>
                {categories.map((cat) => (
                  <option key={safeId(cat)} value={safeId(cat)}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <FormField label="Product Name" htmlFor="p-name" error={fieldErrors.name} required>
            <input
              id="p-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Maharani Polki Bridal Choker"
              className={cn(inputClass, fieldErrors.name && inputErrorClass)}
            />
          </FormField>

          <FormField
            label="URL Slug"
            htmlFor="p-slug"
            error={fieldErrors.slug}
            hint="Used in storefront product URLs."
            required
          >
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                id="p-slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="maharani-polki-bridal-choker"
                className={cn(inputClass, fieldErrors.slug && inputErrorClass)}
              />
              <button
                type="button"
                onClick={() => setSlug(slugify(name))}
                className="shrink-0 rounded-xl border border-[#D9C49A] bg-[#F4EFE4] px-3 py-2 text-xs font-medium text-[#84662E] transition hover:bg-[#141414] hover:border-[#141414] hover:text-white"
              >
                Auto-slug
              </button>
            </div>
          </FormField>

          <FormField label="Description" htmlFor="p-desc" error={fieldErrors.description}>
            <textarea
              id="p-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Editorial craftsmanship notes, motif inspiration, and care guide..."
              className={cn(inputClass, "resize-y")}
            />
          </FormField>
        </section>

        {/* Metal, Purity & Weights */}
        <section className="space-y-4 border-t border-[#141414]/8 pt-5">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B89758]">
            Metal, Purity & Weights
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Metal" htmlFor="p-metal" error={fieldErrors.metal} required>
              <select
                id="p-metal"
                value={metal}
                onChange={(e) => {
                  const nextMetal = e.target.value as MetalType;
                  setMetal(nextMetal);
                  setPurity(getDefaultPurityForMetal(nextMetal));
                  setPurityCustom(false);
                }}
                className={inputClass}
              >
                {METALS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Purity" htmlFor="p-purity" error={fieldErrors.purity} required>
              <div className="space-y-2">
                <select
                  id="p-purity"
                  value={purityCustom || !getPurityOptionsForMetal(metal).includes(purity) ? "__custom__" : purity}
                  onChange={(e) => {
                    if (e.target.value === "__custom__") {
                      setPurityCustom(true);
                    } else {
                      setPurityCustom(false);
                      setPurity(e.target.value);
                    }
                  }}
                  className={cn(inputClass, fieldErrors.purity && inputErrorClass)}
                >
                  {getPurityOptionsForMetal(metal).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                  <option value="__custom__">Custom (manual input)...</option>
                </select>
                {(purityCustom || !getPurityOptionsForMetal(metal).includes(purity)) && (
                  <input
                    type="text"
                    value={purity}
                    onChange={(e) => setPurity(e.target.value)}
                    placeholder={`e.g., ${getDefaultPurityForMetal(metal)}`}
                    className={cn(inputClass, fieldErrors.purity && inputErrorClass)}
                  />
                )}
              </div>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField
              label="Gross Weight (g)"
              htmlFor="p-gross"
              error={fieldErrors["weights.grossWeightGrams"]}
              required
            >
              <input
                id="p-gross"
                type="number"
                step="0.01"
                min="0"
                value={grossWeight}
                onChange={(e) => setGrossWeight(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField
              label="Net Weight (g)"
              htmlFor="p-net"
              error={fieldErrors["weights.netWeightGrams"]}
              required
            >
              <input
                id="p-net"
                type="number"
                step="0.01"
                min="0"
                value={netWeight}
                onChange={(e) => setNetWeight(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField
              label="Stone Weight (g)"
              htmlFor="p-stone-wt"
              error={fieldErrors["weights.stoneWeightGrams"]}
            >
              <input
                id="p-stone-wt"
                type="number"
                step="0.01"
                min="0"
                value={stoneWeight}
                onChange={(e) => setStoneWeight(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Making Charge Type" htmlFor="p-mk-type">
              <select
                id="p-mk-type"
                value={makingType}
                onChange={(e) => setMakingType(e.target.value as MakingChargeType)}
                className={inputClass}
              >
                {MAKING_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField
              label="Making Charge Value"
              htmlFor="p-mk-val"
              error={fieldErrors["makingCharges.value"]}
            >
              <input
                id="p-mk-val"
                type="number"
                step="0.01"
                min="0"
                value={makingValue}
                onChange={(e) => setMakingValue(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <FormField
            label="Base Price (₹)"
            htmlFor="p-base-price"
            error={fieldErrors.basePrice}
            hint="Shown on the product page. Making Charges are added at checkout."
          >
            <input
              id="p-base-price"
              type="number"
              step="1"
              min="0"
              value={basePrice}
              onChange={(e) => {
                setBasePrice(e.target.value);
                setServerBreakup(null);
              }}
              placeholder="e.g., 42000"
              className={cn(inputClass, fieldErrors.basePrice && inputErrorClass)}
            />
          </FormField>

          {/* Checkout Flow Preview Card */}
          <div className="rounded-2xl border border-[#D9C49A]/70 bg-[#FAF8F5] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#84662E]">
                <Calculator className="h-3.5 w-3.5" />
                {hasBasePrice ? "Customer Price Flow Preview" : "Live Price Preview"}
              </div>
              {product && !hasBasePrice && (
                <button
                  type="button"
                  disabled={breakupLoading}
                  onClick={() => void handleFetchServerBreakup()}
                  className="rounded-lg border border-[#D9C49A] bg-white px-2.5 py-1 text-[11px] font-medium text-[#84662E] transition hover:bg-[#141414] hover:border-[#141414] hover:text-white disabled:opacity-50"
                >
                  {breakupLoading ? "Calculating..." : "Fetch Server Breakup"}
                </button>
              )}
            </div>

            {hasBasePrice ? (
              <div className="mt-3 space-y-1.5 text-xs">
                <div className="flex justify-between text-[#141414]">
                  <span>Product Page (Base Price)</span>
                  <span className="font-semibold">{formatINR(parsedBasePrice, true)}</span>
                </div>
                <div className="flex justify-between text-[#6B655D]">
                  <span>+ Making Charges (Added at Checkout)</span>
                  <span className="font-medium text-[#141414]">
                    {formatINR(adminMakingAmount, true)}
                  </span>
                </div>
                <div className="flex justify-between text-[#6B655D]">
                  <span>+ Est. GST (3%)</span>
                  <span className="font-medium text-[#141414]">
                    {formatINR((parsedBasePrice + adminMakingAmount) * 0.03, true)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-[#141414]/10 pt-2">
                  <span className="font-semibold text-[#141414]">Checkout Total (Est.)</span>
                  <span className="font-editorial text-2xl font-semibold text-[#141414]">
                    {formatINR((parsedBasePrice + adminMakingAmount) * 1.03)}
                  </span>
                </div>
              </div>
            ) : (() => {
              const display = serverBreakup ?? liveEstimate;
              if (!display) {
                return (
                  <p className="mt-2 text-xs text-[#6B655D]">
                    Enter a <strong>Base Price (₹)</strong> above, or add an active rate for{" "}
                    <strong className="text-[#141414]">
                      {metal.replace("_", " ")} {purity}
                    </strong>{" "}
                    on <strong>Metal Rates</strong> to preview pricing.
                  </p>
                );
              }
              const displayMetalRate = display.metalRatePerGram ?? liveEstimate?.metalRatePerGram;
              const displayMetalValue = display.metalValue ?? liveEstimate?.metalValue;
              const displayMaking = display.makingCharges ?? liveEstimate?.makingCharges;
              const displayGst = display.gstAmount ?? liveEstimate?.gstAmount;
              return (
                <div className="mt-3 space-y-1.5 text-xs">
                  {displayMetalValue !== undefined && (
                    <div className="flex justify-between text-[#6B655D]">
                      <span>
                        Metal
                        {displayMetalRate !== undefined
                          ? ` (${formatINR(displayMetalRate, true)}/g × ${netWeight || 0} g)`
                          : ""}
                      </span>
                      <span className="font-medium text-[#141414]">
                        {formatINR(displayMetalValue, true)}
                      </span>
                    </div>
                  )}
                  {displayMaking !== undefined && (
                    <div className="flex justify-between text-[#6B655D]">
                      <span>Making Charges</span>
                      <span className="font-medium text-[#141414]">
                        {formatINR(displayMaking, true)}
                      </span>
                    </div>
                  )}
                  {(display.stoneValue ?? 0) > 0 && (
                    <div className="flex justify-between text-[#6B655D]">
                      <span>Stone Value</span>
                      <span className="font-medium text-[#141414]">
                        {formatINR(display.stoneValue, true)}
                      </span>
                    </div>
                  )}
                  {displayGst !== undefined && (
                    <div className="flex justify-between text-[#6B655D]">
                      <span>GST ({display.gstAmount !== undefined ? "server" : "est. 3%"})</span>
                      <span className="font-medium text-[#141414]">
                        {formatINR(displayGst, true)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between border-t border-[#141414]/10 pt-2">
                    <span className="font-semibold text-[#141414]">
                      {display.source === "server" ? "Server Total" : "Estimated Total"}
                    </span>
                    <span className="font-editorial text-2xl font-semibold text-[#141414]">
                      {formatINR(display.grandTotal)}
                    </span>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>

        {/* Stock & Status */}
        <section className="space-y-4 border-t border-[#141414]/8 pt-5">
          <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B89758]">
            Availability & Status
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Stock Quantity" htmlFor="p-stock" error={fieldErrors.stock} required>
              <input
                id="p-stock"
                type="number"
                min="0"
                step="1"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className={inputClass}
              />
            </FormField>
            <FormField label="Publication Status" htmlFor="p-status">
              <select
                id="p-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProductStatus)}
                className={inputClass}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-[#141414]">
            <input
              type="checkbox"
              checked={isFeatured}
              onChange={(e) => setIsFeatured(e.target.checked)}
              className="h-4 w-4 rounded border-[#141414]/25 accent-[#B89758]"
            />
            Feature this piece on storefront collections
          </label>
        </section>

        {/* Images */}
        <section className="space-y-3 border-t border-[#141414]/8 pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B89758]">
              Gallery Images
            </h3>
            <button
              type="button"
              onClick={() => setImages((prev) => [...prev, { url: "", alt: "", isPrimary: false }])}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D9C49A] px-2.5 py-1 text-xs font-medium text-[#84662E] hover:bg-[#F4EFE4]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Image
            </button>
          </div>

          <div className="space-y-2.5">
            {images.map((img, idx) => (
              <div key={idx} className="space-y-2.5 rounded-xl border border-[#141414]/8 bg-[#FAF8F5]/60 p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B655D]">
                    Image {idx + 1} {idx === 0 ? "· Primary" : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-rose-600 hover:bg-rose-50"
                    aria-label="Remove image"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>

                <MediaUploadField
                  value={img.url}
                  onChange={(nextUrl) =>
                    setImages((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, url: nextUrl } : item))
                    )
                  }
                  accept="image"
                  previewAlt={img.alt || name || "Product image"}
                  placeholder="https://cdn.aurelia.in/..."
                />

                <input
                  type="text"
                  value={img.alt ?? ""}
                  onChange={(e) =>
                    setImages((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, alt: e.target.value } : item))
                    )
                  }
                  placeholder="Alt text description (optional)"
                  className={inputClass}
                />
              </div>
            ))}
          </div>
        </section>

        {/* Stones */}
        <section className="space-y-3 border-t border-[#141414]/8 pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B89758]">
              Stones & Diamonds
            </h3>
            <button
              type="button"
              onClick={() =>
                setStones((prev) => [...prev, { type: "Diamond", carat: 0, clarity: "VVS1", color: "EF" }])
              }
              className="inline-flex items-center gap-1 rounded-lg border border-[#D9C49A] px-2.5 py-1 text-xs font-medium text-[#84662E] hover:bg-[#F4EFE4]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Stone
            </button>
          </div>

          {stones.length === 0 ? (
            <p className="text-xs text-[#6B655D]">No stones configured for this piece.</p>
          ) : (
            <div className="space-y-2.5">
              {stones.map((stone, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2 rounded-xl border border-[#141414]/8 bg-[#FAF8F5]/60 p-3 sm:grid-cols-12">
                  <input
                    type="text"
                    placeholder="Stone type (Polki, Diamond)"
                    value={stone.type ?? stone.name ?? ""}
                    onChange={(e) =>
                      setStones((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, type: e.target.value } : item))
                      )
                    }
                    className={cn(inputClass, "col-span-2 sm:col-span-4")}
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Carat"
                    value={stone.carat ?? ""}
                    onChange={(e) =>
                      setStones((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, carat: Number(e.target.value) } : item
                        )
                      )
                    }
                    className={cn(inputClass, "sm:col-span-2")}
                  />
                  <input
                    type="text"
                    placeholder="Clarity"
                    value={stone.clarity ?? ""}
                    onChange={(e) =>
                      setStones((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, clarity: e.target.value } : item
                        )
                      )
                    }
                    className={cn(inputClass, "sm:col-span-2")}
                  />
                  <input
                    type="text"
                    placeholder="Color"
                    value={stone.color ?? ""}
                    onChange={(e) =>
                      setStones((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, color: e.target.value } : item))
                      )
                    }
                    className={cn(inputClass, "col-span-2 sm:col-span-3")}
                  />
                  <button
                    type="button"
                    onClick={() => setStones((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-2 flex items-center justify-center rounded-lg border border-rose-200/70 p-1.5 text-xs text-rose-600 hover:bg-rose-50 sm:col-span-1 sm:border-transparent sm:text-[#6B655D] sm:hover:text-rose-600"
                    aria-label="Remove stone"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="ml-1.5 sm:hidden">Remove stone</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Variants */}
        <section className="space-y-3 border-t border-[#141414]/8 pt-5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B89758]">
              Size / Metal Variants
            </h3>
            <button
              type="button"
              onClick={() =>
                setVariants((prev) => [...prev, { sku: "", size: "", stock: 1, priceAdjustment: 0 }])
              }
              className="inline-flex items-center gap-1 rounded-lg border border-[#D9C49A] px-2.5 py-1 text-xs font-medium text-[#84662E] hover:bg-[#F4EFE4]"
            >
              <Plus className="h-3.5 w-3.5" /> Add Variant
            </button>
          </div>

          {variants.length === 0 ? (
            <p className="text-xs text-[#6B655D]">Optional — add ring sizes, chain lengths, or finishes.</p>
          ) : (
            <div className="space-y-2.5">
              {variants.map((variant, idx) => (
                <div key={idx} className="grid grid-cols-2 gap-2 rounded-xl border border-[#141414]/8 bg-[#FAF8F5]/60 p-3 sm:grid-cols-12">
                  <input
                    type="text"
                    placeholder="Variant SKU"
                    value={variant.sku ?? ""}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, sku: e.target.value } : item))
                      )
                    }
                    className={cn(inputClass, "col-span-2 sm:col-span-4")}
                  />
                  <input
                    type="text"
                    placeholder="Size (e.g. 14 / 18 in)"
                    value={variant.size ?? ""}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) => (i === idx ? { ...item, size: e.target.value } : item))
                      )
                    }
                    className={cn(inputClass, "col-span-2 sm:col-span-3")}
                  />
                  <input
                    type="number"
                    placeholder="Stock"
                    value={variant.stock}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, stock: Number(e.target.value) } : item
                        )
                      )
                    }
                    className={cn(inputClass, "sm:col-span-2")}
                  />
                  <input
                    type="number"
                    placeholder="Adj (₹)"
                    value={variant.priceAdjustment ?? 0}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, priceAdjustment: Number(e.target.value) } : item
                        )
                      )
                    }
                    className={cn(inputClass, "sm:col-span-2")}
                  />
                  <button
                    type="button"
                    onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-2 flex items-center justify-center rounded-lg border border-rose-200/70 p-1.5 text-xs text-rose-600 hover:bg-rose-50 sm:col-span-1 sm:border-transparent sm:text-[#6B655D] sm:hover:text-rose-600"
                    aria-label="Remove variant"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span className="ml-1.5 sm:hidden">Remove variant</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Navbar & Merchandising Metadata */}
        <section className="space-y-4 rounded-2xl border border-[#D9C49A]/80 bg-[#FAF8F5] p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#84662E]">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              Navbar Placement & Merchandising Tags
            </div>
            <span className="rounded-full border border-[#D9C49A] bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#84662E]">
              Auto + Click to Toggle
            </span>
          </div>

          {(() => {
            const selectedCat = categories.find((c) => safeId(c) === category);
            const catText = `${selectedCat?.name ?? ""} ${selectedCat?.slug ?? ""}`;

            const findMatchingCategory = (section: (typeof NAVBAR_SECTIONS)[number]) => {
              // 1. Prefer exact slug match
              const exactSlug = categories.find((c) => {
                const slugVal = (c.slug ?? "").toLowerCase().trim();
                return section.slugs.some((s) => s === slugVal);
              });
              if (exactSlug) return exactSlug;
              // 2. Fallback to strict whole-word match (so "ring" never matches "earrings")
              return categories.find((c) =>
                matchesWholeWord(`${c.name} ${c.slug}`, section.keywords)
              );
            };

            const isNavActive = (section: (typeof NAVBAR_SECTIONS)[number]): boolean => {
              if (section.key === "home") return isFeatured;
              if (section.key === "bridal") return isBridal;
              if (!selectedCat) return false;
              const slugVal = (selectedCat.slug ?? "").toLowerCase().trim();
              if (section.slugs.some((s) => s === slugVal)) {
                return true;
              }
              return matchesWholeWord(catText, section.keywords);
            };

            const handleNavClick = (section: (typeof NAVBAR_SECTIONS)[number]) => {
              setNavNotice(null);
              if (section.key === "home") {
                setIsFeatured((prev) => !prev);
                return;
              }
              if (section.key === "bridal") {
                setIsBridal((prev) => !prev);
                return;
              }
              const matched = findMatchingCategory(section);
              if (matched) {
                setCategory(safeId(matched));
              } else {
                setNavNotice(
                  `No "${section.label}" category found yet. Create it on the Categories page to link it here.`
                );
              }
            };

            return (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#141414]/80">
                  Customer Navbar Sections (exact sync with Category, Featured &amp; Bridal)
                </p>
                <div className="flex flex-wrap gap-2">
                  {NAVBAR_SECTIONS.map((section) => {
                    const active = isNavActive(section);
                    const hasCatMatch =
                      section.key === "home" ||
                      section.key === "bridal" ||
                      Boolean(findMatchingCategory(section));
                    return (
                      <button
                        key={section.key}
                        type="button"
                        onClick={() => handleNavClick(section)}
                        title={
                          section.key === "home"
                            ? "Toggle Featured on Home"
                            : section.key === "bridal"
                              ? "Toggle Bridal Collection"
                              : hasCatMatch
                                ? `Assign ${section.label} category`
                                : `Create "${section.label}" category first`
                        }
                        className={cn(
                          "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition",
                          active
                            ? "border-[#141414] bg-[#141414] text-[#D9C49A]"
                            : hasCatMatch
                              ? "border-[#141414]/12 bg-white text-[#6B655D] hover:border-[#B89758] hover:text-[#141414]"
                              : "border-dashed border-[#141414]/15 bg-white/60 text-[#6B655D]/70 hover:border-amber-400"
                        )}
                      >
                        {active ? "✓ " : ""}
                        {section.label}
                      </button>
                    );
                  })}
                </div>
                {navNotice ? (
                  <p className="text-[11px] font-medium text-amber-700">{navNotice}</p>
                ) : (
                  <p className="text-[11px] text-[#6B655D]">
                    <strong>Home</strong> toggles Featured · <strong>Bridal</strong> toggles Bridal Collection · Category tabs switch the product category directly.
                  </p>
                )}
              </div>
            );
          })()}

          <div className="flex flex-wrap gap-5 text-xs text-[#141414]">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={isBestSeller}
                onChange={(e) => setIsBestSeller(e.target.checked)}
                className="h-4 w-4 accent-[#B89758]"
              />
              Best Seller
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={isBridal}
                onChange={(e) => setIsBridal(e.target.checked)}
                className="h-4 w-4 accent-[#B89758]"
              />
              Bridal Collection
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={isNew}
                onChange={(e) => setIsNew(e.target.checked)}
                className="h-4 w-4 accent-[#B89758]"
              />
              New Arrival
            </label>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-[#141414]/80">Occasions</p>
            <div className="flex flex-wrap gap-2">
              {OCCASION_OPTIONS.map((occ) => {
                const selected = occasion.includes(occ);
                return (
                  <button
                    key={occ}
                    type="button"
                    onClick={() => toggleOccasion(occ)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-xs font-medium transition",
                      selected
                        ? "border-[#141414] bg-[#141414] text-[#D9C49A]"
                        : "border-[#141414]/12 bg-white text-[#6B655D] hover:border-[#B89758]"
                    )}
                  >
                    {occ}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-[#141414]/10 bg-[#FAF8F5]/60 p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#B89758]">
                BIS Hallmark Details
              </p>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#141414]">
                <input
                  type="checkbox"
                  checked={isBisHallmarked}
                  onChange={(e) => setIsBisHallmarked(e.target.checked)}
                  className="h-4 w-4 accent-[#B89758]"
                />
                BIS Hallmarked
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="HUID Code"
                htmlFor="p-huid"
                error={fieldErrors["hallmark.huid"]}
                hint="Optional 6-digit alphanumeric hallmark identifier."
              >
                <input
                  id="p-huid"
                  type="text"
                  value={huid}
                  onChange={(e) => setHuid(e.target.value)}
                  placeholder="e.g., 3M7B1C"
                  className={cn(inputClass, fieldErrors["hallmark.huid"] && inputErrorClass)}
                />
              </FormField>

              <FormField
                label="BIS License Number"
                htmlFor="p-bis-license"
                error={fieldErrors["hallmark.bisLicenseNumber"]}
              >
                <input
                  id="p-bis-license"
                  type="text"
                  value={bisLicenseNumber}
                  onChange={(e) => setBisLicenseNumber(e.target.value)}
                  placeholder="e.g., CM/L-1234567"
                  className={cn(
                    inputClass,
                    fieldErrors["hallmark.bisLicenseNumber"] && inputErrorClass
                  )}
                />
              </FormField>
            </div>

            <FormField
              label="Assay Center"
              htmlFor="p-assay-center"
              error={fieldErrors["hallmark.assayCenter"]}
            >
              <input
                id="p-assay-center"
                type="text"
                value={assayCenter}
                onChange={(e) => setAssayCenter(e.target.value)}
                placeholder="e.g., Jaipur Assaying & Hallmarking Centre"
                className={cn(
                  inputClass,
                  fieldErrors["hallmark.assayCenter"] && inputErrorClass
                )}
              />
            </FormField>
          </div>
        </section>
      </form>
    </Drawer>
  );
}
