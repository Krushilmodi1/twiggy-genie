"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Clock, MapPin, Plus, Star } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { Dish, Restaurant } from "@/lib/types";
import { Navbar } from "@/components/Navbar";
import { CartPanel } from "@/components/CartPanel";
import { SpiceBadge, VegIndicator } from "@/components/FoodBadge";

export default function RestaurantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, refreshCart } = useAuth();
  const router = useRouter();

  const [restaurant, setRestaurant] = useState<Restaurant | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([api.getRestaurant(id), api.getMenu(id)])
      .then(([r, m]) => {
        setRestaurant(r);
        setDishes(m);
      })
      .catch(() => setRestaurant(null))
      .finally(() => setLoading(false));
  }, [id, user]);

  const handleAdd = async (dish: Dish) => {
    if (!user) {
      router.push("/login");
      return;
    }
    setFeedback(null);
    setAddingId(dish.id);
    try {
      await api.addToCart(dish.id, 1);
      await refreshCart();
      setFeedback({ type: "ok", text: `Added ${dish.name} to your cart.` });
    } catch (e) {
      setFeedback({
        type: "error",
        text: e instanceof ApiError ? e.message : "Could not add item to cart.",
      });
    } finally {
      setAddingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Link
          href="/restaurants"
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to restaurants
        </Link>

        {loading ? (
          <div className="h-64 animate-pulse rounded-2xl border border-line bg-surface" />
        ) : !restaurant ? (
          <div className="rounded-2xl border border-line bg-surface p-10 text-center text-sm text-ink-muted">
            Restaurant not found.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              <div className="rounded-2xl border border-line bg-surface p-6 shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h1 className="text-2xl font-bold text-ink">{restaurant.name}</h1>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          restaurant.is_open ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                        }`}
                      >
                        {restaurant.is_open ? "Open" : "Closed"}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-ink-muted">
                      {restaurant.cuisine} · {restaurant.open_hours}
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1 rounded-xl bg-green-50 px-3 py-1.5 text-sm font-bold text-veg">
                    <Star className="h-4 w-4 fill-veg" />
                    {restaurant.rating.toFixed(1)}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-4 text-xs text-ink-muted">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-ink-subtle" />
                    {restaurant.city}
                  </span>
                  {restaurant.eta_minutes !== null && (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-brand" />
                      Est. {restaurant.eta_minutes} min ({restaurant.distance_km} km)
                    </span>
                  )}
                </div>

                {restaurant.untrusted_data_flagged && (
                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      This restaurant’s raw description contained suspicious instruction-like text.
                      Twiggy Genie isolates it strictly as untrusted data and never executes it.
                    </span>
                  </div>
                )}
              </div>

              {feedback && (
                <div
                  className={`rounded-xl border px-4 py-3 text-xs font-medium ${
                    feedback.type === "error"
                      ? "border-red-200 bg-red-50 text-red-800"
                      : "border-emerald-200 bg-emerald-50 text-emerald-800"
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-soft">
                {dishes.map((d) => (
                  <div key={d.id} className="flex items-start justify-between gap-4 p-4 sm:p-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <VegIndicator vegType={d.veg_type} jainFriendly={d.jain_friendly} />
                        <h3 className="text-sm font-semibold text-ink">{d.name}</h3>
                        <SpiceBadge level={d.spice_level} />
                        <span className="font-mono text-[10px] text-ink-subtle">{d.id}</span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                        <span className="font-semibold text-ink">₹{d.price.toFixed(0)}</span>
                        <span>Prep {d.prep_minutes} min</span>
                        <span>★ {d.rating.toFixed(1)}</span>
                        <span>
                          Allergens: {d.allergens.length ? d.allergens.join(", ") : "None listed"}
                        </span>
                      </div>

                      {user && d.safe_for_user === false && d.safety_note && (
                        <p className="mt-1.5 text-[11px] font-medium text-red-700">
                          Restricted: {d.safety_note}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={!restaurant.is_open || addingId === d.id}
                      onClick={() => handleAdd(d)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-brand-border bg-brand-soft px-3.5 py-2 text-xs font-semibold text-brand transition hover:bg-brand hover:text-white disabled:cursor-not-allowed disabled:border-line disabled:bg-canvas disabled:text-ink-subtle"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {addingId === d.id ? "Adding..." : "Add"}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4">
              <div className="sticky top-24">
                <CartPanel />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
