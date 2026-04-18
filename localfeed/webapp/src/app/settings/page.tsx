"use client";

import { useEffect, useState } from "react";
import { useConfig } from "@/hooks/useConfig";
import { updateConfig } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

export default function SettingsPage() {
  const { data: config, mutate } = useConfig();
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (config) setForm(config);
  }, [config]);

  function set(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSave() {
    setSaving(true);
    try {
      const saved = await updateConfig(form);
      mutate(saved, false);
      toast.success("Settings saved");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-lg space-y-6">
      <h1 className="text-xl font-semibold">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">LLM Configuration</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <Label>Base URL</Label>
            <Input
              value={form.litellm_base_url ?? ""}
              onChange={(e) => set("litellm_base_url", e.target.value)}
              placeholder="http://malve:4100/v1"
            />
          </div>
          <div className="space-y-1">
            <Label>API Key</Label>
            <Input
              type="password"
              value={form.litellm_api_key ?? ""}
              onChange={(e) => set("litellm_api_key", e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label>Model ID</Label>
            <Input
              value={form.litellm_model ?? ""}
              onChange={(e) => set("litellm_model", e.target.value)}
              placeholder="Gemma4-26B"
            />
          </div>
        </CardContent>
      </Card>

      <Button onClick={handleSave} disabled={saving}>
        {saving ? "Saving…" : "Save settings"}
      </Button>
    </div>
  );
}
