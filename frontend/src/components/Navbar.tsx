"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChefHat,
  Compass,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  PlugZap,
  User,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { formatDiet } from "@/lib/format";

export function Navbar() {
  const { user, cart, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [guestMenuOpen, setGuestMenuOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const navLinks = [
    { href: "/app", label: "Genie", icon: MessageSquare },
    { href: "/restaurants", label: "Explore", icon: Compass },
    { href: "/orders", label: "Orders", icon: Package },
    { href: "/connect", label: "Connect AI", icon: PlugZap },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link
          href={user ? "/app" : "/"}
          className="group flex shrink-0 items-center gap-2.5 whitespace-nowrap"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand text-white shadow-soft transition group-hover:bg-brand-hover">
            <ChefHat className="h-5 w-5" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="font-display text-[17px] font-bold tracking-tight text-ink">
              Twiggy <span className="text-brand">Genie</span>
            </span>
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-subtle sm:block">
              Safe AI Ordering
            </span>
          </div>
        </Link>

        {user ? (
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <nav className="hidden items-center gap-1 lg:flex">
              {navLinks.map(({ href, label, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-brand-soft text-brand"
                        : "text-ink-muted hover:bg-canvas hover:text-ink"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                    {href === "/app" && cart && cart.item_count > 0 && (
                      <span className="ml-0.5 rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                        {cart.item_count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="ml-1 flex items-center gap-2 border-l border-line pl-2.5 sm:ml-2 sm:pl-3">
              <div className="hidden text-right sm:block">
                <p className="whitespace-nowrap text-xs font-semibold text-ink">{user.name}</p>
                <p className="whitespace-nowrap text-[11px] text-ink-subtle">
                  {user.city} · {formatDiet(user.diet)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-line text-ink-muted transition hover:border-line-strong hover:bg-canvas hover:text-ink"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <nav className="hidden items-center gap-1 md:flex">
              <Link
                href="/restaurants"
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                  pathname.startsWith("/restaurants")
                    ? "bg-brand-soft text-brand"
                    : "text-ink-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                Explore Menus
              </Link>
              <Link
                href="/connect"
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition ${
                  pathname.startsWith("/connect")
                    ? "bg-brand-soft text-brand"
                    : "text-ink-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                <PlugZap className="h-3.5 w-3.5" />
                Connect AI
              </Link>
            </nav>
            <Link
              href="/login"
              className="whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium text-ink transition hover:bg-canvas sm:px-3.5"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="whitespace-nowrap rounded-lg bg-brand px-3 py-2 text-sm font-semibold text-white shadow-soft transition hover:bg-brand-hover sm:px-4"
            >
              <span className="sm:hidden">Join</span>
              <span className="hidden sm:inline">Start ordering</span>
            </Link>
            <button
              type="button"
              onClick={() => setGuestMenuOpen((o) => !o)}
              aria-label={guestMenuOpen ? "Close menu" : "Open menu"}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line text-ink-muted transition hover:bg-canvas hover:text-ink md:hidden"
            >
              {guestMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        )}
      </div>

      {/* Mobile guest dropdown menu */}
      {!user && guestMenuOpen && (
        <div className="border-t border-line bg-surface px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <Link
              href="/restaurants"
              onClick={() => setGuestMenuOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-canvas"
            >
              <Compass className="h-4 w-4 text-brand" />
              Explore Menus
            </Link>
            <Link
              href="/connect"
              onClick={() => setGuestMenuOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-canvas"
            >
              <PlugZap className="h-4 w-4 text-brand" />
              Connect AI (MCP)
            </Link>
            <Link
              href="/register"
              onClick={() => setGuestMenuOpen(false)}
              className="mt-1 flex items-center justify-center rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white"
            >
              Start ordering with Genie
            </Link>
          </div>
        </div>
      )}

      {/* Mobile bottom-style sub-nav for logged-in users */}
      {user && (
        <nav className="flex items-center justify-around border-t border-line bg-surface px-1 py-1.5 lg:hidden">
          {navLinks.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`relative flex flex-col items-center gap-0.5 whitespace-nowrap rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
                  active ? "text-brand" : "text-ink-muted"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
                {href === "/app" && cart && cart.item_count > 0 && (
                  <span className="absolute right-0.5 top-0 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-brand px-1 text-[9px] font-bold text-white">
                    {cart.item_count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
