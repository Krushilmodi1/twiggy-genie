"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ChefHat, Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { UserDiet } from "@/lib/types";
import { ALLERGEN_OPTIONS, DIET_OPTIONS, OFFICIAL_CITIES } from "@/lib/format";

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [city, setCity] = useState<string>("Bengaluru");
  const [address, setAddress] = useState("");
  const [diet, setDiet] = useState<UserDiet>("veg");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [budget, setBudget] = useState(500);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleAllergen = (val: string) => {
    setAllergens((prev) => (prev.includes(val) ? prev.filter((x) => x !== val) : [...prev, val]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setLoading(true);
    try {
      const res = await api.register({
        name: name.trim(),
        email: email.trim(),
        password,
        city,
        address: address.trim() || `${city} City Center`,
        diet,
        allergens,
        default_budget: Number(budget) || 500,
      });
      setSession(res.token, res.user);
      router.push("/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-12">
      {/* Left editorial food visual */}
      <div className="relative hidden overflow-hidden bg-ink lg:col-span-5 lg:flex lg:flex-col lg:justify-between lg:p-10">
        <img
          src="/images/biryani.jpg"
          alt="Steaming aromatic saffron Hyderabadi biryani in a clay handi"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-ink/60" />

        <Link href="/" className="relative z-10 inline-flex items-center gap-2.5 text-white">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand shadow-soft">
            <ChefHat className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight">
            Twiggy <span className="text-amber-300">Genie</span>
          </span>
        </Link>

        <div className="relative z-10 space-y-5 text-white">
          <h2 className="font-display text-3xl font-extrabold leading-tight">
            Set your dietary guardrails once. Every order respects them automatically.
          </h2>
          <div className="space-y-2.5 text-sm text-stone-200">
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              Strict Veg, Jain, Egg & 7+ allergen rules
            </p>
            <p className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0 text-amber-300" />
              Hard budget cap & double confirmation above ₹2,000
            </p>
          </div>
        </div>
      </div>

      {/* Right form */}
      <div className="flex flex-col items-center justify-center px-4 py-10 sm:px-6 lg:col-span-7">
        <Link href="/" className="mb-6 inline-flex items-center gap-2.5 lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
            <ChefHat className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-bold text-ink">
            Twiggy <span className="text-brand">Genie</span>
          </span>
        </Link>

        <div className="w-full max-w-lg rounded-3xl border border-line bg-surface p-7 shadow-card sm:p-8">
          <h1 className="font-display text-2xl font-extrabold text-ink">Create your account</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Your dietary and allergen profile is enforced automatically on every order.
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">Full name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/10"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">City</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full rounded-xl border border-line-strong bg-surface px-3 py-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
                >
                  {OFFICIAL_CITIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@example.com"
                className="w-full rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">Password</label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 pr-10 text-sm text-ink outline-none placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-subtle hover:text-ink"
                  aria-label="Toggle password visibility"
                >
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Delivery address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Indiranagar 100ft Rd"
                  className="w-full rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink outline-none placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/10"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink">
                  Default budget (₹)
                </label>
                <input
                  type="number"
                  min={50}
                  max={50000}
                  value={budget}
                  onChange={(e) => setBudget(Number(e.target.value))}
                  className="w-full rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brand focus:ring-2 focus:ring-brand/10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Dietary preference
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {DIET_OPTIONS.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => setDiet(d.value)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      diet === d.value
                        ? "border-brand bg-brand-soft text-brand shadow-soft"
                        : "border-line bg-canvas text-ink-muted hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">
                Allergens to avoid <span className="font-normal text-ink-subtle">(optional)</span>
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

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-brand-hover disabled:opacity-60"
            >
              {loading ? "Creating account..." : "Create account & start ordering"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-ink-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-brand hover:text-brand-hover">
              Log in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
