"use client";

import { useCallback, useEffect, useState } from "react";
import { History, Loader2, Plus, RefreshCw } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { rateService } from "@/lib/api/services";
import { ApiClientError } from "@/lib/api/client";
import type { MetalRate, MetalRateHistoryPoint, MetalRatePayload } from "@/lib/api/types";
import { formatDate, formatDateTime, formatINR, formatLabel, getErrorMessage, toDateInputValue } from "@/lib/format";
import { cn, safeId } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Drawer } from "@/components/ui/Drawer";
import { Modal } from "@/components/ui/Modal";
import { ToggleSwitch } from "@/components/ui/ToggleSwitch";
import { FormField, inputClass, inputErrorClass } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/ToastProvider";
import {
  ALL_PURITIES,
  RATE_SOURCE_OPTIONS,
  getDefaultPurityForMetal,
  getPurityOptionsForMetal,
  getRatePlaceholderForMetal,
} from "@/lib/metals";

// Commented out localStorage cache — all metal rates now come strictly from the backend API.
// Note: GET /rates returns active rates (isActive: true). Add GET /rates/admin on backend to list inactive rates.
/*
const INACTIVE_RATES_KEY = "aurelia_inactive_rates_v1";
...
*/

export default function MetalRatesPage() {
  const toast = useToast();

  const [rates, setRates] = useState<MetalRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const limit = 15;

  const [metalFilter, setMetalFilter] = useState("");
  const [purityFilter, setPurityFilter] = useState("");

  // Upsert modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [metal, setMetal] = useState("gold");
  const [purity, setPurity] = useState("22K");
  const [purityCustom, setPurityCustom] = useState(false);
  const [ratePerGram, setRatePerGram] = useState("");
  const [source, setSource] = useState("IBJA");
  const [sourceCustom, setSourceCustom] = useState(false);
  const [effectiveDate, setEffectiveDate] = useState(toDateInputValue(new Date()));
  const [isActive, setIsActive] = useState(true);
  const [note, setNote] = useState("");

  const syncExistingRateFields = (targetMetal: string, targetPurity: string) => {
    const match = rates.find(
      (r) =>
        String(r.metal).toLowerCase() === targetMetal.toLowerCase() &&
        r.purity.toLowerCase() === targetPurity.toLowerCase()
    );
    if (match) {
      setRatePerGram(String(match.ratePerGram));
      const matchedSource = match.source ?? "IBJA";
      setSource(matchedSource);
      setSourceCustom(!RATE_SOURCE_OPTIONS.includes(matchedSource));
      setIsActive(Boolean(match.isActive));
      setNote(match.note ?? "");
    } else {
      setRatePerGram("");
      setIsActive(true);
      setNote("");
    }
  };

  const handleMetalChange = (nextMetal: string) => {
    const nextPurity = getDefaultPurityForMetal(nextMetal);
    setMetal(nextMetal);
    setPurity(nextPurity);
    setPurityCustom(false);
    setFieldErrors({});
    syncExistingRateFields(nextMetal, nextPurity);
  };

  const handlePurityPresetChange = (selected: string) => {
    if (selected === "__custom__") {
      setPurityCustom(true);
      return;
    }
    setPurityCustom(false);
    setPurity(selected);
    syncExistingRateFields(metal, selected);
  };

  // History drawer state
  const [historyTarget, setHistoryTarget] = useState<{ metal: string; purity: string } | null>(null);
  const [history, setHistory] = useState<MetalRateHistoryPoint[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);

  const loadRates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await rateService.list({
        metal: metalFilter || undefined,
        purity: purityFilter.trim() || undefined,
      });
      setRates(list);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to fetch live metal rates."));
    } finally {
      setLoading(false);
    }
  }, [metalFilter, purityFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadRates();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadRates]);

  const openUpsertModal = (existing?: MetalRate) => {
    setFieldErrors({});
    if (existing) {
      const m = String(existing.metal);
      const p = existing.purity;
      const src = existing.source ?? "IBJA";
      setMetal(m);
      setPurity(p);
      setPurityCustom(!getPurityOptionsForMetal(m).includes(p));
      setRatePerGram(String(existing.ratePerGram));
      setSource(src);
      setSourceCustom(!RATE_SOURCE_OPTIONS.includes(src));
      setEffectiveDate(
        existing.effectiveDate ? existing.effectiveDate.slice(0, 10) : toDateInputValue(new Date())
      );
      setIsActive(Boolean(existing.isActive));
      setNote(existing.note ?? "");
    } else {
      setMetal("gold");
      setPurity("22K");
      setPurityCustom(false);
      setRatePerGram("");
      setSource("IBJA");
      setSourceCustom(false);
      setEffectiveDate(toDateInputValue(new Date()));
      setIsActive(true);
      setNote("");
    }
    setModalOpen(true);
  };

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFieldErrors({});

    const payload: MetalRatePayload = {
      metal,
      purity: purity.trim(),
      ratePerGram: Number(ratePerGram),
      source: source.trim() || undefined,
      effectiveDate: effectiveDate || undefined,
      isActive,
      note: note.trim() || undefined,
    };

    try {
      await rateService.upsert(payload);
      toast.success(
        "Rate updated",
        `${formatLabel(metal)} ${purity} set to ${formatINR(payload.ratePerGram, true)}/g.`
      );
      setModalOpen(false);
      void loadRates();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFieldErrors(err.getFieldErrorMap());
        toast.error("Update failed", err.message);
      } else {
        toast.error("Update failed", getErrorMessage(err));
      }
    } finally {
      setSaving(false);
    }
  };

  const openHistory = async (targetMetal: string, targetPurity: string) => {
    setHistoryTarget({ metal: targetMetal, purity: targetPurity });
    setHistory([]);
    setHistoryLoading(true);
    try {
      const list = await rateService.history(targetMetal, targetPurity);
      setHistory(list);
    } catch (err) {
      toast.error("Could not load rate history", getErrorMessage(err));
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleToggleRate = async (row: MetalRate) => {
    const key = safeId(row) || `${row.metal}-${row.purity}`;
    const nextActive = !row.isActive;
    setTogglingKey(key);
    try {
      await rateService.upsert({
        metal: String(row.metal),
        purity: row.purity,
        ratePerGram: Number(row.ratePerGram),
        source: row.source,
        effectiveDate: row.effectiveDate ? row.effectiveDate.slice(0, 10) : undefined,
        isActive: nextActive,
        note: row.note,
      });

      toast.success(
        nextActive ? "Rate activated" : "Rate deactivated",
        `${formatLabel(row.metal)} ${row.purity} is now ${nextActive ? "active" : "inactive"}.`
      );
      void loadRates();
    } catch (err) {
      toast.error("Status update failed", getErrorMessage(err));
    } finally {
      setTogglingKey(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(rates.length / limit));
  const paginated = rates.slice((page - 1) * limit, page * limit);

  const columns: DataTableColumn<MetalRate>[] = [
    {
      key: "metal",
      header: "Metal & Purity",
      render: (row) => (
        <div>
          <p className="font-medium text-[#141414]">{formatLabel(row.metal)}</p>
          <p className="text-xs text-[#6B655D]">{row.purity}</p>
        </div>
      ),
    },
    {
      key: "rate",
      header: "Rate / Gram",
      render: (row) => (
        <span className="font-editorial text-xl font-semibold text-[#141414]">
          {formatINR(row.ratePerGram, true)}
        </span>
      ),
    },
    {
      key: "source",
      header: "Source",
      render: (row) => <span className="text-xs text-[#6B655D]">{row.source || "Manual"}</span>,
    },
    {
      key: "effective",
      header: "Effective Date",
      render: (row) => (
        <span className="text-xs text-[#6B655D]">
          {formatDate(row.effectiveDate ?? row.updatedAt)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => <StatusBadge status={row.isActive ? "active" : "inactive"} />,
    },
    {
      key: "actions",
      header: "Actions",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) => {
        const key = safeId(row) || `${row.metal}-${row.purity}`;
        return (
          <div className="inline-flex items-center gap-2.5">
            <ToggleSwitch
              checked={Boolean(row.isActive)}
              disabled={togglingKey === key}
              label={
                row.isActive
                  ? `Deactivate ${formatLabel(row.metal)} ${row.purity}`
                  : `Activate ${formatLabel(row.metal)} ${row.purity}`
              }
              title={row.isActive ? "Click to deactivate rate" : "Click to activate rate"}
              onChange={() => void handleToggleRate(row)}
            />
            <button
              type="button"
              onClick={() => void openHistory(String(row.metal), row.purity)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#141414]/12 bg-white px-2.5 py-1.5 text-xs font-medium text-[#141414] transition hover:border-[#B89758]"
            >
              <History className="h-3.5 w-3.5 text-[#B89758]" />
              History
            </button>
            <button
              type="button"
              onClick={() => openUpsertModal(row)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#D9C49A] bg-[#F4EFE4] px-2.5 py-1.5 text-xs font-medium text-[#84662E] transition hover:bg-[#141414] hover:border-[#141414] hover:text-white"
            >
              Update
            </button>
          </div>
        );
      },
    },
  ];

  const chartData = [...history]
    .reverse()
    .map((point) => ({
      date: formatDate(point.effectiveDate ?? point.createdAt),
      rate: Number(point.ratePerGram ?? 0),
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Bullion Pricing"
        title="Live Metal Rates"
        subtitle="Authoritative per-gram bullion rates powering dynamic jewellery pricing across Aurelia."
        actions={
          <>
            <button
              type="button"
              onClick={() => void loadRates()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs font-medium text-[#141414] hover:border-[#B89758]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => openUpsertModal()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-4 py-2 text-xs font-medium text-white hover:bg-[#2a2a2a]"
            >
              <Plus className="h-4 w-4" />
              Update / Create Rate
            </button>
          </>
        }
      />

      {/* Filter bar */}
      <div className="aurelia-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <select
          value={metalFilter}
          onChange={(e) => {
            setMetalFilter(e.target.value);
            setPurityFilter("");
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:w-auto"
        >
          <option value="">All Metals</option>
          <option value="gold">Gold</option>
          <option value="silver">Silver</option>
          <option value="platinum">Platinum</option>
          <option value="rose_gold">Rose Gold</option>
          <option value="white_gold">White Gold</option>
        </select>

        <select
          value={purityFilter}
          onChange={(e) => {
            setPurityFilter(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:w-auto"
        >
          <option value="">All Purities</option>
          {(metalFilter ? getPurityOptionsForMetal(metalFilter) : ALL_PURITIES).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <DataTable
        columns={columns}
        data={paginated}
        rowKey={(row, idx) => safeId(row) || `${row.metal}-${row.purity}-${idx}`}
        loading={loading}
        error={error}
        onRetry={() => void loadRates()}
        emptyTitle="No metal rates found"
        emptyDescription="Add your first active gold, silver, or platinum rate to enable live pricing."
        pagination={{
          page,
          totalPages,
          total: rates.length,
          limit,
          onPageChange: setPage,
        }}
      />

      {/* Upsert Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Update Live Metal Rate"
        subtitle="Creates or updates the active bullion rate per gram (INR)."
        size="md"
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
              form="rate-form"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-5 py-2 text-xs font-medium text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Rate
            </button>
          </>
        }
      >
        <form id="rate-form" onSubmit={handleSaveRate} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Metal" htmlFor="r-metal" error={fieldErrors.metal} required>
              <select
                id="r-metal"
                value={metal}
                onChange={(e) => handleMetalChange(e.target.value)}
                className={inputClass}
              >
                <option value="gold">Gold</option>
                <option value="silver">Silver</option>
                <option value="platinum">Platinum</option>
                <option value="rose_gold">Rose Gold</option>
                <option value="white_gold">White Gold</option>
              </select>
            </FormField>
            <FormField
              label="Purity"
              htmlFor="r-purity"
              error={fieldErrors.purity}
              hint={`Options for ${formatLabel(metal)} — or choose Custom to type manually.`}
              required
            >
              <div className="space-y-2">
                <select
                  id="r-purity"
                  value={purityCustom || !getPurityOptionsForMetal(metal).includes(purity) ? "__custom__" : purity}
                  onChange={(e) => handlePurityPresetChange(e.target.value)}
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
                    placeholder={`Enter custom purity (e.g., ${getDefaultPurityForMetal(metal)})`}
                    className={cn(inputClass, fieldErrors.purity && inputErrorClass)}
                  />
                )}
              </div>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Rate per Gram (₹)" htmlFor="r-val" error={fieldErrors.ratePerGram} required>
              <input
                id="r-val"
                type="number"
                step="0.01"
                min="0"
                value={ratePerGram}
                onChange={(e) => setRatePerGram(e.target.value)}
                placeholder={getRatePlaceholderForMetal(metal)}
                className={cn(inputClass, fieldErrors.ratePerGram && inputErrorClass)}
              />
            </FormField>
            <FormField label="Effective Date" htmlFor="r-date" error={fieldErrors.effectiveDate}>
              <input
                id="r-date"
                type="date"
                value={effectiveDate}
                onChange={(e) => setEffectiveDate(e.target.value)}
                className={inputClass}
              />
            </FormField>
          </div>

          <FormField label="Source" htmlFor="r-source" error={fieldErrors.source}>
            <div className="space-y-2">
              <select
                id="r-source"
                value={sourceCustom || !RATE_SOURCE_OPTIONS.includes(source) ? "__custom__" : source}
                onChange={(e) => {
                  if (e.target.value === "__custom__") {
                    setSourceCustom(true);
                  } else {
                    setSourceCustom(false);
                    setSource(e.target.value);
                  }
                }}
                className={inputClass}
              >
                {RATE_SOURCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
                <option value="__custom__">Custom (manual input)...</option>
              </select>
              {(sourceCustom || !RATE_SOURCE_OPTIONS.includes(source)) && (
                <input
                  type="text"
                  value={source}
                  onChange={(e) => setSource(e.target.value)}
                  placeholder="Enter custom source name..."
                  className={inputClass}
                />
              )}
            </div>
          </FormField>

          <FormField label="Audit Note" htmlFor="r-note" error={fieldErrors.note}>
            <textarea
              id="r-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Morning bullion market opening rate..."
              className={inputClass}
            />
          </FormField>

          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-[#141414]">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 accent-[#B89758]"
            />
            Active rate for live pricing calculation
          </label>
        </form>
      </Modal>

      {/* History Drawer */}
      <Drawer
        open={Boolean(historyTarget)}
        onClose={() => setHistoryTarget(null)}
        title={
          historyTarget
            ? `${formatLabel(historyTarget.metal)} ${historyTarget.purity} History`
            : "Rate History"
        }
        subtitle="Chronological per-gram bullion trend and update audit trail."
        widthClass="max-w-2xl"
      >
        {historyLoading ? (
          <div className="space-y-4">
            <div className="skeleton h-56 w-full rounded-xl" />
            <div className="skeleton h-32 w-full rounded-xl" />
          </div>
        ) : history.length === 0 ? (
          <p className="py-12 text-center text-xs text-[#6B655D]">
            No historical entries found for this metal purity.
          </p>
        ) : (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#141414]/8 bg-[#FAF8F5]/60 p-3 sm:p-4">
              <div className="h-48 w-full sm:h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(20,20,20,0.06)" vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: "#6B655D" }} tickLine={false} />
                    <YAxis
                      domain={["auto", "auto"]}
                      tickFormatter={(v: number) => `₹${v}`}
                      tick={{ fontSize: 10, fill: "#6B655D" }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip
                      formatter={(val) => [formatINR(Number(val ?? 0), true), "Rate/g"]}
                      contentStyle={{ borderRadius: "12px", fontSize: "12px" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="rate"
                      stroke="#B89758"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: "#141414" }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="divide-y divide-[#141414]/8 rounded-2xl border border-[#141414]/8 bg-white">
              {history.map((point, idx) => (
                <div key={point._id ?? idx} className="flex flex-col gap-1 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                  <div>
                    <p className="font-editorial text-xl font-semibold text-[#141414]">
                      {formatINR(point.ratePerGram, true)}
                      <span className="ml-1 font-sans text-xs font-normal text-[#6B655D]">/ gram</span>
                    </p>
                    <p className="text-xs text-[#6B655D]">
                      {point.source || "Manual"}
                      {point.note ? ` · ${point.note}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#6B655D]">
                    {formatDateTime(point.effectiveDate ?? point.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
