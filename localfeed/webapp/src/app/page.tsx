"use client";

import { Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useFeed } from "@/hooks/useFeed";
import { useSources } from "@/hooks/useSources";
import { FeedItemCard } from "@/components/FeedItemCard";
import { FeedFilters } from "@/components/FeedFilters";
import { FeedSort } from "@/components/FeedSort";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

const LIMIT = 20;

function FeedContent() {
  const sp = useSearchParams();
  const router = useRouter();

  const params = {
    source_id: sp.get("source_id") ?? undefined,
    category: sp.get("category") ?? undefined,
    tag: sp.get("tag") ?? undefined,
    search: sp.get("search") ?? undefined,
    sort: sp.get("sort") ?? "collected_at",
    order: sp.get("order") ?? "desc",
    page: Number(sp.get("page") ?? 1),
    limit: LIMIT,
  };

  const { data: feed, isLoading, error } = useFeed(params);
  const { data: sources = [] } = useSources();

  const sourceMap = Object.fromEntries(sources.map((s) => [s.id, s.name]));
  const totalPages = feed ? Math.ceil(feed.total / LIMIT) : 1;

  function setPage(p: number) {
    const next = new URLSearchParams(sp.toString());
    next.set("page", String(p));
    router.push(`?${next}`);
  }

  return (
    <div className="flex gap-8">
      <FeedFilters sources={sources} />

      <div className="min-w-0 flex-1">
        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {feed ? `${feed.total} items` : ""}
          </p>
          <FeedSort />
        </div>

        {isLoading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-muted-foreground" size={24} />
          </div>
        )}

        {error && (
          <p className="py-10 text-center text-sm text-destructive">
            Could not load feed — is the backend running?
          </p>
        )}

        {feed && feed.items.length === 0 && !isLoading && (
          <p className="py-20 text-center text-sm text-muted-foreground">
            No items yet. Add a source and trigger a collection.
          </p>
        )}

        <div className="space-y-3">
          {feed?.items.map((item) => (
            <FeedItemCard
              key={item.id}
              item={item}
              sourceName={sourceMap[item.source_id]}
            />
          ))}
        </div>

        {feed && totalPages > 1 && (
          <div className="mt-6 flex items-center justify-center gap-3">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(params.page - 1)}
              disabled={params.page <= 1}
            >
              <ChevronLeft size={14} />
            </Button>
            <span className="text-sm text-muted-foreground">
              {params.page} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(params.page + 1)}
              disabled={params.page >= totalPages}
            >
              <ChevronRight size={14} />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function FeedPage() {
  return (
    <Suspense>
      <FeedContent />
    </Suspense>
  );
}
