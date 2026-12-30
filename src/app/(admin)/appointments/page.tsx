"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import { appointmentService, userService } from "@/lib/api/services";
import type { Appointment, AppointmentStatus, User } from "@/lib/api/types";
import { formatDate, formatDateTime, formatLabel, getErrorMessage } from "@/lib/format";
import { safeId } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StatusSelect } from "@/components/ui/StatusSelect";
import { Drawer } from "@/components/ui/Drawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { FormField, inputClass } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/ToastProvider";

const APPOINTMENT_STATUS_OPTIONS: AppointmentStatus[] = [
  "pending",
  "scheduled",
  "confirmed",
  "completed",
  "cancelled",
  "no_show",
];

export default function AppointmentsPage() {
  const toast = useToast();

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [usersById, setUsersById] = useState<Record<string, User>>({});
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const limit = 15;

  const [selected, setSelected] = useState<Appointment | null>(null);
  const [nextStatus, setNextStatus] = useState<AppointmentStatus>("confirmed");
  const [adminNote, setAdminNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Appointment | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [list, usersRes] = await Promise.all([
        appointmentService.listAdmin(statusFilter || undefined),
        userService.listAdmin({ page: 1, limit: 100 }).catch(() => null),
      ]);
      if (usersRes) {
        const lookup: Record<string, User> = {};
        for (const u of usersRes.items) {
          const uid = safeId(u);
          if (uid) lookup[uid] = u;
        }
        setUsersById(lookup);
      }
      setAppointments(list);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to fetch appointments."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadAppointments();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadAppointments]);

  const openManage = (item: Appointment) => {
    setSelected(item);
    setNextStatus(item.status);
    setAdminNote(item.adminNote ?? "");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await appointmentService.update(safeId(selected), {
        status: nextStatus,
        adminNote: adminNote.trim() || undefined,
      });
      toast.success("Appointment updated");
      setSelected(null);
      window.dispatchEvent(new Event("aurelia:care-updated"));
      void loadAppointments();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleInlineStatusChange = async (item: Appointment, status: AppointmentStatus) => {
    if (status === item.status) return;
    const id = safeId(item);
    setUpdatingStatusId(id);
    try {
      await appointmentService.update(id, { status });
      toast.success("Status updated", `Appointment marked as ${formatLabel(status)}.`);
      window.dispatchEvent(new Event("aurelia:care-updated"));
      void loadAppointments();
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
      await appointmentService.remove(safeId(deleteTarget));
      toast.success("Appointment deleted");
      setDeleteTarget(null);
      window.dispatchEvent(new Event("aurelia:care-updated"));
      void loadAppointments();
    } catch (err) {
      toast.error("Delete failed", getErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  const resolveClient = (a: Appointment): { name: string; email: string } => {
    const userObj =
      (typeof a.user === "object" && a.user) ||
      (typeof a.userId === "object" && a.userId) ||
      (typeof a.customer === "object" && a.customer) ||
      null;

    const rawId =
      (typeof a.user === "string" && a.user) ||
      (typeof a.userId === "string" && a.userId) ||
      (typeof a.customer === "string" && a.customer) ||
      "";

    const matchedUser = userObj ?? (rawId ? usersById[rawId] : null);
    const name =
      a.customerName ||
      a.name ||
      matchedUser?.name ||
      [matchedUser?.firstName, matchedUser?.lastName].filter(Boolean).join(" ") ||
      "Guest";
    const email = a.email || a.customerEmail || matchedUser?.email || a.phone || "—";
    return { name, email };
  };

  const totalPages = Math.max(1, Math.ceil(appointments.length / limit));
  const paginated = appointments.slice((page - 1) * limit, page * limit);

  const columns: DataTableColumn<Appointment>[] = [
    {
      key: "client",
      header: "Client",
      render: (a) => {
        const client = resolveClient(a);
        return (
          <div>
            <p className="font-medium text-[#141414]">{client.name}</p>
            <p className="text-xs text-[#6B655D]">{client.email}</p>
          </div>
        );
      },
    },
    {
      key: "type",
      header: "Format",
      render: (a) => <StatusBadge status={a.type || "boutique"} />,
    },
    {
      key: "schedule",
      header: "Preferred Slot",
      render: (a) => (
        <span className="text-xs text-[#141414]">
          {a.scheduledAt
            ? formatDateTime(a.scheduledAt)
            : `${formatDate(a.preferredDate)}${a.timeSlot || a.preferredTime ? ` · ${a.timeSlot || a.preferredTime}` : ""}`}
        </span>
      ),
    },
    {
      key: "interest",
      header: "Interest",
      render: (a) => (
        <span className="text-xs text-[#6B655D]">{a.interest || a.storeLocation || "Bridal Consultation"}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (a) => (
        <StatusSelect
          value={a.status}
          options={APPOINTMENT_STATUS_OPTIONS}
          disabled={updatingStatusId === safeId(a)}
          label={`Change status for ${a.customerName || a.name || "appointment"}`}
          onChange={(status) => void handleInlineStatusChange(a, status)}
        />
      ),
    },
    {
      key: "action",
      header: "Action",
      headerClassName: "text-right",
      className: "text-right",
      render: (a) => (
        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openManage(a)}
            className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#141414] transition hover:border-[#B89758] hover:text-[#9A7B3E]"
            title="Edit appointment"
            aria-label="Edit appointment"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(a)}
            className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#6B655D] hover:border-rose-300 hover:bg-rose-50 hover:text-rose-600"
            title="Delete appointment"
            aria-label="Delete appointment"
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
        eyebrow="Concierge Bookings"
        title="Appointments"
        subtitle="Coordinate private virtual video stylings and in-boutique bridal consultations."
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
          <option value="pending">Pending</option>
          <option value="scheduled">Scheduled</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="no_show">No Show</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        data={paginated}
        rowKey={(a) => safeId(a)}
        loading={loading}
        error={error}
        onRetry={() => void loadAppointments()}
        emptyTitle="No appointments scheduled"
        emptyDescription="Virtual and boutique bookings will appear here."
        pagination={{ page, totalPages, total: appointments.length, limit, onPageChange: setPage }}
      />

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title="Manage Appointment"
        subtitle={
          selected
            ? `${resolveClient(selected).name} · ${resolveClient(selected).email}`
            : ""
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
              form="appointment-form"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#141414] px-5 py-2 text-xs font-medium text-white disabled:opacity-60"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Update
            </button>
          </>
        }
      >
        {selected && (
          <form id="appointment-form" onSubmit={handleSave} className="space-y-4">
            <div className="rounded-xl border border-[#141414]/8 bg-[#FAF8F5] p-4 text-xs text-[#6B655D]">
              <p className="font-medium text-[#141414]">Client Notes</p>
              <p className="mt-1">{selected.notes || selected.message || "No additional notes provided."}</p>
            </div>

            <FormField label="Status" htmlFor="ap-status">
              {selected.status === "completed" ? (
                <div className="py-1">
                  <StatusBadge status="completed" />
                </div>
              ) : (
                <select
                  id="ap-status"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as AppointmentStatus)}
                  className={inputClass}
                >
                  <option value="pending">Pending</option>
                  <option value="scheduled">Scheduled</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="no_show">No Show</option>
                </select>
              )}
            </FormField>

            <FormField label="Stylist / Admin Note" htmlFor="ap-note">
              <textarea
                id="ap-note"
                rows={4}
                value={adminNote}
                onChange={(e) => setAdminNote(e.target.value)}
                placeholder="Assigned bridal stylist, video link sent, or showroom table reserved..."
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
        title="Delete appointment?"
        description="Permanently remove this booking record?"
        confirmLabel="Delete"
      />
    </div>
  );
}
