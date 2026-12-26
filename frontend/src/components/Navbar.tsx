"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChefHat, Compass, LogOut, MessageSquare, Package, User } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export function Navbar() {
  const { user, cart, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const navLinks = [
    { href: "/app", label: "Genie Chat", icon: MessageSquare },
    { href: "/restaurants", label: "Explore", icon: Compass },
    { href: "/orders", label: "Orders", icon: Package },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href={user ? "/app" : "/"} className="flex items-center gap-2.5 group">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white transition group-hover:bg-brand-hover">
            <ChefHat className="h-5 w-5" />
          </div>
          <div className="flex flex-col leading-none">
            <span className="text-[15px] font-bold tracking-tight text-ink">
              Twiggy <span className="text-brand">Genie</span>
            </span>
            <span className="text-[10px] font-medium uppercase tracking-wider text-ink-subtle">
              AI Food Ordering
            </span>
          </div>
        </Link>

        {user ? (
          <div className="flex items-center gap-1 sm:gap-2">
            <nav className="hidden items-center gap-1 md:flex">
              {navLinks.map(({ href, label, icon: Icon }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-brand-soft text-brand"
                        : "text-ink-muted hover:bg-canvas hover:text-ink"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                    {href === "/app" && cart && cart.item_count > 0 && (
                      <span className="ml-0.5 rounded-full bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {cart.item_count}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="ml-2 flex items-center gap-2 border-l border-line pl-3">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold text-ink">{user.name}</p>
                <p className="text-[11px] text-ink-subtle">
                  {user.city} · {user.diet.toUpperCase()}
                </p>
              </div>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-muted transition hover:border-line-strong hover:bg-canvas hover:text-ink"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href="/restaurants"
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-ink-muted transition hover:text-ink sm:inline-block"
            >
              Browse Menus
            </Link>
            <Link
              href="/login"
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-ink transition hover:bg-canvas"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-hover"
            >
              Start ordering
            </Link>
          </div>
        )}
      </div>

      {/* Mobile navigation bar */}
      {user && (
        <nav className="flex items-center justify-around border-t border-line bg-surface py-1.5 md:hidden">
          {navLinks.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-0.5 rounded-lg px-3 py-1 text-[11px] font-medium ${
                  active ? "text-brand" : "text-ink-muted"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Link>
            );
          })}
        </nav>
      )}
    </header>
  );
}
