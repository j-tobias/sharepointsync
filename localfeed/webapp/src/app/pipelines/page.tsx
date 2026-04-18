"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { usePipelines } from "@/hooks/usePipelines";
import { useAllAssignments } from "@/hooks/usePipelines";
import { PipelineModal } from "@/components/PipelineModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { deletePipeline, updatePipeline } from "@/lib/api";
import type { Pipeline } from "@/lib/types";
import { Plus, Trash2, Zap, ZapOff, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function PipelinesPage() {
  const router = useRouter();
  const { data: pipelines = [], mutate } = usePipelines();
  const { data: assignments = [] } = useAllAssignments();
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const sourceCountByPipeline = assignments.reduce<Record<string, number>>(
    (acc, { pipeline_id }) => ({ ...acc, [pipeline_id]: (acc[pipeline_id] ?? 0) + 1 }),
    {}
  );

  async function handleToggle(e: React.MouseEvent, p: Pipeline) {
    e.stopPropagation();
    const updated = await updatePipeline(p.id, { enabled: !p.enabled });
    mutate((prev = []) => prev.map((x) => (x.id === p.id ? updated : x)), false);
  }

  async function handleDelete(e: React.MouseEvent, p: Pipeline) {
    e.stopPropagation();
    if (confirmDelete !== p.id) {
      setConfirmDelete(p.id);
      setTimeout(() => setConfirmDelete(null), 3000);
      return;
    }
    await deletePipeline(p.id);
    mutate((prev = []) => prev.filter((x) => x.id !== p.id), false);
    toast.success(`Pipeline "${p.name}" deleted`);
    setConfirmDelete(null);
  }

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Pipelines</h1>
        <Button size="sm" onClick={() => setModalOpen(true)}>
          <Plus size={14} className="mr-1" />
          New pipeline
        </Button>
      </div>

      {pipelines.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          No pipelines yet. Create one to start enriching your feed items.
        </p>
      ) : (
        <div className="space-y-2">
          {pipelines.map((p) => (
            <div
              key={p.id}
              onClick={() => router.push(`/pipelines/${p.id}`)}
              className="group flex cursor-pointer items-center justify-between rounded-lg border px-4 py-3 transition-colors hover:bg-muted/50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">{p.name}</span>
                    {!p.enabled && (
                      <Badge variant="secondary" className="text-[10px]">disabled</Badge>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant="outline" className="text-[10px] px-1.5">{p.type}</Badge>
                    <span>{sourceCountByPipeline[p.id] ?? 0} sources</span>
                    {p.config.output_fields && (
                      <span className="truncate">· {String(p.config.output_fields)}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <Button
                  variant="ghost" size="icon" className="h-7 w-7"
                  onClick={(e) => handleToggle(e, p)}
                  title={p.enabled ? "Disable" : "Enable"}
                >
                  {p.enabled
                    ? <Zap size={13} />
                    : <ZapOff size={13} className="text-muted-foreground" />}
                </Button>
                <Button
                  variant="ghost" size="icon"
                  className={cn("h-7 w-7", confirmDelete === p.id && "text-destructive bg-destructive/10")}
                  onClick={(e) => handleDelete(e, p)}
                  title={confirmDelete === p.id ? "Click again to confirm" : "Delete"}
                >
                  <Trash2 size={13} />
                </Button>
                <ChevronRight size={15} className="text-muted-foreground ml-1" />
              </div>
            </div>
          ))}
        </div>
      )}

      <PipelineModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}
