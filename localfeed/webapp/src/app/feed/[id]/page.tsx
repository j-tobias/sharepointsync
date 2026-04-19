"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { getFeedItem, markRead, getImageUrl } from "@/lib/api";
import type { FeedItem, PipelineOutput } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ExternalLink, CheckCheck, Circle } from "lucide-react";
import { cn } from "@/lib/utils";

const CATEGORY_COLORS: Record<string, string> = {
  technology: "bg-blue-100 text-blue-800",
  politics: "bg-red-100 text-red-800",
  science: "bg-green-100 text-green-800",
  business: "bg-yellow-100 text-yellow-800",
  culture: "bg-purple-100 text-purple-800",
  sports: "bg-orange-100 text-orange-800",
  health: "bg-teal-100 text-teal-800",
  other: "bg-gray-100 text-gray-700",
};

function formatDate(iso: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function PipelineCard({ output }: { output: PipelineOutput }) {
  const { name, summary, category, tags, ...rest } = output;
  const extraKeys = Object.keys(rest).filter((k) => rest[k] !== "" && rest[k] !== null && rest[k] !== undefined);
  const hasStructured = summary || (category && category !== "other") || (tags && tags.length > 0) || extraKeys.length > 0;

  return (
    <div className="rounded-lg border p-4 space-y-3">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{name}</p>
      {hasStructured ? (
        <>
          {summary && <p className="text-sm leading-relaxed">{summary}</p>}
          {(category || (tags && tags.length > 0)) && (
            <div className="flex flex-wrap gap-2">
              {category && category !== "other" && (
                <Badge variant="outline" className={cn("text-xs", CATEGORY_COLORS[category] ?? CATEGORY_COLORS.other)}>
                  {category}
                </Badge>
              )}
              {tags?.map((t) => (
                <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>
              ))}
            </div>
          )}
          {extraKeys.length > 0 && (
            <dl className="space-y-1 text-xs text-muted-foreground">
              {extraKeys.map((k) => (
                <div key={k} className="flex gap-2">
                  <dt className="font-medium capitalize">{k}:</dt>
                  <dd>{String(rest[k])}</dd>
                </div>
              ))}
            </dl>
          )}
        </>
      ) : (
        <pre className="text-xs text-muted-foreground overflow-x-auto whitespace-pre-wrap break-words">
          {JSON.stringify(rest, null, 2)}
        </pre>
      )}
    </div>
  );
}

export default function FeedItemDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [item, setItem] = useState<FeedItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [readLoading, setReadLoading] = useState(false);

  useEffect(() => {
    getFeedItem(id)
      .then(setItem)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : "Failed to load"));
  }, [id]);

  async function toggleRead() {
    if (!item) return;
    setReadLoading(true);
    try {
      const updated = await markRead(item.id, !item.is_read);
      setItem(updated);
    } finally {
      setReadLoading(false);
    }
  }

  if (error) {
    return (
      <div className="py-20 text-center text-sm text-destructive">{error}</div>
    );
  }

  if (!item) {
    return <div className="py-20 text-center text-sm text-muted-foreground">Loading…</div>;
  }

  const imgSrc = getImageUrl(item.image_path) ?? item.image_url;
  const pipelineEntries = Object.entries(item.pipeline_outputs ?? {});

  return (
    <div className="max-w-3xl space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground shrink-0"
          >
            <ChevronLeft size={15} />
            Feed
          </Link>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {item.url && (
            <a href={item.url} target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="sm">
                <ExternalLink size={13} className="mr-1" />
                Open source
              </Button>
            </a>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={toggleRead}
            disabled={readLoading}
          >
            {item.is_read
              ? <><CheckCheck size={13} className="mr-1 text-green-600" />Mark unread</>
              : <><Circle size={13} className="mr-1" />Mark read</>}
          </Button>
        </div>
      </div>

      {/* Title + meta */}
      <div className="space-y-3">
        {imgSrc && (
          <img
            src={imgSrc}
            alt=""
            className="w-full max-h-64 rounded-lg object-cover"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
        )}
        <h1 className="text-2xl font-semibold leading-snug">
          {item.title ?? item.content.slice(0, 120)}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Badge variant="outline" className="text-xs">{item.source_type}</Badge>
          {item.author && <span>{item.author}</span>}
          {(item.published_at ?? item.collected_at) && (
            <span>{formatDate(item.published_at ?? item.collected_at)}</span>
          )}
          {item.category && (
            <Badge
              variant="outline"
              className={cn("text-xs", CATEGORY_COLORS[item.category] ?? CATEGORY_COLORS.other)}
            >
              {item.category}
            </Badge>
          )}
          {item.tags.map((t) => (
            <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>
          ))}
        </div>
      </div>

      {/* Content */}
      <section className="space-y-2">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Content</h2>
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{item.content}</p>
      </section>

      {/* Pipeline annotations */}
      <section className="space-y-3">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Pipeline Annotations
          <span className="ml-2 normal-case font-normal">({pipelineEntries.length})</span>
        </h2>
        {pipelineEntries.length === 0 ? (
          <p className="text-sm text-muted-foreground">No pipeline annotations yet.</p>
        ) : (
          <div className="space-y-3">
            {pipelineEntries.map(([pid, output]) => (
              <PipelineCard key={pid} output={output} />
            ))}
          </div>
        )}
      </section>

      {/* Raw */}
      <section className="space-y-2">
        <details className="group">
          <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-muted-foreground select-none">
            Raw data
          </summary>
          <pre className="mt-2 overflow-x-auto rounded-lg border bg-muted p-4 text-xs leading-relaxed">
            {JSON.stringify(item.raw, null, 2)}
          </pre>
        </details>
      </section>
    </div>
  );
}
