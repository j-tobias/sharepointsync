"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { CheckCircle, XCircle } from "lucide-react";
import { createRelation, getKnowledgeBases, probe, updateRelation } from "@/lib/api";
import type { KnowledgeBase, ProbeResponse, SyncRelation } from "@/lib/types";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (relation: SyncRelation) => void;
  existing?: SyncRelation;
}

export function RelationModal({ open, onClose, onSaved, existing }: Props) {
  const [name, setName] = useState(existing?.name ?? "");
  const [siteId, setSiteId] = useState(existing?.sharepoint_site_id ?? "");
  const [kbId, setKbId] = useState(existing?.owui_kb_id ?? "");
  const [kbName, setKbName] = useState(existing?.owui_kb_name ?? "");
  const [interval, setInterval] = useState(String(existing?.sync_interval_minutes ?? 60));
  const [enabled, setEnabled] = useState(existing?.enabled ?? true);
  const [kbs, setKbs] = useState<KnowledgeBase[]>([]);
  const [probeResult, setProbeResult] = useState<ProbeResponse | null>(null);
  const [probing, setProbing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      getKnowledgeBases()
        .then(setKbs)
        .catch(() => toast.error("Could not load knowledge bases — check OWUI config"));
    }
  }, [open]);

  useEffect(() => {
    if (!open) {
      setProbeResult(null);
    }
  }, [open]);

  function handleKbChange(id: string | null) {
    if (!id) return;
    setKbId(id);
    const kb = kbs.find((k) => k.id === id);
    if (kb) setKbName(kb.name);
  }

  async function handleProbe() {
    setProbing(true);
    setProbeResult(null);
    try {
      const result = await probe({ sharepoint_site_id: siteId, owui_kb_id: kbId });
      setProbeResult(result);
    } catch (e: unknown) {
      toast.error(String(e));
    } finally {
      setProbing(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const payload = {
        name,
        sharepoint_site_id: siteId,
        owui_kb_id: kbId,
        owui_kb_name: kbName,
        enabled,
        sync_interval_minutes: parseInt(interval) || 60,
      };
      const saved = existing
        ? await updateRelation(existing.id, payload)
        : await createRelation(payload);
      onSaved(saved);
      toast.success(existing ? "Relation updated" : "Relation created");
      onClose();
    } catch (e: unknown) {
      toast.error(String(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{existing ? "Edit relation" : "New sync relation"}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col gap-4 py-2">
          <div className="flex flex-col gap-1.5">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="My SharePoint Sync" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>SharePoint Site ID</Label>
            <Input value={siteId} onChange={(e) => setSiteId(e.target.value)} placeholder="site123..." />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>OpenWebUI Knowledge Base</Label>
            {kbs.length > 0 ? (
              <Select value={kbId} onValueChange={handleKbChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select knowledge base…" />
                </SelectTrigger>
                <SelectContent>
                  {kbs.map((kb) => (
                    <SelectItem key={kb.id} value={kb.id}>
                      {kb.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Input value={kbId} onChange={(e) => setKbId(e.target.value)} placeholder="KB ID (configure OWUI to load list)" />
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Sync interval (minutes)</Label>
            <Input
              type="number"
              min={1}
              value={interval}
              onChange={(e) => setInterval(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch checked={enabled} onCheckedChange={setEnabled} id="enabled" />
            <Label htmlFor="enabled">Enabled</Label>
          </div>

          {siteId && kbId && (
            <div className="flex flex-col gap-2">
              <Button variant="outline" onClick={handleProbe} disabled={probing} size="sm">
                {probing ? "Testing…" : "Test connection"}
              </Button>
              {probeResult && (
                <div className="text-sm flex flex-col gap-1">
                  <span className="flex items-center gap-1.5">
                    {probeResult.sharepoint_ok ? (
                      <CheckCircle size={14} className="text-green-500" />
                    ) : (
                      <XCircle size={14} className="text-destructive" />
                    )}
                    SharePoint
                    {probeResult.sharepoint_error && (
                      <span className="text-muted-foreground"> — {probeResult.sharepoint_error}</span>
                    )}
                  </span>
                  <span className="flex items-center gap-1.5">
                    {probeResult.owui_kb_ok ? (
                      <CheckCircle size={14} className="text-green-500" />
                    ) : (
                      <XCircle size={14} className="text-destructive" />
                    )}
                    Knowledge base
                    {probeResult.owui_kb_error && (
                      <span className="text-muted-foreground"> — {probeResult.owui_kb_error}</span>
                    )}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || !name || !siteId || !kbId}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
