"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CalendarRange,
  Download,
  IndianRupee,
  ReceiptText,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dashboardService } from "@/lib/api/services";
import type { DailySalePoint, SalesReportData, TopSellingProduct } from "@/lib/api/types";
import { formatDate, formatINR, formatNumber, getErrorMessage, toDateInputValue } from "@/lib/format";
import { downloadCsv, safeId } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatsCard } from "@/components/ui/StatsCard";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ImagePreview } from "@/components/ui/ImagePreview";
import { ApiErrorState } from "@/components/ui/ApiErrorState";
import { useToast } from "@/components/ui/ToastProvider";

function getDefaultRange() {
  const end = new Date();
  const start = new Date();
  start.setDate(end.getDate() - 29);
  return {
    from: toDateInputValue(start),
    to: toDateInputValue(end),
  };
}

export default function SalesReportsPage() {
  const toast = useToast();
  const defaults = getDefaultRange();

  const [from, setFrom] = useState(defaults.from);
  const [to, setTo] = useState(defaults.to);
  const [validationError, setValidationError] = useState<string | null>(null);

  const [report, setReport] = useState<SalesReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async (fromDate: string, toDate: string) => {
    if (!fromDate || !toDate) {
      setValidationError("Both start and end dates are required.");
      return;
    }
    if (fromDate > toDate) {
      setValidationError("Start date (from) must be earlier than or equal to end date (to).");
      return;
    }

    setValidationError(null);
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardService.getSalesReport(fromDate, toDate);
      const raw = (res.data ?? {}) as unknown as Record<string, unknown>;
      const summary =
        raw.summary && typeof raw.summary === "object" && !Array.isArray(raw.summary)
          ? (raw.summary as Record<string, unknown>)
          : raw.totals && typeof raw.totals === "object" && !Array.isArray(raw.totals)
          ? (raw.totals as Record<string, unknown>)
          : raw;
      setReport({
        revenue: Number(summary.revenue ?? summary.totalRevenue ?? raw.revenue ?? 0),
        paidOrders: Number(summary.paidOrders ?? summary.totalOrders ?? raw.paidOrders ?? 0),
        averageOrderValue: Number(
          summary.averageOrderValue ?? summary.avgOrderValue ?? raw.averageOrderValue ?? 0
        ),
        dailySales: Array.isArray(raw.dailySales) ? (raw.dailySales as DailySalePoint[]) : [],
        topSellingProducts: Array.isArray(raw.topSellingProducts)
          ? (raw.topSellingProducts as TopSellingProduct[])
          : [],
      });
    } catch (err) {
      setReport(null);
      setError(getErrorMessage(err, "Unable to fetch sales report."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReport(defaults.from, defaults.to);
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleApplyRange = (e: React.FormEvent) => {
    e.preventDefault();
    void loadReport(from, to);
  };

  const handleExportCsv = () => {
    if (!report) return;
    const headers = ["Section", "Date / SKU", "Name", "Orders / Qty Sold", "Revenue (INR)"];
    const rows: Array<Array<string | number>> = [];

    rows.push(["SUMMARY", `${from} to ${to}`, "Report Totals", report.paidOrders ?? 0, report.revenue ?? 0]);
    rows.push(["SUMMARY", "", "Average Order Value", "", report.averageOrderValue ?? 0]);

    for (const day of report.dailySales ?? []) {
      rows.push(["DAILY_SALE", day.date, formatDate(day.date), day.orders ?? 0, day.revenue ?? 0]);
    }
    for (const product of report.topSellingProducts ?? []) {
      rows.push([
        "TOP_PRODUCT",
        product.sku ?? product.productId ?? "",
        product.name,
        product.quantitySold ?? 0,
        product.revenue ?? 0,
      ]);
    }

    downloadCsv(`aurelia-sales-report-${from}-to-${to}.csv`, headers, rows);
    toast.success("CSV exported", `Saved report for ${from} to ${to}.`);
  };

  const dailyColumns: DataTableColumn<DailySalePoint>[] = [
    {
      key: "date",
      header: "Date",
      render: (row) => <span className="font-medium text-[#141414]">{formatDate(row.date)}</span>,
    },
    {
      key: "orders",
      header: "Paid Orders",
      render: (row) => formatNumber(row.orders),
    },
    {
      key: "revenue",
      header: "Revenue",
      headerClassName: "text-right",
      className: "text-right font-medium text-[#141414]",
      render: (row) => formatINR(row.revenue),
    },
  ];

  const topProductColumns: DataTableColumn<TopSellingProduct>[] = [
    {
      key: "product",
      header: "Product",
      render: (row) => (
        <div className="flex items-center gap-3">
          <ImagePreview src={row.image} alt={row.name} className="h-9 w-9" />
          <div className="min-w-0">
            <p className="truncate font-medium text-[#141414]">{row.name}</p>
            <p className="text-xs text-[#6B655D]">{row.sku || row.category || "Fine Jewellery"}</p>
          </div>
        </div>
      ),
    },
    {
      key: "qty",
      header: "Qty Sold",
      render: (row) => formatNumber(row.quantitySold),
    },
    {
      key: "revenue",
      header: "Revenue",
      headerClassName: "text-right",
      className: "text-right font-medium text-[#141414]",
      render: (row) => formatINR(row.revenue),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analytics & Insights"
        title="Sales Reports"
        subtitle="Track daily revenue velocity, paid order volume, and top-performing jewellery creations."
        actions={
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!report || loading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#2a2a2a] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        }
      />

      {/* Date Range Picker */}
      <form
        onSubmit={handleApplyRange}
        className="aurelia-card flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-end sm:p-5"
      >
        <div className="flex items-center gap-2 text-[#B89758] sm:mb-2">
          <CalendarRange className="h-4 w-4" />
          <span className="text-xs font-semibold uppercase tracking-[0.12em]">Date Range</span>
        </div>

        <div className="grid flex-1 gap-3 sm:grid-cols-2 md:max-w-lg">
          <label className="flex flex-col gap-1 text-xs font-medium text-[#6B655D]">
            From
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-xl border border-[#141414]/12 bg-white px-3 py-2 text-sm text-[#141414] focus:border-[#B89758] focus:outline-none focus:ring-2 focus:ring-[#B89758]/20"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-[#6B655D]">
            To
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-xl border border-[#141414]/12 bg-white px-3 py-2 text-sm text-[#141414] focus:border-[#B89758] focus:outline-none focus:ring-2 focus:ring-[#B89758]/20"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="rounded-xl border border-[#D9C49A] bg-[#F4EFE4] px-5 py-2.5 text-xs font-semibold text-[#84662E] transition hover:bg-[#141414] hover:border-[#141414] hover:text-white"
        >
          Apply Range
        </button>
      </form>

      {validationError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
          {validationError}
        </div>
      )}

      {error && !loading ? (
        <ApiErrorState message={error} onRetry={() => void loadReport(from, to)} />
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid gap-4 md:grid-cols-3">
            {loading ? (
              Array.from({ length: 3 }).map((_, idx) => (
                <div key={idx} className="aurelia-card rounded-2xl p-5">
                  <div className="skeleton h-3 w-24 rounded" />
                  <div className="skeleton mt-5 h-8 w-36 rounded" />
                </div>
              ))
            ) : (
              <>
                <StatsCard
                  label="Gross Revenue"
                  value={formatINR(report?.revenue ?? 0)}
                  icon={IndianRupee}
                  accent="charcoal"
                  helper={`${formatDate(from)} – ${formatDate(to)}`}
                />
                <StatsCard
                  label="Paid Orders"
                  value={formatNumber(report?.paidOrders ?? 0)}
                  icon={ReceiptText}
                  accent="emerald"
                  helper="Completed transactions"
                />
                <StatsCard
                  label="Average Order Value"
                  value={formatINR(report?.averageOrderValue ?? 0)}
                  icon={TrendingUp}
                  accent="gold"
                  helper="Mean basket size (INR)"
                />
              </>
            )}
          </div>

          {/* Daily Sales Area Chart */}
          <section className="aurelia-card min-w-0 rounded-2xl p-4 sm:p-6">
            <h2 className="font-editorial text-xl font-semibold text-[#141414] sm:text-2xl">
              Daily Revenue Curve
            </h2>
            <p className="mt-0.5 text-xs text-[#6B655D]">
              Paid sales trajectory across the selected date window
            </p>

            {loading ? (
              <div className="skeleton mt-6 h-56 w-full rounded-xl sm:h-72" />
            ) : !report?.dailySales || report.dailySales.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-[#141414]/12 py-16 text-center text-xs text-[#6B655D]">
                No daily sales recorded in this date range.
              </div>
            ) : (
              <div className="mt-5 h-56 w-full sm:mt-6 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={report.dailySales} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="aureliaGoldFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#B89758" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#B89758" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(20,20,20,0.06)" vertical={false} />
                    <XAxis
                      dataKey="date"
                      tickFormatter={(val: string) => formatDate(val).replace(/\s\d{4}$/, "")}
                      tick={{ fontSize: 11, fill: "#6B655D" }}
                      axisLine={{ stroke: "rgba(20,20,20,0.1)" }}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(val: number) => `₹${Math.round(val / 1000)}k`}
                      tick={{ fontSize: 11, fill: "#6B655D" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      formatter={(value) => [formatINR(Number(value ?? 0)), "Revenue"]}
                      labelFormatter={(label) => formatDate(String(label))}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid rgba(20,20,20,0.1)",
                        fontSize: "12px",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#B89758"
                      strokeWidth={2.5}
                      fill="url(#aureliaGoldFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>

          {/* Breakdown tables */}
          <div className="grid gap-6 xl:grid-cols-2">
            <section className="min-w-0 space-y-3">
              <h2 className="font-editorial text-xl font-semibold text-[#141414] sm:text-2xl">
                Daily Breakdown
              </h2>
              <DataTable
                columns={dailyColumns}
                data={report?.dailySales ?? []}
                rowKey={(row) => row.date}
                loading={loading}
                emptyTitle="No daily entries"
                emptyDescription="Try selecting a wider date window."
              />
            </section>

            <section className="min-w-0 space-y-3">
              <h2 className="font-editorial text-xl font-semibold text-[#141414] sm:text-2xl">
                Top-Selling Products
              </h2>
              <DataTable
                columns={topProductColumns}
                data={report?.topSellingProducts ?? []}
                rowKey={(row, idx) => safeId({ _id: row.productId ?? row._id }) || `${row.name}-${idx}`}
                loading={loading}
                emptyTitle="No top products yet"
                emptyDescription="Completed orders in this range will populate top performers."
              />
            </section>
          </div>
        </>
      )}
    </div>
  );
}
