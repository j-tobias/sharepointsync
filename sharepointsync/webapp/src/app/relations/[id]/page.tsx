"use client";

import { use, useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import { toast } from "sonner";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { getRelationFiles, toggleFileExclude, triggerSync } from "@/lib/api";
import { useRelations } from "@/hooks/useRelations";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

export default function RelationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { data: relations } = useRelations();
  const relation = relations?.find((r) => r.id === id);

  const { data: files, mutate: mutateFiles } = useSWR(
    id ? `/api/relations/${id}/files` : null,
    () => getRelationFiles(id)
  );

  const [syncing, setSyncing] = useState(false);

  async function handleSync() {
    setSyncing(true);
    try {
      const result = await triggerSync(id);
      toast.success(
        `Sync done: ${result.uploaded} uploaded, ${result.updated} updated, ${result.removed} removed`
      );
      if (result.errors.length) toast.error(`${result.errors.length} error(s) during sync`);
      mutateFiles();
    } catch (e: unknown) {
      toast.error(String(e));
    } finally {
      setSyncing(false);
    }
  }

  async function handleToggleExclude(fileId: string, excluded: boolean) {
    try {
      await toggleFileExclude(id, fileId, excluded);
      mutateFiles();
    } catch (e: unknown) {
      toast.error(String(e));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <Link href="/relations" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft size={16} />
        </Link>
        <h1 className="text-xl font-semibold">{relation?.name ?? "Relation"}</h1>
        {relation && (
          <Badge variant={relation.enabled ? "default" : "secondary"}>
            {relation.enabled ? "active" : "disabled"}
          </Badge>
        )}
        <div className="flex-1" />
        <Button size="sm" onClick={handleSync} disabled={syncing}>
          <RefreshCw size={13} className={syncing ? "animate-spin mr-1" : "mr-1"} />
          {syncing ? "Syncing…" : "Sync now"}
        </Button>
      </div>

      {relation && (
        <div className="rounded-lg border p-4 text-sm text-muted-foreground flex flex-col gap-1">
          <span><strong className="text-foreground">SharePoint Site ID:</strong> {relation.sharepoint_site_id}</span>
          <span><strong className="text-foreground">Knowledge Base:</strong> {relation.owui_kb_name} <span className="text-xs">({relation.owui_kb_id})</span></span>
          <span><strong className="text-foreground">Interval:</strong> every {relation.sync_interval_minutes} min</span>
          <span><strong className="text-foreground">Last synced:</strong> {relation.last_synced_at ? new Date(relation.last_synced_at).toLocaleString() : "Never"}</span>
        </div>
      )}

      <h2 className="font-medium">Files</h2>

      {!files ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : files.length === 0 ? (
        <p className="text-muted-foreground text-sm">No files tracked yet. Trigger a sync to discover files.</p>
      ) : (
        <div className="rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left">
                <th className="px-4 py-2 font-medium">Filename</th>
                <th className="px-4 py-2 font-medium">Last modified</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Last synced</th>
                <th className="px-4 py-2 font-medium text-center">Excluded</th>
              </tr>
            </thead>
            <tbody>
              {files.map((f) => (
                <tr
                  key={f.id}
                  className={`border-b last:border-0 hover:bg-muted/30 ${f.excluded ? "opacity-50" : ""}`}
                >
                  <td className="px-4 py-2">
                    <a
                      href={f.web_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline"
                    >
                      {f.filename}
                    </a>
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {f.sharepoint_last_modified
                      ? new Date(f.sharepoint_last_modified).toLocaleString()
                      : "—"}
                  </td>
                  <td className="px-4 py-2">
                    {f.excluded ? (
                      <Badge variant="secondary">excluded</Badge>
                    ) : f.owui_file_id ? (
                      <Badge variant="default">synced</Badge>
                    ) : (
                      <Badge variant="outline">pending</Badge>
                    )}
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {f.last_synced_at ? new Date(f.last_synced_at).toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-2 text-center">
                    <Switch
                      checked={f.excluded}
                      onCheckedChange={(checked) => handleToggleExclude(f.id, checked)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
