"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { ragClient } from "@/lib/rag-client";
import { theme } from "@/lib/theme";

const LINKS = [
  { href: "/", label: "Chat" },
  { href: "/documents", label: "Documents" },
  { href: "/settings", label: "Réglages" },
];

export function Sidebar() {
  const pathname = usePathname();
  const [version, setVersion] = useState<string | null>(null);
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    ragClient
      .health()
      .then((health) => {
        setOnline(health.status === "ok");
        setVersion(health.version);
      })
      .catch(() => setOnline(false));
  }, []);

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-edge bg-panel">
      <div className="flex items-center gap-2.5 px-5 py-5">
        <Image src={theme.logoPath} alt="" width={24} height={24} />
        <h1 className="text-lg font-semibold tracking-tight">
          {theme.appName}
        </h1>
      </div>
      <nav className="flex flex-col gap-1 px-3">
        {LINKS.map((link) => {
          const active = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-lg px-3 py-2 text-sm transition-colors ${
                active
                  ? "bg-accent-soft text-ink"
                  : "text-ink-dim hover:bg-panel-hover hover:text-ink"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-auto flex items-center gap-2 px-5 py-4 text-xs text-ink-faint">
        <span
          className={`size-2 rounded-full ${
            online === null ? "bg-warn" : online ? "bg-ok" : "bg-error"
          }`}
        />
        {online === null
          ? "Connexion…"
          : online
            ? `API en ligne${version ? ` · v${version}` : ""}`
            : "API hors ligne"}
      </div>
    </aside>
  );
}
