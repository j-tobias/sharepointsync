"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutList, Rss, Settings, Workflow } from "lucide-react";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/", label: "Feed", icon: LayoutList },
  { href: "/sources", label: "Sources", icon: Rss },
  { href: "/pipelines", label: "Pipelines", icon: Workflow },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Header() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4">
        <span className="font-semibold tracking-tight">LocalFeed</span>
        <nav className="flex gap-1">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-muted",
                pathname === href ? "bg-muted font-medium" : "text-muted-foreground"
              )}
            >
              <Icon size={15} />
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
