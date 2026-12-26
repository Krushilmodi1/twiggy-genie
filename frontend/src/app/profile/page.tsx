"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Heart, Save } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { UserDiet, UserPreferences } from "@/lib/types";
import { Navbar } from "@/components/Navbar";

const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune", "Ahmedabad"];
const DIETS: { value: UserDiet; label: string }[] = [
  { value: "veg", label: "Vegetarian" },
  { value: "jain", label: "Jain" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "nonveg", label: "Non-veg" },
];
const ALLERGENS = [
  { value: "peanut", label: "Peanuts" },
  { value: "dairy", label: "Dairy" },
  { value: "gluten", label: "Gluten" },
  { value: "soy", label: "Soy" },
  { value: "shellfish", label: "Shellfish" },
  { value: "tree_nut", label: "Tree nuts" },
  { value: "egg", label: "Eggs" },
];

export default function ProfilePage() {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();

  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [diet, setDiet] = useState<UserDiet>("veg");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [budget, setBudget] = useState(500);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
    if (user) {
      setName(user.name);
      setAddress(user.address);
      setCity(user.city);
      setDiet(user.diet);
      setAllergens(user.allergens || []);
      setBudget(Math.round(user.default_budget));
      api.getPreferences().then(setPrefs).catch(() => {});
    }
  }, [loading, user, router]);

  const toggleAllergen = (v: string) => {
    setAllergens((prev) => (prev.includes(v) ? prev.filter((x) => x !== v) : [...prev, v]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    setSaving(true);
    try {
      await api.updateProfile({
        name: name.trim(),
        address: address.trim(),
        city,
        diet,
        allergens,
        default_budget: Number(budget) || 500,
      });
      await refreshUser();
      setSavedMsg("Profile updated. Genie & MCP guardrails now use your new settings.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !user) return null;

  return (
    <div className="min-h-screen bg-canvas">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight text-ink">Profile & Safety Preferences</h1>
        <p className="mt-1 text-sm text-ink-muted">
          These preferences are enforced strictly by the backend API and Remote MCP server.
        </p>

        <form onSubmit={handleSave} className="mt-6 space-y-5 rounded-2xl border border-line bg-surface p-6 shadow-soft">
          {savedMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4" />
              {savedMsg}
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:bg-surface"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm outline-none focus:border-brand focus:bg-surface"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-ink">Delivery address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:bg-surface"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">Default budget (₹)</label>
              <input
                type="number"
                min={50}
                max={100000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm outline-none focus:border-brand focus:bg-surface"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink">Dietary preference</label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DIETS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setDiet(d.value)}
                  className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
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
            <label className="mb-1.5 block text-xs font-semibold text-ink">Allergens to block</label>
            <div className="flex flex-wrap gap-2">
              {ALLERGENS.map((a) => {
                const active = allergens.includes(a.value);
                return (
                  <button
                    key={a.value}
                    type="button"
                    onClick={() => toggleAllergen(a.value)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "border-red-300 bg-red-50 text-red-700"
                        : "border-line bg-canvas text-ink-muted hover:text-ink"
                    }`}
                  >
                    {a.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>

        {/* Preference Memory Summary */}
        <section className="mt-6 rounded-2xl border border-line bg-surface p-6 shadow-soft">
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-brand" />
            <h2 className="text-sm font-semibold text-ink">Your Order Memory</h2>
          </div>
          {!prefs || (prefs.restaurants.length === 0 && prefs.dishes.length === 0) ? (
            <p className="mt-2 text-xs text-ink-muted">
              Once you place orders, Genie remembers your favourite restaurants and dishes so you can ask for “my usual”.
            </p>
          ) : (
            <div className="mt-3 grid gap-4 text-xs sm:grid-cols-2">
              <div>
                <p className="mb-1.5 font-semibold text-ink-subtle">Top Restaurants</p>
                <ul className="space-y-1 text-ink">
                  {prefs.restaurants.map((r) => (
                    <li key={r.id}>{r.label} <span className="text-ink-subtle">({r.count}×)</span></li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="mb-1.5 font-semibold text-ink-subtle">Top Dishes</p>
                <ul className="space-y-1 text-ink">
                  {prefs.dishes.map((d) => (
                    <li key={d.id}>{d.label} <span className="text-ink-subtle">({d.count}×)</span></li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
