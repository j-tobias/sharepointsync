"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createPipeline, updatePipeline } from "@/lib/api";
import type { Pipeline } from "@/lib/types";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (pipeline: Pipeline) => void;
  editing?: Pipeline | null;
}

const DEFAULT_PROMPT = `You are a news classifier. Analyze the following article and respond with ONLY valid JSON.

Title: {title}
Content: {content}

Respond with exactly this JSON structure (no markdown, no explanation):
{"summary": "2-3 sentence factual summary", "category": "one of: technology|politics|science|business|culture|sports|health|other", "tags": ["tag1", "tag2", "tag3"]}`;

function defaultConfig() {
  return {
    base_url: "http://localhost:4100/v1",
    api_key: "",
    model: "",
    output_fields: "summary,category,tags",
    temperature: "0.2",
    prompt: DEFAULT_PROMPT,
  };
}

export function PipelineModal({ open, onClose, onSaved, editing }: Props) {
  const [name, setName] = useState("");
  const [enabled, setEnabled] = useState(true);
  const [cfg, setCfg] = useState<Record<string, string>>(defaultConfig());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    setName(editing?.name ?? "");
    setEnabled(editing?.enabled ?? true);
    setCfg(
      editing
        ? Object.fromEntries(
            Object.entries({ ...defaultConfig(), ...editing.config }).map(([k, v]) => [
              k,
              String(v),
            ])
          )
        : defaultConfig()
    );
    setError(null);
    setShowAdvanced(false);
  }, [open, editing]);

  function setField(key: string, value: string) {
    setCfg((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    setError(null);
    setSaving(true);
    try {
      const payload = { name, type: "llm" as const, config: cfg, enabled };
      const saved = editing
        ? await updatePipeline(editing.id, { name, config: cfg, enabled })
        : await createPipeline(payload);
      onSaved(saved);
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to save pipeline");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit pipeline" : "New pipeline"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label>Name</Label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Article Tagger"
            />
          </div>

          <div className="rounded-md border p-3 space-y-3">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
              LLM Settings
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Base URL</Label>
                <Input
                  value={cfg.base_url ?? ""}
                  onChange={(e) => setField("base_url", e.target.value)}
                  placeholder="http://localhost:4100/v1"
                />
              </div>
              <div className="space-y-1">
                <Label>Model</Label>
                <Input
                  value={cfg.model ?? ""}
                  onChange={(e) => setField("model", e.target.value)}
                  placeholder="Gemma4-26B"
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>API Key</Label>
              <Input
                type="password"
                value={cfg.api_key ?? ""}
                onChange={(e) => setField("api_key", e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Output fields</Label>
                <Input
                  value={cfg.output_fields ?? ""}
                  onChange={(e) => setField("output_fields", e.target.value)}
                  placeholder="summary,category,tags"
                />
                <p className="text-[10px] text-muted-foreground">
                  Comma-separated: summary, category, tags
                </p>
              </div>
              <div className="space-y-1">
                <Label>Temperature</Label>
                <Input
                  type="number"
                  min="0"
                  max="2"
                  step="0.1"
                  value={cfg.temperature ?? "0.2"}
                  onChange={(e) => setField("temperature", e.target.value)}
                />
              </div>
            </div>
          </div>

          <div>
            <button
              type="button"
              className="text-xs text-muted-foreground hover:text-foreground underline"
              onClick={() => setShowAdvanced((v) => !v)}
            >
              {showAdvanced ? "Hide" : "Show"} custom prompt
            </button>
            {showAdvanced && (
              <div className="mt-2 space-y-1">
                <Label>Prompt template</Label>
                <Textarea
                  rows={8}
                  className="font-mono text-xs"
                  value={cfg.prompt ?? ""}
                  onChange={(e) => setField("prompt", e.target.value)}
                />
                <p className="text-[10px] text-muted-foreground">
                  Use {"{title}"} and {"{content}"} as placeholders. Must request JSON output.
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Switch checked={enabled} onCheckedChange={setEnabled} />
            <Label>Enabled</Label>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || !name}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
