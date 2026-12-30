"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  ChevronDown,
  Gem,
  LogOut,
  Menu,
  PanelLeftClose,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { ALL_NAV_ITEMS, NAV_GROUPS } from "./navigation";
import { cn, safeId } from "@/lib/utils";
import { useAuth } from "@/lib/auth-context";
import {
  appointmentService,
  enquiryService,
  healthService,
  inventoryService,
  supportService,
} from "@/lib/api/services";
import type { LowStockProduct } from "@/lib/api/types";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/ToastProvider";

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const toast = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<{
    item: (typeof ALL_NAV_ITEMS)[number];
    top: number;
    left: number;
    height: number;
  } | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutAllOpen, setLogoutAllOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [lowStockItems, setLowStockItems] = useState<LowStockProduct[]>([]);
  const [lowStockCount, setLowStockCount] = useState<number | null>(null);
  const [careCounts, setCareCounts] = useState({
    appointments: 0,
    enquiries: 0,
    support: 0,
  });
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  const profileRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);
  const alertsRef = useRef<HTMLDivElement>(null);
  const floatingNavRef = useRef<HTMLAnchorElement>(null);
  const lastAlertCountRef = useRef<number | null>(null);
  const lastCareCountsRef = useRef<{ appointments: number; enquiries: number; support: number } | null>(null);

  const fetchShellIndicators = useCallback(async () => {
    try {
      await healthService.check();
      setApiOnline(true);
    } catch {
      setApiOnline(false);
    }

    try {
      const lowStock = await inventoryService.getLowStock(5, 1, 50);
      const count = Math.max(lowStock.total, lowStock.items.length);
      setLowStockItems(lowStock.items);
      setLowStockCount(count);

      // Fire an in-app website toast alert when low-stock count appears or increases
      const prev = lastAlertCountRef.current;
      if (count > 0 && (prev === null || count > prev)) {
        const first = lowStock.items[0];
        toast.info(
          `Low Stock Alert (${count})`,
          first
            ? `${first.name} has only ${first.stock} ${first.stock === 1 ? "unit" : "units"} left.`
            : `${count} product${count === 1 ? " is" : "s are"} running low on stock.`
        );
      }
      lastAlertCountRef.current = count;
    } catch {
      setLowStockItems([]);
      setLowStockCount(null);
    }

    // Fetch pending counts for Appointments, Enquiries & Support
    const [apptRes, enqRes, supRes] = await Promise.allSettled([
      appointmentService.listAdmin(),
      enquiryService.listAdmin(),
      supportService.listAdmin(),
    ]);

    const nextAppts =
      apptRes.status === "fulfilled"
        ? apptRes.value.filter(
            (a) => !["completed", "cancelled", "no_show"].includes((a.status ?? "").toLowerCase())
          ).length
        : lastCareCountsRef.current?.appointments ?? 0;

    const nextEnqs =
      enqRes.status === "fulfilled"
        ? enqRes.value.filter((e) =>
            ["open", "in_progress"].includes((e.status ?? "").toLowerCase())
          ).length
        : lastCareCountsRef.current?.enquiries ?? 0;

    const nextSups =
      supRes.status === "fulfilled"
        ? supRes.value.filter((t) =>
            ["open", "in_progress"].includes((t.status ?? "").toLowerCase())
          ).length
        : lastCareCountsRef.current?.support ?? 0;

    setCareCounts({
      appointments: nextAppts,
      enquiries: nextEnqs,
      support: nextSups,
    });

    const prevCare = lastCareCountsRef.current;
    const hasNew =
      prevCare === null
        ? nextAppts > 0 || nextEnqs > 0 || nextSups > 0
        : nextAppts > prevCare.appointments ||
          nextEnqs > prevCare.enquiries ||
          nextSups > prevCare.support;

    if (hasNew) {
      const parts: string[] = [];
      if (nextAppts > 0) parts.push(`${nextAppts} pending appointment${nextAppts === 1 ? "" : "s"}`);
      if (nextEnqs > 0) parts.push(`${nextEnqs} open enquir${nextEnqs === 1 ? "y" : "ies"}`);
      if (nextSups > 0) parts.push(`${nextSups} open support ticket${nextSups === 1 ? "" : "s"}`);
      toast.info("Client Care Notifications", parts.join(" · "));
    }

    lastCareCountsRef.current = {
      appointments: nextAppts,
      enquiries: nextEnqs,
      support: nextSups,
    };
  }, [toast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchShellIndicators();
    }, 0);
    const interval = window.setInterval(() => {
      void fetchShellIndicators();
    }, 30_000);
    const onRefreshNeeded = () => {
      void fetchShellIndicators();
    };
    window.addEventListener("aurelia:stock-updated", onRefreshNeeded);
    window.addEventListener("aurelia:care-updated", onRefreshNeeded);
    return () => {
      window.clearTimeout(timer);
      window.clearInterval(interval);
      window.removeEventListener("aurelia:stock-updated", onRefreshNeeded);
      window.removeEventListener("aurelia:care-updated", onRefreshNeeded);
    };
  }, [fetchShellIndicators]);

  useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchFocused(false);
      }
      if (alertsRef.current && !alertsRef.current.contains(target)) {
        setAlertsOpen(false);
      }
    };
    document.addEventListener("mousedown", onMouseDown);
    return () => document.removeEventListener("mousedown", onMouseDown);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ALL_NAV_ITEMS.slice(0, 6);
    return ALL_NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.href.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    if (searchResults.length > 0 && q.length >= 2) {
      router.push(searchResults[0].href);
    } else {
      router.push(`/products?search=${encodeURIComponent(q)}`);
    }
    setSearchFocused(false);
  };

  const handleLogout = async (allSessions: boolean) => {
    setLoggingOut(true);
    try {
      await logout(allSessions);
    } finally {
      setLoggingOut(false);
      setLogoutAllOpen(false);
      setProfileOpen(false);
    }
  };

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const initials = useMemo(() => {
    const label = user?.name || user?.firstName || user?.email || "A";
    return label
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("");
  }, [user]);

  const displayName =
    user?.name ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    "Administrator";

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#141414] text-[#FAF8F5]">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-white/10 px-4",
          collapsed && !isMobile ? "justify-center" : "justify-between"
        )}
      >
        {!isMobile && collapsed ? (
          <button
            type="button"
            onClick={() => {
              setHoveredNav(null);
              setCollapsed(false);
            }}
            title="Expand sidebar"
            aria-label="Expand sidebar"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#B89758]/50 bg-[#B89758]/15 text-[#D9C49A] transition hover:border-[#D9C49A] hover:bg-[#B89758]/25 hover:text-white"
          >
            <Gem className="h-4 w-4" strokeWidth={1.6} />
          </button>
        ) : (
          <Link href="/" className="flex items-center gap-2.5 overflow-hidden">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#B89758]/50 bg-[#B89758]/15 text-[#D9C49A]">
              <Gem className="h-4 w-4" strokeWidth={1.6} />
            </span>
            <div className="min-w-0">
              <p className="font-editorial truncate text-xl font-semibold leading-none tracking-[0.06em] text-white">
                AURELIA
              </p>
              <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.24em] text-[#D9C49A]/85">
                Admin Atelier
              </p>
            </div>
          </Link>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-white/60 transition hover:bg-white/10 hover:text-white"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          !collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="rounded-lg p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white"
              aria-label="Collapse sidebar"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )
        )}
      </div>

      {/* Nav links */}
      <nav
        className="flex-1 overflow-y-auto px-3 py-4"
        onScroll={() => {
          if (hoveredNav) setHoveredNav(null);
        }}
      >
        <div className="space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              {(!collapsed || isMobile) && (
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/40">
                  {group.label}
                </p>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-label={collapsed && !isMobile ? item.label : undefined}
                      onClick={() => {
                        setHoveredNav(null);
                        if (isMobile) setMobileOpen(false);
                      }}
                      onMouseEnter={(e) => {
                        if (collapsed && !isMobile) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHoveredNav({
                            item,
                            top: rect.top,
                            left: rect.left,
                            height: rect.height,
                          });
                        }
                      }}
                      onFocus={(e) => {
                        if (collapsed && !isMobile) {
                          const rect = e.currentTarget.getBoundingClientRect();
                          setHoveredNav({
                            item,
                            top: rect.top,
                            left: rect.left,
                            height: rect.height,
                          });
                        }
                      }}
                      onBlur={() => {
                        if (collapsed && !isMobile) setHoveredNav(null);
                      }}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition-all",
                        collapsed && !isMobile && "justify-center px-2",
                        active
                          ? "bg-[#B89758]/18 text-[#D9C49A]"
                          : "text-white/70 hover:bg-white/6 hover:text-white"
                      )}
                    >
                      {active && (
                        <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-[#B89758]" />
                      )}
                      <Icon
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          active ? "text-[#D9C49A]" : "text-white/50 group-hover:text-white"
                        )}
                        strokeWidth={1.75}
                      />
                      {(!collapsed || isMobile) && (
                        <span className="truncate">{item.label}</span>
                      )}
                      {(!collapsed || isMobile) &&
                        item.href === "/inventory" &&
                        typeof lowStockCount === "number" &&
                        lowStockCount > 0 && (
                          <span className="ml-auto rounded-full bg-rose-500/25 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
                            {lowStockCount}
                          </span>
                        )}
                      {(!collapsed || isMobile) &&
                        item.href === "/appointments" &&
                        careCounts.appointments > 0 && (
                          <span className="ml-auto rounded-full bg-[#B89758]/30 px-2 py-0.5 text-[10px] font-semibold text-[#D9C49A]">
                            {careCounts.appointments}
                          </span>
                        )}
                      {(!collapsed || isMobile) &&
                        item.href === "/enquiries" &&
                        careCounts.enquiries > 0 && (
                          <span className="ml-auto rounded-full bg-sky-500/25 px-2 py-0.5 text-[10px] font-semibold text-sky-200">
                            {careCounts.enquiries}
                          </span>
                        )}
                      {(!collapsed || isMobile) &&
                        item.href === "/support" &&
                        careCounts.support > 0 && (
                          <span className="ml-auto rounded-full bg-amber-500/25 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                            {careCounts.support}
                          </span>
                        )}
                      {collapsed &&
                        !isMobile &&
                        ((item.href === "/inventory" && (lowStockCount ?? 0) > 0) ||
                          (item.href === "/appointments" && careCounts.appointments > 0) ||
                          (item.href === "/enquiries" && careCounts.enquiries > 0) ||
                          (item.href === "/support" && careCounts.support > 0)) && (
                          <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#D9C49A]" />
                        )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </nav>

      {/* Footer status */}
      {(!collapsed || isMobile) && (
        <div className="border-t border-white/10 px-4 py-3.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-white/45">Backend API</span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 font-medium",
                apiOnline === true
                  ? "text-emerald-300"
                  : apiOnline === false
                  ? "text-rose-300"
                  : "text-white/45"
              )}
            >
              <span
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  apiOnline === true
                    ? "bg-emerald-400"
                    : apiOnline === false
                    ? "bg-rose-400"
                    : "bg-white/40"
                )}
              />
              {apiOnline === true ? "Connected" : apiOnline === false ? "Offline" : "Checking"}
            </span>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5]">
      {/* Desktop fixed sidebar */}
      <aside
        onMouseLeave={(e) => {
          const next = e.relatedTarget;
          if (
            floatingNavRef.current &&
            next instanceof Node &&
            floatingNavRef.current.contains(next)
          ) {
            return;
          }
          setHoveredNav(null);
        }}
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden transition-[width] duration-200 lg:block",
          collapsed ? "w-[74px]" : "w-[252px]"
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Single-item expand-out overlay for collapsed desktop sidebar */}
      {collapsed && hoveredNav && (() => {
        const HoveredIcon = hoveredNav.item.icon;
        const active = isActive(hoveredNav.item.href);
        const badgeCount =
          hoveredNav.item.href === "/inventory" && typeof lowStockCount === "number" && lowStockCount > 0
            ? { count: lowStockCount, cls: "bg-rose-500/25 text-rose-200" }
            : hoveredNav.item.href === "/appointments" && careCounts.appointments > 0
            ? { count: careCounts.appointments, cls: "bg-[#B89758]/30 text-[#D9C49A]" }
            : hoveredNav.item.href === "/enquiries" && careCounts.enquiries > 0
            ? { count: careCounts.enquiries, cls: "bg-sky-500/25 text-sky-200" }
            : hoveredNav.item.href === "/support" && careCounts.support > 0
            ? { count: careCounts.support, cls: "bg-amber-500/25 text-amber-200" }
            : null;
        return (
          <Link
            ref={floatingNavRef}
            key={hoveredNav.item.href}
            href={hoveredNav.item.href}
            onClick={() => setHoveredNav(null)}
            onMouseLeave={() => setHoveredNav(null)}
            style={{
              top: hoveredNav.top,
              left: hoveredNav.left,
              height: hoveredNav.height,
            }}
            className={cn(
              "animate-nav-reveal fixed z-40 hidden items-center gap-3 whitespace-nowrap rounded-xl border border-white/10 pl-[17px] pr-5 text-[13px] font-medium shadow-[0_12px_32px_rgba(20,20,20,0.34)] lg:flex",
              active
                ? "bg-[#2C261C] text-[#D9C49A]"
                : "bg-[#1C1C1C] text-white"
            )}
          >
            {active && (
              <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-[#B89758]" />
            )}
            <HoveredIcon
              className={cn("h-4 w-4 shrink-0", active ? "text-[#D9C49A]" : "text-white")}
              strokeWidth={1.75}
            />
            <span>{hoveredNav.item.label}</span>
            {badgeCount && (
              <span className={cn("ml-1 rounded-full px-2 py-0.5 text-[10px] font-semibold", badgeCount.cls)}>
                {badgeCount.count}
              </span>
            )}
          </Link>
        );
      })()}

      {/* Mobile drawer sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#141414]/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="animate-drawer-left-in relative z-10 h-full w-[264px] max-w-[82vw] shadow-2xl">
            {renderSidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-col transition-[padding-left] duration-200",
          collapsed ? "lg:pl-[74px]" : "lg:pl-[252px]"
        )}
      >
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-[#141414]/8 bg-[#FAF8F5]/95 px-3 backdrop-blur-md sm:gap-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#141414]/10 bg-white text-[#141414] transition hover:border-[#B89758] lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            {/* Global Search */}
            <div ref={searchRef} className="relative min-w-0 flex-1 max-w-md">
              <form onSubmit={handleGlobalSearchSubmit}>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B655D] sm:left-3.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search pages or catalog..."
                  className="w-full rounded-xl border border-[#141414]/10 bg-white py-2 pl-9 pr-3 text-xs text-[#141414] placeholder:text-[#6B655D]/70 transition focus:border-[#B89758] focus:outline-none focus:ring-2 focus:ring-[#B89758]/15 sm:pl-10 sm:pr-4 sm:text-sm"
                />
              </form>

              {searchFocused && (
                <div className="fixed inset-x-3 top-16 z-40 overflow-hidden rounded-2xl border border-[#141414]/10 bg-white shadow-[0_18px_48px_rgba(20,20,20,0.12)] sm:absolute sm:inset-x-auto sm:left-0 sm:right-0 sm:top-full sm:mt-2">
                  <div className="border-b border-[#141414]/6 px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B655D]">
                    Quick Navigation
                  </div>
                  {searchResults.length > 0 ? (
                    <div className="max-h-64 overflow-y-auto p-1.5">
                      {searchResults.map((item) => {
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.href}
                            type="button"
                            onClick={() => {
                              router.push(item.href);
                              setSearchFocused(false);
                              setSearchQuery("");
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-[#141414] transition hover:bg-[#FAF8F5]"
                          >
                            <Icon className="h-4 w-4 shrink-0 text-[#B89758]" />
                            <span className="truncate">{item.label}</span>
                            <span className="ml-auto hidden text-[11px] text-[#6B655D] sm:inline">
                              {item.href}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        router.push(`/products?search=${encodeURIComponent(searchQuery.trim())}`);
                        setSearchFocused(false);
                      }}
                      className="flex w-full items-center gap-2 px-4 py-3 text-left text-xs text-[#141414] hover:bg-[#FAF8F5]"
                    >
                      <Search className="h-3.5 w-3.5 shrink-0 text-[#B89758]" />
                      <span className="truncate">
                        Search products for &ldquo;{searchQuery.trim()}&rdquo;
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            {/* Low-stock alert dropdown */}
            <div ref={alertsRef} className="relative">
              <button
                type="button"
                onClick={() => setAlertsOpen((prev) => !prev)}
                title="Low-stock inventory alerts"
                aria-label="Low-stock inventory alerts"
                className="relative inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#141414]/10 bg-white px-2.5 text-xs font-medium text-[#141414] transition hover:border-[#B89758] sm:gap-2 sm:px-3"
              >
                <Bell
                  className={cn(
                    "h-4 w-4 shrink-0",
                    typeof lowStockCount === "number" && lowStockCount > 0
                      ? "text-rose-600"
                      : "text-[#B89758]"
                  )}
                />
                <span className="hidden sm:inline">Stock Alerts</span>
                {typeof lowStockCount === "number" && lowStockCount > 0 ? (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-semibold text-white">
                    {lowStockCount}
                  </span>
                ) : (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#F4EFE4] px-1.5 text-[10px] font-semibold text-[#84662E]">
                    {lowStockCount ?? "—"}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="animate-fade-in fixed inset-x-3 top-16 z-40 overflow-hidden rounded-2xl border border-[#141414]/10 bg-white shadow-[0_18px_48px_rgba(20,20,20,0.14)] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80">
                  <div className="flex items-center justify-between border-b border-[#141414]/8 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <AlertTriangle
                        className={cn(
                          "h-4 w-4",
                          lowStockItems.length > 0 ? "text-rose-600" : "text-[#B89758]"
                        )}
                      />
                      <p className="text-xs font-semibold text-[#141414]">
                        Low-Stock Alerts
                      </p>
                    </div>
                    <span className="rounded-full bg-[#FAF8F5] px-2 py-0.5 text-[10px] font-semibold text-[#6B655D]">
                      Threshold ≤ 5
                    </span>
                  </div>

                  {lowStockItems.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-[#6B655D]">
                      All products are comfortably stocked.
                    </div>
                  ) : (
                    <div className="max-h-64 divide-y divide-[#141414]/6 overflow-y-auto">
                      {lowStockItems.slice(0, 8).map((item) => (
                        <Link
                          key={safeId(item)}
                          href="/inventory"
                          onClick={() => setAlertsOpen(false)}
                          className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-[#FAF8F5]"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-[#141414]">
                              {item.name}
                            </p>
                            <p className="truncate text-[11px] text-[#6B655D]">
                              {item.sku || "No SKU"}
                            </p>
                          </div>
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold",
                              item.stock <= 0
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-800"
                            )}
                          >
                            {item.stock <= 0 ? "Out of stock" : `${item.stock} left`}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  <div className="border-t border-[#141414]/8 bg-[#FAF8F5]/70 px-4 py-2.5">
                    <Link
                      href="/inventory"
                      onClick={() => setAlertsOpen(false)}
                      className="block text-center text-xs font-semibold text-[#9A7B3E] hover:text-[#141414]"
                    >
                      Manage Inventory →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Profile dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((prev) => !prev)}
                aria-label="Account menu"
                className="flex h-9 items-center gap-1.5 rounded-xl border border-[#141414]/10 bg-white p-1 pr-2 transition hover:border-[#B89758] sm:gap-2.5 sm:py-1.5 sm:pl-1.5 sm:pr-3"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#141414] text-xs font-semibold text-[#D9C49A]">
                  {initials || "A"}
                </span>
                <div className="hidden text-left sm:block">
                  <p className="max-w-[120px] truncate text-xs font-semibold leading-tight text-[#141414]">
                    {displayName}
                  </p>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-[#B89758]">
                    Admin
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#6B655D]" />
              </button>

              {profileOpen && (
                <div className="animate-fade-in fixed right-3 top-16 z-40 w-60 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-[#141414]/10 bg-white shadow-[0_18px_48px_rgba(20,20,20,0.14)] sm:absolute sm:right-0 sm:top-full sm:mt-2">
                  <div className="border-b border-[#141414]/8 px-4 py-3">
                    <p className="truncate text-sm font-semibold text-[#141414]">{displayName}</p>
                    <p className="truncate text-xs text-[#6B655D]">{user?.email}</p>
                  </div>
                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={() => void handleLogout(false)}
                      disabled={loggingOut}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#141414] transition hover:bg-[#FAF8F5]"
                    >
                      <LogOut className="h-4 w-4 text-[#6B655D]" />
                      Sign out of this device
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        setLogoutAllOpen(true);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-rose-700 transition hover:bg-rose-50"
                    >
                      <ShieldAlert className="h-4 w-4 text-rose-600" />
                      Sign out of all sessions
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full min-w-0 max-w-[1440px] flex-1 px-3.5 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <ConfirmDialog
        open={logoutAllOpen}
        onClose={() => setLogoutAllOpen(false)}
        onConfirm={() => void handleLogout(true)}
        loading={loggingOut}
        title="Sign out of all sessions?"
        description="This will revoke your admin refresh token across every browser and device currently signed in to your account."
        confirmLabel="Sign Out Everywhere"
      />
    </div>
  );
}
