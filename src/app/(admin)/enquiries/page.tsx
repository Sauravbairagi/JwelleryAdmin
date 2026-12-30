"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { enquiryService } from "@/lib/api/services";
import type { Enquiry, EnquiryStatus } from "@/lib/api/types";
import { formatDateTime, formatLabel, getErrorMessage } from "@/lib/format";
import { safeId } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StatusSelect } from "@/components/ui/StatusSelect";
import { Drawer } from "@/components/ui/Drawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormField, inputClass } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/ToastProvider";

const ENQUIRY_STATUS_OPTIONS: EnquiryStatus[] = ["open", "in_progress", "resolved", "closed"];

export default function EnquiriesPage() {
  const toast = useToast();

  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const limit = 15;

  const [selected, setSelected] = useState<Enquiry | null>(null);
  const [nextStatus, setNextStatus] = useState<EnquiryStatus>("open");
  const [adminResponse, setAdminResponse] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Enquiry | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const loadEnquiries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await enquiryService.listAdmin(statusFilter || undefined);
      setEnquiries(list);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to fetch enquiries."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadEnquiries();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadEnquiries]);

  const openManage = (item: Enquiry) => {
    setSelected(item);
    setNextStatus(item.status);
    setAdminResponse(item.adminResponse ?? "");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await enquiryService.update(safeId(selected), {
        status: nextStatus,
        adminResponse: adminResponse.trim() || undefined,
      });
      toast.success("Enquiry updated");
      setSelected(null);
      window.dispatchEvent(new Event("aurelia:care-updated"));
      void loadEnquiries();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleInlineStatusChange = async (item: Enquiry, status: EnquiryStatus) => {
    if (status === item.status) return;
    const id = safeId(item);
    setUpdatingStatusId(id);
    try {
      await enquiryService.update(id, { status });
      toast.success("Status updated", `Enquiry marked as ${formatLabel(status)}.`);
      window.dispatchEvent(new Event("aurelia:care-updated"));
      void loadEnquiries();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await enquiryService.remove(safeId(deleteTarget));
      toast.success("Enquiry deleted");
      setDeleteTarget(null);
      window.dispatchEvent(new Event("aurelia:care-updated"));
      void loadEnquiries();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(enquiries.length / limit));
  const paginated = enquiries.slice((page - 1) * limit, page * limit);

  const columns: DataTableColumn<Enquiry>[] = [
    {
      key: "sender",
      header: "Sender",
      render: (e) => (
        <div>
          <p className="font-medium text-[#141414]">{e.name || "Visitor"}</p>
          <p className="text-xs text-[#6B655D]">{e.email || e.phone || "—"}</p>
        </div>
      ),
    },
    {
      key: "subject",
      header: "Subject / Message",
      render: (e) => (
        <div className="max-w-xs">
          <p className="truncate font-medium text-[#141414]">{e.subject || "General Enquiry"}</p>
          <p className="truncate text-xs text-[#6B655D]">{e.message}</p>
        </div>
      ),
    },
    {
      key: "received",
      header: "Received",
      render: (e) => <span className="text-xs text-[#6B655D]">{formatDateTime(e.createdAt)}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (e) => (
        <StatusSelect
          value={e.status}
          options={ENQUIRY_STATUS_OPTIONS}
          disabled={updatingStatusId === safeId(e)}
          label={`Change status for enquiry ${e.subject || e.name || ""}`}
          onChange={(status) => void handleInlineStatusChange(e, status)}
        />
      ),
    },
    {
      key: "action",
      header: "Action",
      headerClassName: "text-right",
      className: "text-right",
      render: (e) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openManage(e)}
            className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#141414] transition hover:border-[#B89758] hover:text-[#9A7B3E]"
            title="Edit & respond to enquiry"
            aria-label="Respond to enquiry"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(e)}
            className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#6B655D] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
            title="Delete enquiry"
            aria-label="Delete enquiry"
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
        eyebrow="Client Inbox"
        title="Contact Enquiries"
        subtitle="Review bespoke requests, storefront contact messages, and record responses."
      />

      <div className="aurelia-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:w-auto"
        >
          <option value="">All Statuses</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        data={paginated}
        rowKey={(e) => safeId(e)}
        loading={loading}
        error={error}
        onRetry={() => void loadEnquiries()}
        emptyTitle="Inbox is clear"
        emptyDescription="New contact enquiries submitted on the storefront will appear here."
        pagination={{ page, totalPages, total: enquiries.length, limit, onPageChange: setPage }}
      />

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Respond to Enquiry"
        subtitle={selected ? `${selected.name || "Visitor"} · ${selected.email || ""}` : ""}
        widthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="rounded-xl border border-[#141414]/12 bg-white px-4 py-2 text-xs font-medium text-[#141414]"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="enquiry-form"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-5 py-2 text-xs font-medium text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Response
            </button>
          </>
        }
      >
        {selected && (
          <form id="enquiry-form" onSubmit={handleSave} className="space-y-4">
            <div className="rounded-xl border border-[#141414]/8 bg-[#FAF8F5] p-4 text-xs leading-relaxed text-[#141414]">
              <p className="font-semibold">{selected.subject || "Enquiry Message"}</p>
              <p className="mt-1.5 whitespace-pre-wrap text-[#6B655D]">{selected.message}</p>
            </div>

            <FormField label="Status" htmlFor="enq-status">
              {selected.status === "closed" ? (
                <div className="py-1">
                  <StatusBadge status="closed" />
                </div>
              ) : (
                <select
                  id="enq-status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as EnquiryStatus)}
                  className={inputClass}
                >
                  <option value="open">Open</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              )}
            </FormField>

            <FormField label="Admin Response" htmlFor="enq-resp">
              <textarea
                id="enq-resp"
                rows={5}
                value={adminResponse}
                onChange={(e) => setAdminResponse(e.target.value)}
                placeholder="Write a clear concierge response for the client..."
                className={inputClass}
              />
            </FormField>
          </form>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        loading={deleting}
        title="Delete enquiry?"
        description="Permanently remove this contact enquiry?"
        confirmLabel="Delete"
      />
    </div>
  );
}
