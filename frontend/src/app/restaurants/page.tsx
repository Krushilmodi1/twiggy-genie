"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Clock, MapPin, Search, ShieldAlert, Star } from "lucide-react";
import { api } from "@/lib/api";
import type { Restaurant } from "@/lib/types";
import { Navbar } from "@/components/Navbar";

const CITIES = ["", "Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"];
const CUISINES = [
  "",
  "South Indian",
  "North Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Healthy",
  "Seafood",
  "Desserts",
];

function RestaurantsContent() {
  const searchParams = useSearchParams();
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [city, setCity] = useState(searchParams.get("city") || "");
  const [cuisine, setCuisine] = useState(searchParams.get("cuisine") || "");
  const [diet, setDiet] = useState("");
  const [q, setQ] = useState("");
  const [openOnly, setOpenOnly] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listRestaurants({
        city: city || undefined,
        cuisine: cuisine || undefined,
        diet: diet || undefined,
        q: q.trim() || undefined,
        open_only: openOnly || undefined,
        limit: 120,
      });
      setRestaurants(data);
    } catch {
      setRestaurants([]);
    } finally {
      setLoading(false);
    }
  }, [city, cuisine, diet, q, openOnly]);

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [load]);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Explore Restaurants</h1>
        <p className="mt-1 text-sm text-ink-muted">
          120 restaurants seeded from the official dataset with live distance-based ETAs.
        </p>
      </div>

      {/* Filters */}
      <div className="mb-6 grid gap-3 rounded-2xl border border-line bg-surface p-4 shadow-soft sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search restaurants or dishes..."
            className="w-full rounded-xl border border-line bg-canvas py-2 pl-9 pr-3 text-sm outline-none focus:border-brand focus:bg-surface"
          />
        </div>

        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-brand"
        >
          {CITIES.map((c) => (
            <option key={c || "all"} value={c}>{c || "All cities"}</option>
          ))}
        </select>

        <select
          value={cuisine}
          onChange={(e) => setCuisine(e.target.value)}
          className="rounded-xl border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-brand"
        >
          {CUISINES.map((c) => (
            <option key={c || "all"} value={c}>{c || "All cuisines"}</option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <select
            value={diet}
            onChange={(e) => setDiet(e.target.value)}
            className="flex-1 rounded-xl border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-brand"
          >
            <option value="">Any diet</option>
            <option value="veg">Veg</option>
            <option value="jain">Jain</option>
            <option value="eggetarian">Eggetarian</option>
          </select>
          <label className="flex cursor-pointer items-center gap-1.5 whitespace-nowrap text-xs font-medium text-ink-muted">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => setOpenOnly(e.target.checked)}
              className="accent-brand"
            />
            Open
          </label>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl border border-line bg-surface" />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-12 text-center">
          <p className="text-sm font-semibold text-ink">No restaurants match your filters</p>
          <p className="mt-1 text-xs text-ink-muted">Try clearing a filter or searching another city.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((r) => (
            <Link
              key={r.id}
              href={`/restaurants/${r.id}`}
              className="group flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 shadow-soft transition hover:border-brand-border hover:shadow-card"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-ink group-hover:text-brand">
                      {r.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      {r.cuisine} · {"₹".repeat(r.price_band)}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-green-50 px-2 py-1 text-xs font-semibold text-veg">
                    <Star className="h-3 w-3 fill-veg" />
                    {r.rating.toFixed(1)}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-ink-subtle" />
                    {r.city}
                  </span>
                  {r.eta_minutes !== null && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-brand" />
                      {r.eta_minutes} min
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      r.is_open ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                    }`}
                  >
                    {r.is_open ? "Open" : "Closed"}
                  </span>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[11px] text-ink-subtle">
                <span>
                  {r.matching_dish_count ?? 25} dishes · avg ₹{Math.round(r.avg_price || 250)}
                </span>
                {r.untrusted_data_flagged ? (
                  <span
                    title="Untrusted description flagged & isolated from agent instructions"
                    className="inline-flex items-center gap-1 text-amber-700"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Sandboxed text
                  </span>
                ) : (
                  <span className="font-mono">{r.id}</span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}

export default function RestaurantsPage() {
  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <Suspense fallback={<div className="p-8 text-center text-sm text-ink-muted">Loading...</div>}>
        <RestaurantsContent />
      </Suspense>
    </div>
  );
}
