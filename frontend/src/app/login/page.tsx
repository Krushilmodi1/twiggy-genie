"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ChefHat, Eye, EyeOff, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(email.trim(), password);
      setSession(res.token, res.user);
      router.push("/app");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not log in. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const fillDemoAccount = () => {
    setEmail("demo@twiggygenie.app");
    setPassword("DemoUser@2026");
    setError(null);
  };

  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-12">
      {/* Left editorial food visual */}
      <div className="relative hidden overflow-hidden bg-ink lg:col-span-5 lg:flex lg:flex-col lg:justify-between lg:p-10">
        <img
          src="/images/north-indian.jpg"
          alt="Rich paneer butter masala, dal makhani and garlic naan"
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
            Safe food ordering across 120 kitchens, synced with any AI assistant.
          </h2>
          <div className="space-y-2.5 text-sm text-stone-200">
            <p className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              Automatic Veg, Jain, Egg & allergen protection
            </p>
            <p className="flex items-center gap-2">
              <Lock className="h-4 w-4 shrink-0 text-amber-300" />
              Nothing is placed without your explicit confirmation
            </p>
          </div>
        </div>
      </div>

      {/* Right form */}
      <div className="flex flex-col items-center justify-center px-4 py-12 sm:px-6 lg:col-span-7">
        <Link href="/" className="mb-8 inline-flex items-center gap-2.5 lg:hidden">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-white">
            <ChefHat className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-bold text-ink">
            Twiggy <span className="text-brand">Genie</span>
          </span>
        </Link>

        <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-7 shadow-card sm:p-8">
          <h1 className="font-display text-2xl font-extrabold text-ink">Welcome back</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Log in to access your saved diet profile, live cart, and Genie chat history.
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/10"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-ink">Password</label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-line-strong bg-surface px-3.5 py-2.5 pr-10 text-sm text-ink outline-none transition placeholder:text-ink-subtle focus:border-brand focus:ring-2 focus:ring-brand/10"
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

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-brand-hover disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Log in"}
            </button>
          </form>

          {/* Public Reviewer Demo Account helper */}
          <div className="mt-5 rounded-2xl border border-line bg-canvas p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1 text-xs font-bold text-ink">
                  <Sparkles className="h-3.5 w-3.5 text-brand" />
                  Reviewer Demo Account
                </p>
                <p className="mt-0.5 truncate text-[11px] text-ink-muted">
                  Bengaluru · Vegetarian · Peanut-free · ₹500
                </p>
              </div>
              <button
                type="button"
                onClick={fillDemoAccount}
                className="shrink-0 rounded-lg border border-brand-border bg-brand-soft px-3 py-1.5 text-[11px] font-bold text-brand transition hover:bg-brand hover:text-white"
              >
                Fill login
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-ink-muted">
            New to Twiggy Genie?{" "}
            <Link href="/register" className="font-semibold text-brand hover:text-brand-hover">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
