"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SORT_OPTIONS = [
  { value: "collected_at", label: "Date collected" },
  { value: "published_at", label: "Date published" },
  { value: "title", label: "Title" },
  { value: "category", label: "Category" },
];

export function FeedSort() {
  const router = useRouter();
  const sp = useSearchParams();
  const sort: string = sp.get("sort") ?? "collected_at";
  const order: string = sp.get("order") ?? "desc";

  function update(key: string, value: string | null) {
    if (!value) return;
    const params = new URLSearchParams(sp.toString());
    params.set(key, value);
    params.delete("page");
    router.push(`?${params}`);
  }

  return (
    <div className="flex items-center gap-2">
      <Select value={sort} onValueChange={(v) => update("sort", v)}>
        <SelectTrigger className="h-8 w-40 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {SORT_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value} className="text-xs">
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8"
        onClick={() => update("order", order === "desc" ? "asc" : "desc")}
        title={order === "desc" ? "Newest first" : "Oldest first"}
      >
        <ArrowUpDown size={13} className={order === "asc" ? "rotate-180" : ""} />
      </Button>
    </div>
  );
}
