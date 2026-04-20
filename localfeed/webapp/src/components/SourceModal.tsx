"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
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
import { createSource, updateSource } from "@/lib/api";
import type { Source, SourceType } from "@/lib/types";

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved: (source: Source) => void;
  editing?: Source | null;
}

const DEFAULT_INTERVALS = [5, 15, 30, 60, 180, 360, 720, 1440];

export function SourceModal({ open, onClose, onSaved, editing }: Props) {
  const [name, setName] = useState(editing?.name ?? "");
  const [type, setType] = useState<SourceType>(editing?.type ?? "rss");
  const [config, setConfig] = useState<Record<string, string>>(
    Object.fromEntries(
      Object.entries(editing?.config ?? {}).map(([k, v]) => [k, String(v)])
    )
  );
  const [enabled, setEnabled] = useState(editing?.enabled ?? true);
  const [interval, setInterval] = useState(editing?.interval_minutes ?? 60);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(editing?.name ?? "");
    setType(editing?.type ?? "rss");
    setConfig(
      Object.fromEntries(
        Object.entries(editing?.config ?? {}).map(([k, v]) => [k, String(v)])
      )
    );
    setEnabled(editing?.enabled ?? true);
    setInterval(editing?.interval_minutes ?? 60);
    setError(null);
  }, [open, editing]);

  function setField(key: string, value: string) {
    setConfig((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    setError(null);
    setSaving(true);
    try {
      const payload = {
        name,
        type,
        config: Object.fromEntries(
          Object.entries(config).filter(([, v]) => v !== "")
        ),
        enabled,
        interval_minutes: interval,
      };
      const saved = editing
        ? await updateSource(editing.id, payload)
        : await createSource(payload);
      onSaved(saved);
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to save source");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit source" : "Add source"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="My RSS feed" />
          </div>

          <div className="space-y-1">
            <Label>Type</Label>
            <Select value={type} onValueChange={(v) => { if (v) { setType(v as SourceType); setConfig({}); } }}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="rss">RSS / Atom</SelectItem>
                <SelectItem value="bluesky">Bluesky</SelectItem>
                <SelectItem value="email">Email (IMAP)</SelectItem>
                <SelectItem value="instagram">Instagram</SelectItem>
                <SelectItem value="rsshub">RSSHub</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Dynamic config fields per type */}
          {type === "rss" && (
            <div className="space-y-1">
              <Label>Feed URL</Label>
              <Input
                value={config.url ?? ""}
                onChange={(e) => setField("url", e.target.value)}
                placeholder="https://example.com/rss"
              />
            </div>
          )}

          {type === "bluesky" && (
            <>
              <div className="space-y-1">
                <Label>Handle</Label>
                <Input
                  value={config.handle ?? ""}
                  onChange={(e) => setField("handle", e.target.value)}
                  placeholder="user.bsky.social"
                />
              </div>
              <div className="space-y-1">
                <Label>App Password</Label>
                <Input
                  type="password"
                  value={config.password ?? ""}
                  onChange={(e) => setField("password", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Feed Type</Label>
                <Select
                  value={config.feed_type ?? "author_feed"}
                  onValueChange={(v) => { if (v) setField("feed_type", v); }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="author_feed">Author feed</SelectItem>
                    <SelectItem value="timeline">Timeline</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {config.feed_type === "author_feed" && (
                <div className="space-y-1">
                  <Label>Target Handle (optional)</Label>
                  <Input
                    value={config.target_handle ?? ""}
                    onChange={(e) => setField("target_handle", e.target.value)}
                    placeholder="Leave blank to use your own"
                  />
                </div>
              )}
            </>
          )}

          {type === "email" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>IMAP Host</Label>
                  <Input value={config.host ?? ""} onChange={(e) => setField("host", e.target.value)} placeholder="imap.gmail.com" />
                </div>
                <div className="space-y-1">
                  <Label>Port</Label>
                  <Input value={config.port ?? "993"} onChange={(e) => setField("port", e.target.value)} />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Username</Label>
                <Input value={config.username ?? ""} onChange={(e) => setField("username", e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Password</Label>
                <Input type="password" value={config.password ?? ""} onChange={(e) => setField("password", e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Folder</Label>
                  <Input value={config.folder ?? "INBOX"} onChange={(e) => setField("folder", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Max items</Label>
                  <Input value={config.max_items ?? "20"} onChange={(e) => setField("max_items", e.target.value)} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={config.ssl !== "false"}
                  onCheckedChange={(v) => setField("ssl", v ? "true" : "false")}
                />
                <Label>Use SSL</Label>
              </div>
            </>
          )}

          {type === "instagram" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Username</Label>
                  <Input
                    value={config.username ?? ""}
                    onChange={(e) => setField("username", e.target.value)}
                    placeholder="your_username"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Password</Label>
                  <Input
                    type="password"
                    value={config.password ?? ""}
                    onChange={(e) => setField("password", e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Target account <span className="text-muted-foreground text-xs">(optional, defaults to own)</span></Label>
                <Input
                  value={config.target_username ?? ""}
                  onChange={(e) => setField("target_username", e.target.value)}
                  placeholder="natgeo"
                />
              </div>
              <div className="space-y-1">
                <Label>Max posts</Label>
                <Input
                  type="number"
                  value={config.max_posts ?? "10"}
                  onChange={(e) => setField("max_posts", e.target.value)}
                />
              </div>
            </>
          )}

          {type === "rsshub" && (
            <>
              <div className="space-y-1">
                <Label>Base URL</Label>
                <Input
                  value={config.base_url ?? "http://localhost:1200"}
                  onChange={(e) => setField("base_url", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>Route</Label>
                <Input
                  value={config.route ?? ""}
                  onChange={(e) => setField("route", e.target.value)}
                  placeholder="/instagram/user/natgeo"
                />
              </div>
            </>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Interval (minutes)</Label>
              <Select value={String(interval)} onValueChange={(v) => { if (v) setInterval(Number(v)); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {DEFAULT_INTERVALS.map((m) => (
                    <SelectItem key={m} value={String(m)}>{m} min</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end gap-2 pb-1">
              <Switch checked={enabled} onCheckedChange={setEnabled} />
              <Label>Enabled</Label>
            </div>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleSave} disabled={saving || !name}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
