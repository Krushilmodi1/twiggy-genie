import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

export const metadata: Metadata = {
  title: "Twiggy Genie — AI-Powered Food Ordering",
  description:
    "Order food naturally with Genie across 120 restaurants and 3,000 dishes in 6 Indian cities — with built-in dietary, allergen, budget, and confirmation checks.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-canvas text-ink antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
