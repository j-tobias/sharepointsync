"use client";

import { useState } from "react";
import { TableCell, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Edit2, Trash2, RefreshCw } from "lucide-react";
import { deleteSource, triggerCollect } from "@/lib/api";
import type { Pipeline, Source } from "@/lib/types";

function relativeTime(iso: string | null): string {
  if (!iso) return "never";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

interface Props {
  source: Source;
  pipelines: Pipeline[];
  onEdit: (source: Source) => void;
  onDeleted: (id: string) => void;
  onCollected: (count: number) => void;
}

export function SourceRow({ source, pipelines, onEdit, onDeleted, onCollected }: Props) {
  const [collecting, setCollecting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function handleCollect() {
    setCollecting(true);
    try {
      const { new_items } = await triggerCollect(source.id);
      onCollected(new_items);
    } finally {
      setCollecting(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    setDeleting(true);
    try {
      await deleteSource(source.id);
      onDeleted(source.id);
    } finally {
      setDeleting(false);
    }
  }

  const TYPE_LABELS: Record<string, string> = { rss: "RSS", bluesky: "Bluesky", email: "Email" };

  return (
    <TableRow>
      <TableCell className="font-medium">{source.name}</TableCell>
      <TableCell>
        <Badge variant="outline" className="text-xs">{TYPE_LABELS[source.type] ?? source.type}</Badge>
      </TableCell>
      <TableCell>
        <Badge variant={source.enabled ? "default" : "secondary"} className="text-xs">
          {source.enabled ? "enabled" : "disabled"}
        </Badge>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">{source.interval_minutes}m</TableCell>
      <TableCell className="text-sm text-muted-foreground">{relativeTime(source.last_collected_at)}</TableCell>
      <TableCell>
        <div className="flex flex-wrap gap-1">
          {pipelines.map((p) => (
            <Badge key={p.id} variant="secondary" className="text-[10px]">
              {p.name}
            </Badge>
          ))}
          {pipelines.length === 0 && (
            <span className="text-xs text-muted-foreground">none</span>
          )}
        </div>
      </TableCell>
      <TableCell>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={handleCollect}
            disabled={collecting}
            title="Collect now"
          >
            <RefreshCw size={13} className={collecting ? "animate-spin" : ""} />
          </Button>
          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onEdit(source)} title="Edit">
            <Edit2 size={13} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={`h-7 w-7 ${confirmDelete ? "text-destructive" : ""}`}
            onClick={handleDelete}
            disabled={deleting}
            title={confirmDelete ? "Click again to confirm" : "Delete"}
          >
            <Trash2 size={13} />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );
}
