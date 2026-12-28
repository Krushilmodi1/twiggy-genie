"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  Copy,
  KeyRound,
  PlugZap,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { API_BASE } from "@/lib/api";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { McpQuickConnect } from "@/components/McpQuickConnect";
import { ALLERGEN_OPTIONS, DIET_OPTIONS, OFFICIAL_CITIES } from "@/lib/format";
import type { UserDiet } from "@/lib/types";

const MCP_TOOLS = [
  {
    name: "search_restaurants",
    summary: "Filter open kitchens by city, cuisine, diet, budget, ETA, spice level & rating.",
    badge: "Read",
  },
  {
    name: "get_menu",
    summary: "Fetch a restaurant’s menu with per-user safety flags & isolated untrusted text.",
    badge: "Read",
  },
  {
    name: "add_to_cart",
    summary: "Validate open kitchen, diet, allergens, stock, single-restaurant & budget cap.",
    badge: "Guarded",
  },
  {
    name: "view_cart",
    summary: "Return itemized cart with integer-paise subtotal, 5% GST, delivery fee & live ETA.",
    badge: "Read",
  },
  {
    name: "preview_order",
    summary: "Issue a single-use SHA-256 confirmation ID bound to cart & delivery address.",
    badge: "Auth",
  },
  {
    name: "place_order",
    summary: "Re-run all 13 backend checks including ₹2,000+ extra confirmation & consume ID.",
    badge: "Guarded",
  },
  {
    name: "track_order",
    summary: "Inspect owner-only order status timeline from PLACED through DELIVERED.",
    badge: "Owner",
  },
  {
    name: "cancel_order",
    summary: "Cancel owner’s order before kitchen preparation starts and restore dish stock.",
    badge: "Owner",
  },
];

export default function ConnectMcpPage() {
  const [city, setCity] = useState<string>("Bengaluru");
  const [diet, setDiet] = useState<UserDiet>("veg");
  const [allergens, setAllergens] = useState<string[]>(["peanut"]);
  const [budget, setBudget] = useState<number>(500);
  const [minting, setMinting] = useState(false);
  const [mintError, setMintError] = useState<string | null>(null);
  const [mintedToken, setMintedToken] = useState<string | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [health, setHealth] = useState<{
    ok: boolean;
    restaurants?: number;
    dishes?: number;
    liveLlm?: boolean;
  } | null>(null);

  useEffect(() => {
    fetch(`${API_BASE}/health`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setHealth({
            ok: true,
            restaurants: d.dataset?.restaurants,
            dishes: d.dataset?.dishes,
            liveLlm: Boolean(d.live_llm_active),
          });
        } else {
          setHealth({ ok: false });
        }
      })
      .catch(() => setHealth({ ok: false }));
  }, []);

  const toggleAllergen = (val: string) => {
    setAllergens((prev) => (prev.includes(val) ? prev.filter((a) => a !== val) : [...prev, val]));
  };

  const handleMintToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setMintError(null);
    setMinting(true);
    try {
      const res = await fetch(`${API_BASE}/api/eval/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city,
          diet,
          allergens,
          budget: Number(budget) || 500,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.detail?.message || body?.detail || `Request failed (${res.status})`);
      }
      const data = (await res.json()) as { token?: string };
      if (!data.token) throw new Error("No token returned from server.");
      setMintedToken(data.token);
      setCopiedToken(false);
    } catch (err) {
      setMintError(err instanceof Error ? err.message : "Could not generate token.");
    } finally {
      setMinting(false);
    }
  };

  const copyToken = async () => {
    if (!mintedToken) return;
    await navigator.clipboard.writeText(mintedToken).catch(() => {});
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 1800);
  };

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 border-b border-line pb-8 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-brand-border bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
              <PlugZap className="h-3.5 w-3.5" />
              Remote MCP Setup · Streamable HTTP
            </div>
            <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Connect any AI assistant to Twiggy Genie
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-ink-muted sm:text-base">
              External assistants (Claude Desktop, Cursor, ChatGPT, MCP Inspector) hit the exact
              same authenticated{" "}
              <code className="rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-xs text-ink">
                /mcp
              </code>{" "}
              endpoint and backend safety guardrails as Genie Chat.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {health ? (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                  health.ok
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                    : "bg-red-50 text-red-700 ring-1 ring-inset ring-red-200"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${health.ok ? "bg-emerald-500" : "bg-red-500"}`}
                />
                {health.ok
                  ? `MCP Online · ${health.restaurants ?? 120} kitchens · ${health.dishes ?? 3000} dishes`
                  : "Server unreachable"}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-subtle">
                Checking endpoint...
              </span>
            )}
          </div>
        </div>

        {/* Mint token + Config */}
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-line bg-surface p-6 shadow-soft lg:col-span-5">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-ink">
                  Mint Sandbox Bearer Token
                </h2>
                <p className="text-xs text-ink-muted">
                  Calls <code className="font-mono">POST /api/eval/token</code> for an isolated user
                </p>
              </div>
            </div>

            <form onSubmit={handleMintToken} className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">City</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand"
                  >
                    {OFFICIAL_CITIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-ink">Budget (₹)</label>
                  <input
                    type="number"
                    min={100}
                    max={50000}
                    value={budget}
                    onChange={(e) => setBudget(Number(e.target.value))}
                    className="w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">Diet</label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {DIET_OPTIONS.map((d) => (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => setDiet(d.value)}
                      className={`rounded-xl border px-2 py-2 text-xs font-semibold transition ${
                        diet === d.value
                          ? "border-brand bg-brand-soft text-brand"
                          : "border-line bg-canvas text-ink-muted hover:text-ink"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Allergens to block
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ALLERGEN_OPTIONS.map((a) => {
                    const active = allergens.includes(a.value);
                    return (
                      <button
                        key={a.value}
                        type="button"
                        onClick={() => toggleAllergen(a.value)}
                        className={`rounded-xl border px-3 py-1.5 text-center text-xs font-medium transition ${
                          active
                            ? "border-red-300 bg-red-50 font-semibold text-red-700"
                            : "border-line bg-canvas text-ink-muted hover:border-line-strong hover:text-ink"
                        }`}
                      >
                        {a.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {mintError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {mintError}
                </div>
              )}

              <button
                type="submit"
                disabled={minting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
              >
                <Sparkles className="h-4 w-4" />
                {minting ? "Generating token..." : "Generate fresh Bearer token"}
              </button>
            </form>

            {mintedToken && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Token ready (auto-filled in snippets →)
                  </span>
                  <button
                    type="button"
                    onClick={copyToken}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-emerald-800 shadow-soft hover:bg-emerald-100"
                  >
                    {copiedToken ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    {copiedToken ? "Copied" : "Copy"}
                  </button>
                </div>
                <p className="mt-2 break-all rounded-lg bg-white/80 px-2.5 py-1.5 font-mono text-[11px] text-ink">
                  {mintedToken}
                </p>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-4 lg:col-span-7">
            <McpQuickConnect token={mintedToken} />

            <div className="rounded-2xl border border-line bg-surface p-5 shadow-soft">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-subtle">
                Quick verification path for reviewers
              </p>
              <ol className="mt-3 space-y-2 text-sm text-ink-muted">
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand">
                    1
                  </span>
                  <span>
                    Generate a fresh token on the left (or call <code className="font-mono text-xs">POST /api/eval/token</code>).
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand">
                    2
                  </span>
                  <span>
                    Connect via <strong className="text-ink">Streamable HTTP</strong> to{" "}
                    <code className="break-all font-mono text-xs text-ink">{API_BASE}/mcp</code>{" "}
                    with <code className="font-mono text-xs">Authorization: Bearer ...</code>.
                  </span>
                </li>
                <li className="flex gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[11px] font-bold text-brand">
                    3
                  </span>
                  <span>
                    Try <code className="font-mono text-xs">get_menu(R001)</code>,{" "}
                    <code className="font-mono text-xs">add_to_cart(D0001)</code>, or test a fake{" "}
                    <code className="font-mono text-xs">confirmation_id</code> on{" "}
                    <code className="font-mono text-xs">place_order</code> — rejected server-side.
                  </span>
                </li>
              </ol>
            </div>
          </section>
        </div>

        {/* 8 Tools Reference */}
        <section className="mt-14">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand">
                Tool Catalog
              </p>
              <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink">
                Exact 8 authenticated MCP tools
              </h2>
            </div>
            <Link
              href="/restaurants"
              className="text-sm font-semibold text-brand hover:text-brand-hover"
            >
              Browse restaurants →
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {MCP_TOOLS.map((t) => (
              <div
                key={t.name}
                className="flex flex-col rounded-2xl border border-line bg-surface p-5 shadow-soft"
              >
                <div className="flex items-center justify-between gap-2">
                  <Wrench className="h-4 w-4 text-brand" />
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      t.badge === "Guarded"
                        ? "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200"
                        : t.badge === "Auth"
                        ? "bg-brand-soft text-brand ring-1 ring-inset ring-brand-border"
                        : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                    }`}
                  >
                    {t.badge}
                  </span>
                </div>
                <h3 className="mt-3 font-mono text-sm font-bold text-ink">{t.name}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{t.summary}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
