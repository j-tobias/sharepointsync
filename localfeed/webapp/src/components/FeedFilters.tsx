"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import type { Source } from "@/lib/types";

const CATEGORIES = [
  "technology", "politics", "science", "business",
  "culture", "sports", "health", "other",
];

interface Props {
  sources: Source[];
}

export function FeedFilters({ sources }: Props) {
  const router = useRouter();
  const sp = useSearchParams();

  const set = useCallback(
    (key: string, value: string | null) => {
      const params = new URLSearchParams(sp.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      params.delete("page");
      router.push(`?${params}`);
    },
    [router, sp]
  );

  const hasFilters =
    sp.has("source_id") || sp.has("category") || sp.has("search") || sp.has("tag");

  return (
    <aside className="w-56 shrink-0 space-y-5">
      <div>
        <Label className="mb-1.5 block text-xs font-medium text-muted-foreground uppercase tracking-wide">Search</Label>
        <Input
          placeholder="Search…"
          defaultValue={sp.get("search") ?? ""}
          onChange={(e) => {
            const v = e.target.value;
            const h = setTimeout(() => set("search", v || null), 300);
            return () => clearTimeout(h);
          }}
        />
      </div>

      <div>
        <Label className="mb-1.5 block text-xs font-medium text-muted-foreground uppercase tracking-wide">Source</Label>
        <Select
          value={sp.get("source_id") ?? "all"}
          onValueChange={(v) => { if (v) set("source_id", v === "all" ? null : v); }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All sources" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sources</SelectItem>
            {sources.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label className="mb-1.5 block text-xs font-medium text-muted-foreground uppercase tracking-wide">Category</Label>
        <Select
          value={sp.get("category") ?? "all"}
          onValueChange={(v) => { if (v) set("category", v === "all" ? null : v); }}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {c.charAt(0).toUpperCase() + c.slice(1)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div>
        <Label className="mb-1.5 block text-xs font-medium text-muted-foreground uppercase tracking-wide">Tag</Label>
        <Input
          placeholder="Filter by tag…"
          defaultValue={sp.get("tag") ?? ""}
          onChange={(e) => set("tag", e.target.value || null)}
        />
      </div>

      {hasFilters && (
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-muted-foreground"
          onClick={() => router.push("/")}
        >
          <X size={13} className="mr-1" />
          Clear filters
        </Button>
      )}
    </aside>
  );
}
