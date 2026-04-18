"use client";

import { useState } from "react";
import { usePipelines, usePipelineSources } from "@/hooks/usePipelines";
import { useSources } from "@/hooks/useSources";
import { PipelineModal } from "@/components/PipelineModal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  assignSourceToPipeline,
  deletePipeline,
  unassignSourceFromPipeline,
  updatePipeline,
} from "@/lib/api";
import type { Pipeline } from "@/lib/types";
import { Plus, Pencil, Trash2, Zap, ZapOff } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export default function PipelinesPage() {
  const { data: pipelines = [], mutate: mutatePipelines } = usePipelines();
  const { data: allSources = [] } = useSources();
  const [selected, setSelected] = useState<Pipeline | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Pipeline | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const { data: assignedSources = [], mutate: mutateAssigned } = usePipelineSources(
    selected?.id ?? null
  );

  const assignedIds = new Set(assignedSources.map((s) => s.id));
  const unassignedSources = allSources.filter((s) => !assignedIds.has(s.id));

  function openAdd() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(p: Pipeline) {
    setEditing(p);
    setModalOpen(true);
  }

  function handleSaved(p: Pipeline) {
    mutatePipelines((prev = []) => {
      const idx = prev.findIndex((x) => x.id === p.id);
      return idx >= 0 ? prev.map((x) => (x.id === p.id ? p : x)) : [...prev, p];
    }, false);
    if (selected?.id === p.id) setSelected(p);
    toast.success(`Pipeline "${p.name}" saved`);
  }

  async function handleToggle(p: Pipeline) {
    const updated = await updatePipeline(p.id, { enabled: !p.enabled });
    mutatePipelines((prev = []) => prev.map((x) => (x.id === p.id ? updated : x)), false);
    if (selected?.id === p.id) setSelected(updated);
  }

  async function handleDelete(p: Pipeline) {
    if (confirmDelete !== p.id) {
      setConfirmDelete(p.id);
      setTimeout(() => setConfirmDelete(null), 3000);
      return;
    }
    await deletePipeline(p.id);
    mutatePipelines((prev = []) => prev.filter((x) => x.id !== p.id), false);
    if (selected?.id === p.id) setSelected(null);
    toast.success(`Pipeline "${p.name}" deleted`);
    setConfirmDelete(null);
  }

  async function handleAssign(sourceId: string) {
    if (!selected) return;
    await assignSourceToPipeline(selected.id, sourceId);
    mutateAssigned();
    toast.success("Source assigned");
  }

  async function handleUnassign(sourceId: string) {
    if (!selected) return;
    await unassignSourceFromPipeline(selected.id, sourceId);
    mutateAssigned((prev = []) => prev.filter((s) => s.id !== sourceId), false);
    toast.success("Source removed");
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Pipelines</h1>
        <Button size="sm" onClick={openAdd}>
          <Plus size={14} className="mr-1" />
          New pipeline
        </Button>
      </div>

      <div className="flex gap-6">
        {/* Pipeline list */}
        <div className="w-72 shrink-0 space-y-2">
          {pipelines.length === 0 && (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No pipelines yet.
            </p>
          )}
          {pipelines.map((p) => (
            <div
              key={p.id}
              onClick={() => setSelected(p)}
              className={cn(
                "cursor-pointer rounded-lg border p-3 transition-colors hover:bg-muted/50",
                selected?.id === p.id && "border-primary bg-muted"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-medium text-sm">{p.name}</p>
                  <div className="mt-1 flex items-center gap-1.5">
                    <Badge variant="outline" className="text-[10px] px-1.5">
                      {p.type}
                    </Badge>
                    {!p.enabled && (
                      <Badge variant="secondary" className="text-[10px] px-1.5">
                        disabled
                      </Badge>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={(e) => { e.stopPropagation(); handleToggle(p); }}
                    title={p.enabled ? "Disable" : "Enable"}
                  >
                    {p.enabled ? <Zap size={13} /> : <ZapOff size={13} className="text-muted-foreground" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={(e) => { e.stopPropagation(); openEdit(p); }}
                  >
                    <Pencil size={13} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(
                      "h-7 w-7",
                      confirmDelete === p.id && "text-destructive bg-destructive/10"
                    )}
                    onClick={(e) => { e.stopPropagation(); handleDelete(p); }}
                    title={confirmDelete === p.id ? "Click again to confirm" : "Delete"}
                  >
                    <Trash2 size={13} />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Source assignment panel */}
        <div className="min-w-0 flex-1">
          {!selected ? (
            <p className="py-20 text-center text-sm text-muted-foreground">
              Select a pipeline to manage its sources.
            </p>
          ) : (
            <div className="space-y-5">
              <div>
                <h2 className="text-sm font-semibold mb-2">
                  Sources using &ldquo;{selected.name}&rdquo;
                  <span className="ml-2 text-muted-foreground font-normal">
                    ({assignedSources.length})
                  </span>
                </h2>
                {assignedSources.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4">No sources assigned yet.</p>
                ) : (
                  <div className="space-y-1.5">
                    {assignedSources.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-md border px-3 py-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            {s.type}
                          </Badge>
                          <span className="truncate text-sm">{s.name}</span>
                          {!s.enabled && (
                            <Badge variant="secondary" className="text-[10px] shrink-0">
                              disabled
                            </Badge>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() => handleUnassign(s.id)}
                          title="Remove from pipeline"
                        >
                          <Trash2 size={13} />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {unassignedSources.length > 0 && (
                <div>
                  <h2 className="text-sm font-semibold mb-2 text-muted-foreground">
                    Add sources
                  </h2>
                  <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                    {unassignedSources.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between rounded-md border px-3 py-2 opacity-60 hover:opacity-100 transition-opacity"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Badge variant="outline" className="text-[10px] shrink-0">
                            {s.type}
                          </Badge>
                          <span className="truncate text-sm">{s.name}</span>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 shrink-0 text-xs"
                          onClick={() => handleAssign(s.id)}
                        >
                          <Plus size={12} className="mr-1" />
                          Add
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <PipelineModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
        editing={editing}
      />
    </div>
  );
}
