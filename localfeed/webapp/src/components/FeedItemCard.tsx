"use client";

import { useState } from "react";
import { ExternalLink, CheckCheck, Circle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { markRead, getImageUrl } from "@/lib/api";
import type { FeedItem } from "@/lib/types";
import { cn } from "@/lib/utils";

function relativeTime(iso: string | null): string {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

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

interface Props {
  item: FeedItem;
  sourceName?: string;
  onUpdate?: (updated: FeedItem) => void;
}

export function FeedItemCard({ item, sourceName, onUpdate }: Props) {
  const [isRead, setIsRead] = useState(item.is_read);
  const [loading, setLoading] = useState(false);
  const imgSrc = getImageUrl(item.image_path) ?? item.image_url;

  async function toggleRead() {
    setLoading(true);
    try {
      const updated = await markRead(item.id, !isRead);
      setIsRead(updated.is_read);
      onUpdate?.(updated);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card className={cn("transition-opacity", isRead && "opacity-60")}>
      <CardContent className="p-4">
        <div className="flex gap-4">
          {imgSrc && (
            <img
              src={imgSrc}
              alt=""
              className="h-20 w-28 shrink-0 rounded object-cover"
              onError={(e) => (e.currentTarget.style.display = "none")}
            />
          )}
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex items-start justify-between gap-2">
              <div className="min-w-0">
                {item.title ? (
                  <h3 className="line-clamp-2 font-medium leading-snug">
                    {item.url ? (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline"
                      >
                        {item.title}
                      </a>
                    ) : (
                      item.title
                    )}
                  </h3>
                ) : (
                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {item.content.slice(0, 160)}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                {item.url && (
                  <a href={item.url} target="_blank" rel="noopener noreferrer">
                    <Button variant="ghost" size="icon" className="h-7 w-7">
                      <ExternalLink size={13} />
                    </Button>
                  </a>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={toggleRead}
                  disabled={loading}
                  title={isRead ? "Mark unread" : "Mark read"}
                >
                  {isRead ? <CheckCheck size={13} className="text-green-600" /> : <Circle size={13} />}
                </Button>
              </div>
            </div>

            {item.summary && (
              <p className="mb-2 line-clamp-2 text-sm text-muted-foreground">
                {item.summary}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              {sourceName && <span className="font-medium text-foreground">{sourceName}</span>}
              {item.author && <span>· {item.author}</span>}
              <span>· {relativeTime(item.published_at ?? item.collected_at)}</span>
              {item.category && (
                <Badge
                  variant="outline"
                  className={cn("ml-1 text-[10px]", CATEGORY_COLORS[item.category] ?? CATEGORY_COLORS.other)}
                >
                  {item.category}
                </Badge>
              )}
              {item.tags.slice(0, 4).map((tag) => (
                <Badge key={tag} variant="secondary" className="text-[10px]">
                  {tag}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
