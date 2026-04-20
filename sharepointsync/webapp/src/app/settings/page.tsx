"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { updateConfig } from "@/lib/api";
import { useConfig } from "@/hooks/useConfig";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SettingsPage() {
  const { data: config, mutate } = useConfig();

  const [owuiUrl, setOwuiUrl] = useState("");
  const [owuiKey, setOwuiKey] = useState("");
  const [n8nUrl, setN8nUrl] = useState("");
  const [n8nUser, setN8nUser] = useState("");
  const [n8nPass, setN8nPass] = useState("");
  const [appUser, setAppUser] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    if (config) {
      setOwuiUrl(config.owui_base_url);
      setOwuiKey(config.owui_api_key);
      setN8nUrl(config.n8n_base_url);
      setN8nUser(config.n8n_username);
      setN8nPass(config.n8n_password);
      setAppUser(config.app_username);
    }
  }, [config]);

  async function save(section: string, payload: Record<string, string>) {
    setSaving(section);
    try {
      const saved = await updateConfig(payload);
      mutate(saved, false);
      toast.success("Saved");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      <h1 className="text-xl font-semibold">Settings</h1>

      <Card>
        <CardHeader>
          <CardTitle>OpenWebUI</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Base URL</Label>
            <Input value={owuiUrl} onChange={(e) => setOwuiUrl(e.target.value)} placeholder="http://owui:3000" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>API Key</Label>
            <Input value={owuiKey} onChange={(e) => setOwuiKey(e.target.value)} placeholder="sk-..." />
          </div>
          <Button
            size="sm"
            onClick={() => save("owui", { owui_base_url: owuiUrl, owui_api_key: owuiKey })}
            disabled={saving === "owui"}
          >
            {saving === "owui" ? "Saving…" : "Save"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>n8n Webhook</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Webhook URL</Label>
            <Input value={n8nUrl} onChange={(e) => setN8nUrl(e.target.value)} placeholder="https://n8n.example.com/webhook/sharepoint" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Username</Label>
            <Input value={n8nUser} onChange={(e) => setN8nUser(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Password</Label>
            <Input type="password" value={n8nPass} onChange={(e) => setN8nPass(e.target.value)} />
          </div>
          <Button
            size="sm"
            onClick={() => save("n8n", { n8n_base_url: n8nUrl, n8n_username: n8nUser, n8n_password: n8nPass })}
            disabled={saving === "n8n"}
          >
            {saving === "n8n" ? "Saving…" : "Save"}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>App Authentication</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label>Username</Label>
            <Input value={appUser} onChange={(e) => setAppUser(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>New password</Label>
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep current"
            />
          </div>
          <Button
            size="sm"
            onClick={() => {
              const payload: Record<string, string> = { app_username: appUser };
              if (newPassword) payload.new_password = newPassword;
              save("auth", payload);
              setNewPassword("");
            }}
            disabled={saving === "auth"}
          >
            {saving === "auth" ? "Saving…" : "Save"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
