"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { supportService } from "@/lib/api/services";
import type { SupportPriority, SupportStatus, SupportTicket } from "@/lib/api/types";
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

const SUPPORT_STATUS_OPTIONS: SupportStatus[] = ["open", "in_progress", "resolved", "closed"];
const SUPPORT_PRIORITY_OPTIONS: SupportPriority[] = ["low", "medium", "high"];

export default function SupportPage() {
  const toast = useToast();

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const limit = 15;

  const [selected, setSelected] = useState<SupportTicket | null>(null);
  const [nextStatus, setNextStatus] = useState<SupportStatus>("open");
  const [nextPriority, setNextPriority] = useState<SupportPriority>("medium");
  const [adminNote, setAdminNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SupportTicket | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [inlineBusyId, setInlineBusyId] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await supportService.listAdmin({
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
      });
      setTickets(list);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to fetch support tickets."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, priorityFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadTickets();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadTickets]);

  const openManage = (ticket: SupportTicket) => {
    setSelected(ticket);
    setNextStatus(ticket.status);
    setNextPriority(ticket.priority);
    setAdminNote(ticket.adminNote ?? "");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await supportService.update(safeId(selected), {
        status: nextStatus,
        priority: nextPriority,
        adminNote: adminNote.trim() || undefined,
      });
      toast.success("Ticket updated");
      setSelected(null);
      window.dispatchEvent(new Event("aurelia:care-updated"));
      void loadTickets();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleInlineUpdate = async (
    ticket: SupportTicket,
    patch: { status?: SupportStatus; priority?: SupportPriority }
  ) => {
    const id = safeId(ticket);
    setInlineBusyId(id);
    try {
      await supportService.update(id, patch);
      const summary = patch.status
        ? `Status marked as ${formatLabel(patch.status)}.`
        : patch.priority
        ? `Priority set to ${formatLabel(patch.priority)}.`
        : "Ticket updated.";
      toast.success("Ticket updated", summary);
      window.dispatchEvent(new Event("aurelia:care-updated"));
      void loadTickets();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setInlineBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await supportService.remove(safeId(deleteTarget));
      toast.success("Ticket deleted");
      setDeleteTarget(null);
      window.dispatchEvent(new Event("aurelia:care-updated"));
      void loadTickets();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(tickets.length / limit));
  const paginated = tickets.slice((page - 1) * limit, page * limit);

  const columns: DataTableColumn<SupportTicket>[] = [
    {
      key: "ticket",
      header: "Ticket",
      render: (t) => (
        <div>
          <p className="font-semibold text-[#141414]">
            {t.ticketNumber || `#${safeId(t).slice(-6).toUpperCase()}`}
          </p>
          <p className="text-[11px] text-[#6B655D]">{formatDateTime(t.createdAt)}</p>
        </div>
      ),
    },
    {
      key: "customer",
      header: "Client",
      render: (t) => (
        <div>
          <p className="font-medium text-[#141414]">{t.name || t.user?.name || "Client"}</p>
          <p className="text-xs text-[#6B655D]">{t.email || t.user?.email || "—"}</p>
        </div>
      ),
    },
    {
      key: "subject",
      header: "Issue",
      render: (t) => (
        <div className="max-w-xs">
          <p className="truncate font-medium text-[#141414]">{t.subject || "Support Request"}</p>
          <p className="truncate text-xs text-[#6B655D]">{t.message || t.description}</p>
        </div>
      ),
    },
    {
      key: "priority",
      header: "Priority",
      render: (t) => (
        <StatusSelect
          value={t.priority}
          options={SUPPORT_PRIORITY_OPTIONS}
          disabled={inlineBusyId === safeId(t)}
          label="Change ticket priority"
          onChange={(priority) => void handleInlineUpdate(t, { priority })}
        />
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (t) => (
        <StatusSelect
          value={t.status}
          options={SUPPORT_STATUS_OPTIONS}
          disabled={inlineBusyId === safeId(t)}
          label="Change ticket status"
          onChange={(status) => void handleInlineUpdate(t, { status })}
        />
      ),
    },
    {
      key: "action",
      header: "Action",
      headerClassName: "text-right",
      className: "text-right",
      render: (t) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openManage(t)}
            className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#141414] transition hover:border-[#B89758] hover:text-[#9A7B3E]"
            title="Edit ticket & notes"
            aria-label="Edit ticket"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(t)}
            className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#6B655D] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
            title="Delete ticket"
            aria-label="Delete ticket"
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
        eyebrow="Post-Purchase Care"
        title="Support Tickets"
        subtitle="Prioritize resizing requests, shipment assistance, and hallmark certificate inquiries."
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

        <select
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:w-auto"
        >
          <option value="">All Priorities</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        data={paginated}
        rowKey={(t) => safeId(t)}
        loading={loading}
        error={error}
        onRetry={() => void loadTickets()}
        emptyTitle="No support tickets"
        emptyDescription="Everything is running smoothly — no client tickets match these filters."
        pagination={{ page, totalPages, total: tickets.length, limit, onPageChange: setPage }}
      />

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Update Support Ticket"
        subtitle={
          selected ? `${selected.ticketNumber || safeId(selected).slice(-6)} · ${selected.email || ""}` : ""
        }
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
              form="support-form"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-5 py-2 text-xs font-medium text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Ticket
            </button>
          </>
        }
      >
        {selected && (
          <form id="support-form" onSubmit={handleSave} className="space-y-4">
            <div className="rounded-xl border border-[#141414]/8 bg-[#FAF8F5] p-4 text-xs leading-relaxed">
              <p className="font-semibold text-[#141414]">{selected.subject}</p>
              <p className="mt-1.5 whitespace-pre-wrap text-[#6B655D]">
                {selected.message || selected.description}
              </p>
              {selected.orderNumber && (
                <p className="mt-2 font-medium text-[#84662E]">Order: {selected.orderNumber}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Status" htmlFor="sup-status">
                {selected.status === "closed" ? (
                  <div className="py-1.5">
                    <StatusBadge status="closed" />
                  </div>
                ) : (
                  <select
                    id="sup-status"
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value as SupportStatus)}
                    className={inputClass}
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                    <option value="closed">Closed</option>
                  </select>
                )}
              </FormField>

              <FormField label="Priority" htmlFor="sup-prio">
                <select
                  id="sup-prio"
                  value={nextPriority}
                  onChange={(e) => setNextPriority(e.target.value as SupportPriority)}
                  className={inputClass}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </FormField>
            </div>

            <FormField label="Internal Admin Note" htmlFor="sup-note">
              <textarea
                id="sup-note"
                rows={4}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Resolution steps, replacement dispatch tracking, or callback summary..."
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
        title="Delete support ticket?"
        description="Permanently remove this support ticket?"
        confirmLabel="Delete"
      />
    </div>
  );
}
