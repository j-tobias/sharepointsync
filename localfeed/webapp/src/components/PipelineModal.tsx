"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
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
import { createPipeline } from "@/lib/api";

interface Props {
  open: boolean;
  onClose: () => void;
}

const DEFAULT_PROMPT = `You are a news classifier. Analyze the following article and respond with ONLY valid JSON.

Title: {title}
Content: {content}

Respond with exactly this JSON structure (no markdown, no explanation):
{"summary": "2-3 sentence factual summary", "category": "one of: technology|politics|science|business|culture|sports|health|other", "tags": ["tag1", "tag2", "tag3"]}`;

export function PipelineModal({ open, onClose }: Props) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) { setName(""); setError(null); }
  }, [open]);

  async function handleCreate() {
    setError(null);
    setSaving(true);
    try {
      const created = await createPipeline({
        name,
        type: "llm",
        enabled: true,
        config: {
          base_url: "http://localhost:4100/v1",
          api_key: "",
          model: "",
          output_fields: "summary,category,tags",
          temperature: "0.2",
          prompt: DEFAULT_PROMPT,
        },
      });
      onClose();
      router.push(`/pipelines/${created.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to create pipeline");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>New pipeline</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="space-y-1">
            <Label>Name</Label>
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && name && handleCreate()}
              placeholder="e.g. Article Tagger"
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleCreate} disabled={saving || !name}>
            {saving ? "Creating…" : "Create & configure"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
