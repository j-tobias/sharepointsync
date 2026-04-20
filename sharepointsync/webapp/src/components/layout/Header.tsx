"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, RefreshCw, Settings } from "lucide-react";
import { cn } from "@/lib/utils";
import { logout } from "@/lib/api";

const nav = [
  { href: "/relations", label: "Relations", icon: RefreshCw },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Header() {
  const pathname = usePathname();
  const router = useRouter();

  function handleLogout() {
    logout();
    router.push("/login");
  }

  return (
    <header className="sticky top-0 z-50 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4">
        <span className="font-semibold tracking-tight">SharePointSync</span>
        <nav className="flex flex-1 gap-1">
          {nav.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors hover:bg-muted",
                pathname.startsWith(href) ? "bg-muted font-medium" : "text-muted-foreground"
              )}
            >
              <Icon size={15} />
              {label}
            </Link>
          ))}
        </nav>
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted"
          title="Logout"
        >
          <LogOut size={15} />
        </button>
      </div>
    </header>
  );
}
