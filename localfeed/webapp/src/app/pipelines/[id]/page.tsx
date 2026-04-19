"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { usePipeline, usePipelineSources } from "@/hooks/usePipelines";
import { useSources } from "@/hooks/useSources";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  assignSourceToPipeline,
  deletePipeline,
  unassignSourceFromPipeline,
  updatePipeline,
} from "@/lib/api";
import { ChevronLeft, Trash2, Plus, X, Users, UserX } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const OUTPUT_FIELDS = ["summary", "category", "tags"] as const;

export default function PipelineDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const { data: pipeline, mutate: mutatePipeline } = usePipeline(id);
  const { data: allSources = [] } = useSources();
  const { data: assignedSources = [], mutate: mutateAssigned } = usePipelineSources(id);

  // Form state
  const [name, setName] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [outputFields, setOutputFields] = useState<Set<string>>(new Set(["summary", "category", "tags"]));
  const [cfg, setCfg] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  // Populate form when pipeline loads
  useEffect(() => {
    if (!pipeline) return;
    setName(pipeline.name);
    setEnabled(pipeline.enabled);
    const fields = String(pipeline.config.output_fields ?? "summary,category,tags")
      .split(",").map((f) => f.trim()).filter(Boolean);
    setOutputFields(new Set(fields));
    setCfg(
      Object.fromEntries(
        Object.entries(pipeline.config)
          .filter(([k]) => k !== "output_fields")
          .map(([k, v]) => [k, String(v)])
      )
    );
  }, [pipeline]);

  const assignedIds = new Set(assignedSources.map((s) => s.id));
  const unassignedSources = allSources.filter((s) => !assignedIds.has(s.id));

  function setField(key: string, value: string) {
    setCfg((prev) => ({ ...prev, [key]: value }));
  }

  function toggleOutputField(field: string) {
    setOutputFields((prev) => {
      const next = new Set(prev);
      next.has(field) ? next.delete(field) : next.add(field);
      return next;
    });
  }

  async function handleSave() {
    setSaving(true);
    try {
      const updated = await updatePipeline(id, {
        name,
        enabled,
        config: { ...cfg, output_fields: [...outputFields].join(",") },
      });
      mutatePipeline(updated, false);
      toast.success("Pipeline saved");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
      return;
    }
    await deletePipeline(id);
    toast.success("Pipeline deleted");
    router.push("/pipelines");
  }

  async function handleAssign(sourceId: string) {
    await assignSourceToPipeline(id, sourceId);
    mutateAssigned();
  }

  async function handleUnassign(sourceId: string) {
    await unassignSourceFromPipeline(id, sourceId);
    mutateAssigned((prev = []) => prev.filter((s) => s.id !== sourceId), false);
  }

  async function handleAssignAll() {
    setBulkLoading(true);
    try {
      await Promise.all(unassignedSources.map((s) => assignSourceToPipeline(id, s.id)));
      mutateAssigned();
      toast.success(`Assigned all ${unassignedSources.length} sources`);
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleRemoveAll() {
    setBulkLoading(true);
    try {
      await Promise.all(assignedSources.map((s) => unassignSourceFromPipeline(id, s.id)));
      mutateAssigned([], false);
      toast.success("Removed all sources");
    } finally {
      setBulkLoading(false);
    }
  }

  if (!pipeline) {
    return <div className="py-20 text-center text-sm text-muted-foreground">Loading…</div>;
  }

  return (
    <div className="max-w-3xl space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/pipelines"
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground shrink-0"
          >
            <ChevronLeft size={15} />
            Pipelines
          </Link>
          <span className="text-muted-foreground">/</span>
          <h1 className="truncate text-lg font-semibold">{pipeline.name}</h1>
          <Badge variant="outline" className="shrink-0 text-xs">{pipeline.type}</Badge>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className={cn(confirmDelete && "border-destructive text-destructive")}
            onClick={handleDelete}
          >
            <Trash2 size={13} className="mr-1" />
            {confirmDelete ? "Confirm delete" : "Delete"}
          </Button>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>

      {/* ── General ─────────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          General
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <div className="flex items-center gap-2 pt-2">
              <Switch checked={enabled} onCheckedChange={setEnabled} />
              <span className="text-sm">{enabled ? "Enabled" : "Disabled"}</span>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Output fields</Label>
          <div className="flex gap-3">
            {OUTPUT_FIELDS.map((f) => (
              <label key={f} className="flex cursor-pointer items-center gap-1.5 text-sm">
                <input
                  type="checkbox"
                  checked={outputFields.has(f)}
                  onChange={() => toggleOutputField(f)}
                  className="h-4 w-4 rounded border"
                />
                <span className="capitalize">{f}</span>
              </label>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Which fields this pipeline will populate on each feed item.
          </p>
        </div>
      </section>

      {/* ── LLM Settings ────────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          LLM Settings
        </h2>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>Base URL</Label>
            <Input
              value={cfg.base_url ?? ""}
              onChange={(e) => setField("base_url", e.target.value)}
              placeholder="http://localhost:4100/v1"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Model</Label>
            <Input
              value={cfg.model ?? ""}
              onChange={(e) => setField("model", e.target.value)}
              placeholder="Gemma4-26B"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label>API Key</Label>
            <Input
              type="password"
              value={cfg.api_key ?? ""}
              onChange={(e) => setField("api_key", e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Temperature</Label>
            <Input
              type="number"
              min="0" max="2" step="0.1"
              value={cfg.temperature ?? "0.2"}
              onChange={(e) => setField("temperature", e.target.value)}
            />
          </div>
        </div>
      </section>

      {/* ── Prompt Template ─────────────────────── */}
      <section className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Prompt Template
        </h2>
        <div className="space-y-1.5">
          <Textarea
            rows={10}
            className="font-mono text-xs leading-relaxed"
            value={cfg.prompt ?? ""}
            onChange={(e) => setField("prompt", e.target.value)}
          />
          <div className="text-xs text-muted-foreground space-y-1">
            <p>Available variables:</p>
            <div className="flex flex-wrap gap-1.5">
              {["{title}", "{content}", "{url}", "{author}", "{source_type}", "{published_at}", "{raw}"].map((v) => (
                <code key={v} className="font-mono rounded bg-muted px-1 py-0.5">{v}</code>
              ))}
            </div>
            <p>The response must be valid JSON matching your output fields.</p>
          </div>
        </div>
      </section>

      {/* ── Sources ─────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Sources
            <span className="ml-2 normal-case font-normal text-muted-foreground">
              ({assignedSources.length} assigned)
            </span>
          </h2>
          <div className="flex gap-2">
            <Button
              variant="outline" size="sm"
              disabled={bulkLoading || unassignedSources.length === 0}
              onClick={handleAssignAll}
            >
              <Users size={12} className="mr-1" />
              Assign all
            </Button>
            <Button
              variant="outline" size="sm"
              disabled={bulkLoading || assignedSources.length === 0}
              onClick={handleRemoveAll}
            >
              <UserX size={12} className="mr-1" />
              Remove all
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Assigned */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Assigned ({assignedSources.length})
            </p>
            <div className="space-y-1 max-h-80 overflow-y-auto pr-1">
              {assignedSources.length === 0 && (
                <p className="py-4 text-center text-xs text-muted-foreground">None assigned</p>
              )}
              {assignedSources.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-md border px-2.5 py-1.5"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Badge variant="outline" className="text-[10px] shrink-0">{s.type}</Badge>
                    <span className="truncate text-xs">{s.name}</span>
                  </div>
                  <Button
                    variant="ghost" size="icon" className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => handleUnassign(s.id)}
                  >
                    <X size={11} />
                  </Button>
                </div>
              ))}
            </div>
          </div>

          {/* Available */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">
              Available ({unassignedSources.length})
            </p>
            <div className="space-y-1 max-h-80 overflow-y-auto pr-1">
              {unassignedSources.length === 0 && (
                <p className="py-4 text-center text-xs text-muted-foreground">All sources assigned</p>
              )}
              {unassignedSources.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-md border px-2.5 py-1.5 opacity-60 hover:opacity-100 transition-opacity"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Badge variant="outline" className="text-[10px] shrink-0">{s.type}</Badge>
                    <span className="truncate text-xs">{s.name}</span>
                  </div>
                  <Button
                    variant="ghost" size="icon" className="h-6 w-6 shrink-0"
                    onClick={() => handleAssign(s.id)}
                  >
                    <Plus size={11} />
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
