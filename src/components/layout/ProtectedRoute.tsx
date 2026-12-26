"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Gem } from "lucide-react";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isHydrated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isHydrated && !isAuthenticated) {
      router.replace("/login");
    }
  }, [isHydrated, isAuthenticated, router]);

  if (!isHydrated || !isAuthenticated) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF8F5]">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D9C49A] bg-white shadow-sm">
          <Gem className="h-6 w-6 animate-pulse text-[#B89758]" strokeWidth={1.6} />
        </div>
        <p className="mt-4 font-editorial text-xl font-semibold tracking-wide text-[#141414]">
          Aurelia Atelier
        </p>
        <p className="mt-1 text-xs uppercase tracking-[0.2em] text-[#6B655D]">
          Verifying Session
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
