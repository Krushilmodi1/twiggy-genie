"use client";

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, ChevronRight, Wrench } from "lucide-react";
import type { ToolTraceEntry } from "@/lib/types";

const FRIENDLY_LABELS: Record<string, string> = {
  search_restaurants: "Searching restaurants",
  get_menu: "Inspecting menu & safety tags",
  add_to_cart: "Validating & adding to cart",
  view_cart: "Checking cart",
  preview_order: "Preparing order preview",
  place_order: "Verifying confirmation & placing order",
  track_order: "Checking live order status",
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
          <Wrench className="h-3.5 w-3.5 text-brand" />
          MCP trace · {tools.length} tool call{tools.length > 1 ? "s" : ""}
          {hasError ? (
            <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
              Guardrail active
            </span>
          ) : (
            <span className="ml-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
              Verified
            </span>
          )}
        </span>
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
      </button>

      {open && (
        <div className="divide-y divide-line border-t border-line px-3 py-1">
          {tools.map((t, idx) => (
            <div key={`${t.tool}-${idx}`} className="flex items-start justify-between gap-3 py-2">
              <div className="flex items-start gap-2">
                {t.status === "ok" ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                ) : (
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                )}
                <div>
                  <p className="font-medium text-ink">
                    {FRIENDLY_LABELS[t.tool] || t.tool}
                    <code className="ml-1.5 rounded bg-surface px-1 py-0.5 text-[10px] font-normal text-ink-subtle border border-line">
                      {t.tool}
                    </code>
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-muted">{t.summary}</p>
                </div>
              </div>
              <span className="shrink-0 text-[10px] text-ink-subtle">{t.duration_ms}ms</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
