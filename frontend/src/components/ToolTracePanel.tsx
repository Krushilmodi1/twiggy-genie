"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, ChevronRight, ShieldCheck } from "lucide-react";
import type { ToolTraceEntry } from "@/lib/types";

const FRIENDLY_LABELS: Record<string, string> = {
  search_restaurants: "Searching restaurants",
  get_menu: "Checking menu & allergens",
  add_to_cart: "Adding to cart",
  view_cart: "Reviewing your cart",
  preview_order: "Preparing order summary",
  place_order: "Placing your order",
  track_order: "Checking order status",
  cancel_order: "Cancelling order",
};

export function ToolTracePanel({ tools }: { tools: ToolTraceEntry[] }) {
  const [open, setOpen] = useState(false);

  if (!tools || tools.length === 0) return null;

  const hasError = tools.some((t) => t.status === "error");

  return (
    <div className="mb-2 rounded-xl border border-line bg-canvas/80 text-xs">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between px-3 py-2 text-left text-ink-muted transition hover:text-ink"
      >
        <span className="flex items-center gap-1.5 font-medium">
          <ShieldCheck className="h-3.5 w-3.5 text-brand" />
          Checked {tools.length} step{tools.length > 1 ? "s" : ""}
          {hasError ? (
            <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
              Safety check triggered
            </span>
          ) : (
            <span className="ml-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
              Safety checked
            </span>
          )}
        </span>
        <span className="flex items-center gap-1 text-[11px] text-ink-subtle">
          {open ? "Hide" : "Steps"}
          {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        </span>
      </button>

      {open && (
        <div className="divide-y divide-line border-t border-line px-3 py-1">
          {tools.map((t, idx) => (
            <div key={`${t.tool}-${idx}`} className="flex items-start gap-2 py-2">
              {t.status === "ok" ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              )}
              <div>
                <p className="font-medium text-ink">
                  {FRIENDLY_LABELS[t.tool] || t.tool}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-muted">{t.summary}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
