"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export function HeroCta() {
  const { user } = useAuth();

  return (
    <div className="mt-8 flex flex-wrap items-center gap-3">
      <Link
        href={user ? "/app" : "/register"}
        className="inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-semibold text-white transition hover:bg-brand-hover"
      >
        {user ? "Open Genie Chat" : "Start ordering with Genie"}
        <ArrowRight className="h-4 w-4" />
      </Link>
      <Link
        href="/restaurants"
        className="inline-flex items-center gap-2 rounded-xl border border-line bg-surface px-5 py-3 text-sm font-semibold text-ink transition hover:border-line-strong hover:bg-canvas"
      >
        Browse restaurants
      </Link>
    </div>
  );
}
