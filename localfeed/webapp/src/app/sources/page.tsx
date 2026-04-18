"use client";

import { useState } from "react";
import { useSources } from "@/hooks/useSources";
import { useAllAssignments, usePipelines } from "@/hooks/usePipelines";
import { SourceModal } from "@/components/SourceModal";
import { SourceRow } from "@/components/SourceRow";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { Source } from "@/lib/types";

export default function SourcesPage() {
  const { data: sources = [], mutate } = useSources();
  const { data: pipelines = [] } = usePipelines();
  const { data: assignments = [] } = useAllAssignments();

  const pipelinesBySource = assignments.reduce<Record<string, typeof pipelines>>(
    (acc, { source_id, pipeline_id }) => {
      const p = pipelines.find((pl) => pl.id === pipeline_id);
      if (p) acc[source_id] = [...(acc[source_id] ?? []), p];
      return acc;
    },
    {}
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Source | null>(null);

  function openAdd() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(source: Source) {
    setEditing(source);
    setModalOpen(true);
  }

  function handleSaved(source: Source) {
    mutate((prev = []) => {
      const idx = prev.findIndex((s) => s.id === source.id);
      return idx >= 0
        ? prev.map((s) => (s.id === source.id ? source : s))
        : [...prev, source];
    }, false);
    toast.success(`Source "${source.name}" saved`);
  }

  function handleDeleted(id: string) {
    mutate((prev = []) => prev.filter((s) => s.id !== id), false);
    toast.success("Source deleted");
  }

  function handleCollected(count: number) {
    toast.success(`Collected ${count} new item${count !== 1 ? "s" : ""}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Sources</h1>
        <Button size="sm" onClick={openAdd}>
          <Plus size={14} className="mr-1" />
          Add source
        </Button>
      </div>

      {sources.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          No sources yet. Add one to start collecting.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Interval</TableHead>
              <TableHead>Last collected</TableHead>
              <TableHead>Pipelines</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {sources.map((source) => (
              <SourceRow
                key={source.id}
                source={source}
                pipelines={pipelinesBySource[source.id] ?? []}
                onEdit={openEdit}
                onDeleted={handleDeleted}
                onCollected={handleCollected}
              />
            ))}
          </TableBody>
        </Table>
      )}

      <SourceModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
        editing={editing}
      />
    </div>
  );
}
