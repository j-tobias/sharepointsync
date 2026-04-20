"use client";

import { useEffect, useState } from "react";
import { useConfig } from "@/hooks/useConfig";
import { getInstagramCredentials, setInstagramCredentials, updateConfig } from "@/lib/api";
import type { InstagramCredential } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

export default function SettingsPage() {
  const { data: config, mutate } = useConfig();
  const [form, setForm] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const [igAccounts, setIgAccounts] = useState<InstagramCredential[]>([]);
  const [igSaving, setIgSaving] = useState(false);

  useEffect(() => {
    if (config) setForm(config);
  }, [config]);

  useEffect(() => {
    getInstagramCredentials().then(setIgAccounts).catch(() => {});
  }, []);

  function set(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  function setIgField(i: number, field: keyof InstagramCredential, value: string) {
    setIgAccounts((prev) => prev.map((a, j) => j === i ? { ...a, [field]: value } : a));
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

  async function handleSaveIg() {
    setIgSaving(true);
    try {
      await setInstagramCredentials(igAccounts.filter((a) => a.username && a.password));
      toast.success("Instagram accounts saved");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to save accounts");
    } finally {
      setIgSaving(false);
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

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Instagram Accounts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Credentials are shared globally. All Instagram sources rotate through this pool round-robin.
          </p>
          {igAccounts.map((acc, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-2 items-end">
              <div className="space-y-1">
                {i === 0 && <Label className="text-xs">Username</Label>}
                <Input
                  placeholder="username"
                  value={acc.username}
                  onChange={(e) => setIgField(i, "username", e.target.value)}
                />
              </div>
              <div className="space-y-1">
                {i === 0 && <Label className="text-xs">Password</Label>}
                <Input
                  type="password"
                  placeholder="password"
                  value={acc.password}
                  onChange={(e) => setIgField(i, "password", e.target.value)}
                />
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={i === 0 ? "mt-5" : ""}
                onClick={() => setIgAccounts((prev) => prev.filter((_, j) => j !== i))}
              >
                ✕
              </Button>
            </div>
          ))}
          <div className="flex gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIgAccounts((prev) => [...prev, { username: "", password: "" }])}
            >
              + Add account
            </Button>
            <Button size="sm" onClick={handleSaveIg} disabled={igSaving}>
              {igSaving ? "Saving…" : "Save accounts"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
