"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Compass, PlugZap } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export function HeroCta() {
  const { user } = useAuth();

  return (
    <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
      <Link
        href={user ? "/app" : "/register"}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3.5 text-sm font-semibold text-white shadow-soft transition hover:-translate-y-0.5 hover:bg-brand-hover sm:w-auto"
      >
        {user ? "Open Genie Chat" : "Start ordering with Genie"}
        <ArrowRight className="h-4 w-4" />
      </Link>
      <Link
        href="/restaurants"
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-5 py-3.5 text-sm font-semibold text-ink shadow-soft transition hover:border-line-strong hover:bg-sand/50 sm:w-auto"
      >
        <Compass className="h-4 w-4 text-brand" />
        Explore menus
      </Link>
      <Link
        href="/connect"
        className="inline-flex w-full items-center justify-center gap-1.5 px-3 py-2 text-sm font-semibold text-ink-muted transition hover:text-brand sm:w-auto"
      >
        <PlugZap className="h-4 w-4" />
        Connect via MCP
      </Link>
    </div>
  );
}
