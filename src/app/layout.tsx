import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";

import { Sidebar } from "@/components/sidebar";
import { theme } from "@/lib/theme";

import "./globals.css";

export const metadata: Metadata = {
  title: theme.appName,
  description: theme.description,
};

const brandVariables = {
  "--color-accent": theme.colors.accent,
  "--color-accent-soft": theme.colors.accentSoft,
} as CSSProperties;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={theme.locale} style={brandVariables}>
      <body className="antialiased">
        <div className="flex h-dvh">
          <Sidebar />
          <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
        </div>
      </body>
    </html>
  );
}
