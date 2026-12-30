"use client";

import { useCallback, useEffect, useState } from "react";
import { Eye, Search, ShieldCheck } from "lucide-react";
import { userService } from "@/lib/api/services";
import type { User } from "@/lib/api/types";
import { useAuth } from "@/lib/auth-context";
import { formatDateTime, formatINR, getErrorMessage } from "@/lib/format";
import { cn, extractEntity, safeId } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Drawer } from "@/components/ui/Drawer";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

export default function CustomersPage() {
  const { user: currentAdmin } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState<User[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");

  // Detail drawer
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Toggle status dialog
  const [toggleTarget, setToggleTarget] = useState<User | null>(null);
  const [toggling, setToggling] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await userService.listAdmin({
        page,
        limit: 20,
        role: "customer",
        isActive: statusFilter === "active" ? true : statusFilter === "inactive" ? false : undefined,
        search: search.trim() || undefined,
      });
      const customersOnly = res.items.filter((u) => (u.role ?? "").toLowerCase() !== "admin");
      const removedCount = res.items.length - customersOnly.length;
      setUsers(customersOnly);
      setTotal(Math.max(customersOnly.length, res.total - removedCount));
      setTotalPages(res.totalPages);
    } catch (err) {
      setError(getErrorMessage(err, "Unable to fetch customers."));
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadUsers();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [loadUsers]);

  const openDetail = async (user: User) => {
    setSelectedUser(user);
    setDetailLoading(true);
    try {
      const res = await userService.getDetail(safeId(user));
      const full = extractEntity<User>(res.data, "user");
      if (full && (full._id || full.id || full.email)) {
        setSelectedUser({ ...user, ...full });
      }
    } catch {
      // Keep list preview if detail call fails
    } finally {
      setDetailLoading(false);
    }
  };

  const isSelf = (u: User) => {
    if (!currentAdmin) return false;
    return safeId(u) === safeId(currentAdmin) || u.email === currentAdmin.email;
  };

  const handleConfirmToggle = async () => {
    if (!toggleTarget) return;
    if (isSelf(toggleTarget) && toggleTarget.isActive !== false) {
      toast.error("Action blocked", "You cannot deactivate your own administrator account.");
      setToggleTarget(null);
      return;
    }

    const nextActive = toggleTarget.isActive === false;
    setToggling(true);
    try {
      await userService.updateStatus(safeId(toggleTarget), nextActive);
      toast.success(
        nextActive ? "Account activated" : "Account deactivated",
        `${toggleTarget.email} is now ${nextActive ? "active" : "inactive"}.`
      );
      setToggleTarget(null);
      if (selectedUser && safeId(selectedUser) === safeId(toggleTarget)) {
        setSelectedUser({ ...selectedUser, isActive: nextActive });
      }
      void loadUsers();
    } catch (err) {
      toast.error("Update failed", getErrorMessage(err));
    } finally {
      setToggling(false);
    }
  };

  const resolveName = (u: User) =>
    u.name || [u.firstName, u.lastName].filter(Boolean).join(" ") || "Aurelia Client";

  const columns: DataTableColumn<User>[] = [
    {
      key: "user",
      header: "Account",
      render: (u) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D9C49A]/60 bg-[#F4EFE4] text-xs font-semibold text-[#84662E]">
            {resolveName(u).slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <p className="truncate font-medium text-[#141414]">{resolveName(u)}</p>
              {isSelf(u) && (
                <span className="rounded bg-[#141414] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-[#D9C49A]">
                  You
                </span>
              )}
            </div>
            <p className="truncate text-xs text-[#6B655D]">{u.email}</p>
          </div>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (u) => <StatusBadge status={u.role} />,
    },
    {
      key: "phone",
      header: "Phone",
      render: (u) => <span className="text-xs text-[#6B655D]">{u.phone || "—"}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (u) => (
        <StatusBadge status={u.isActive === false ? "inactive" : "active"} />
      ),
    },
    {
      key: "joined",
      header: "Joined",
      render: (u) => <span className="text-xs text-[#6B655D]">{formatDateTime(u.createdAt)}</span>,
    },
    {
      key: "actions",
      header: "Actions",
      headerClassName: "text-right",
      className: "text-right",
      render: (u) => {
        const self = isSelf(u);
        const active = u.isActive !== false;
        return (
          <div className="inline-flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={active}
              aria-label={
                self && active
                  ? "Cannot deactivate your own admin account"
                  : active
                  ? `Deactivate ${resolveName(u)}`
                  : `Activate ${resolveName(u)}`
              }
              disabled={self && active}
              onClick={() => setToggleTarget(u)}
              title={
                self && active
                  ? "Cannot deactivate your own admin account"
                  : active
                  ? "Click to deactivate account"
                  : "Click to activate account"
              }
              className={cn(
                "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#B89758]/30 disabled:cursor-not-allowed disabled:opacity-40",
                active ? "bg-emerald-600" : "bg-stone-300"
              )}
            >
              <span
                className={cn(
                  "pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200",
                  active ? "translate-x-5" : "translate-x-0.5"
                )}
              />
            </button>
            <button
              type="button"
              onClick={() => void openDetail(u)}
              className="rounded-lg border border-[#141414]/10 bg-white p-1.5 text-[#141414] transition hover:border-[#B89758] hover:text-[#9A7B3E]"
              title="View profile"
            >
              <Eye className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Client Directory"
        title="Customers & Accounts"
        subtitle="Inspect registered clientele, lifetime spend, saved addresses, and account access status."
      />

      {/* Filter Bar */}
      <div className="aurelia-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="relative w-full min-w-0 sm:max-w-sm sm:flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B655D]" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, or phone..."
            className="w-full rounded-xl border border-[#141414]/12 bg-white py-2 pl-9 pr-3 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-xl border border-[#141414]/12 bg-white px-3.5 py-2 text-xs text-[#141414] focus:border-[#B89758] focus:outline-none sm:w-auto"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </div>

      <DataTable
        columns={columns}
        data={users}
        rowKey={(u) => safeId(u)}
        loading={loading}
        error={error}
        onRetry={() => void loadUsers()}
        emptyTitle="No customers found"
        emptyDescription="Try clearing your search or filters."
        pagination={{
          page,
          totalPages,
          total,
          limit: 20,
          onPageChange: setPage,
        }}
      />

      {/* Detail Drawer */}
      <Drawer
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={selectedUser ? resolveName(selectedUser) : "Client Profile"}
        subtitle={selectedUser?.email ?? ""}
        widthClass="max-w-lg"
      >
        {selectedUser && (
          <div className="space-y-5">
            {detailLoading && <div className="skeleton h-16 w-full rounded-xl" />}

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={selectedUser.role} />
              <StatusBadge status={selectedUser.isActive === false ? "inactive" : "active"} />
              {selectedUser.isEmailVerified && (
                <StatusBadge status="emerald" tone="emerald" label="Email Verified" />
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#141414]/8 bg-[#FAF8F5] p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6B655D]">
                  Total Orders
                </p>
                <p className="mt-1 font-editorial text-2xl font-semibold text-[#141414]">
                  {selectedUser.orderCount ?? "—"}
                </p>
              </div>
              <div className="rounded-xl border border-[#141414]/8 bg-[#FAF8F5] p-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6B655D]">
                  Lifetime Spend
                </p>
                <p className="mt-1 font-editorial text-2xl font-semibold text-[#141414]">
                  {selectedUser.totalSpent !== undefined ? formatINR(selectedUser.totalSpent) : "—"}
                </p>
              </div>
            </div>

            <div className="space-y-2 rounded-2xl border border-[#141414]/8 bg-white p-4 text-xs">
              <p>
                <span className="text-[#6B655D]">Phone:</span>{" "}
                <strong className="text-[#141414]">{selectedUser.phone || "Not provided"}</strong>
              </p>
              <p>
                <span className="text-[#6B655D]">Joined:</span>{" "}
                <strong className="text-[#141414]">{formatDateTime(selectedUser.createdAt)}</strong>
              </p>
              <p>
                <span className="text-[#6B655D]">Last Login:</span>{" "}
                <strong className="text-[#141414]">{formatDateTime(selectedUser.lastLoginAt)}</strong>
              </p>
            </div>

            {selectedUser.addresses && selectedUser.addresses.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#B89758]">
                  Saved Addresses
                </h3>
                {selectedUser.addresses.map((addr, idx) => (
                  <div
                    key={addr._id ?? idx}
                    className="rounded-xl border border-[#141414]/8 bg-[#FAF8F5]/60 p-3 text-xs text-[#6B655D]"
                  >
                    <p className="font-semibold text-[#141414]">{addr.label || "Address"}</p>
                    <p>{addr.line1}</p>
                    <p>
                      {addr.city}, {addr.state} {addr.postalCode ?? addr.pincode}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {isSelf(selectedUser) ? (
              <div className="flex items-center gap-2 rounded-xl border border-[#D9C49A] bg-[#F4EFE4] px-3.5 py-2.5 text-xs text-[#84662E]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>Self-deactivation is disabled to protect admin access.</span>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-4 rounded-xl border border-[#141414]/8 bg-[#FAF8F5] px-4 py-3">
                <div>
                  <p className="text-xs font-semibold text-[#141414]">Account Access</p>
                  <p className="text-[11px] text-[#6B655D]">
                    {selectedUser.isActive === false
                      ? "This account is currently deactivated."
                      : "This account is active and can sign in."}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={selectedUser.isActive !== false}
                  onClick={() => setToggleTarget(selectedUser)}
                  className={cn(
                    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#B89758]/30",
                    selectedUser.isActive !== false ? "bg-emerald-600" : "bg-stone-300"
                  )}
                >
                  <span
                    className={cn(
                      "pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200",
                      selectedUser.isActive !== false ? "translate-x-5" : "translate-x-0.5"
                    )}
                  />
                </button>
              </div>
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(toggleTarget)}
        onClose={() => setToggleTarget(null)}
        onConfirm={() => void handleConfirmToggle()}
        loading={toggling}
        destructive={toggleTarget?.isActive !== false}
        title={
          toggleTarget?.isActive === false ? "Activate user account?" : "Deactivate user account?"
        }
        description={
          toggleTarget
            ? toggleTarget.isActive === false
              ? `Restore sign-in access for ${toggleTarget.email}?`
              : `Suspend sign-in access for ${toggleTarget.email}? Existing sessions will be denied.`
            : ""
        }
        confirmLabel={toggleTarget?.isActive === false ? "Activate Account" : "Deactivate Account"}
      />
    </div>
  );
}
