"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, RefreshCw } from "lucide-react";
import { deleteRelation, triggerSync } from "@/lib/api";
import { useRelations } from "@/hooks/useRelations";
import type { SyncRelation } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RelationModal } from "@/components/RelationModal";

export default function RelationsPage() {
  const { data: relations, mutate } = useRelations();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SyncRelation | undefined>();
  const [syncing, setSyncing] = useState<string | null>(null);

  function openCreate() {
    setEditing(undefined);
    setModalOpen(true);
  }

  function openEdit(r: SyncRelation) {
    setEditing(r);
    setModalOpen(true);
  }

  async function handleDelete(r: SyncRelation) {
    if (!confirm(`Delete relation "${r.name}"?`)) return;
    await deleteRelation(r.id);
    mutate();
    toast.success("Relation deleted");
  }

  async function handleSync(r: SyncRelation) {
    setSyncing(r.id);
    try {
      const result = await triggerSync(r.id);
      toast.success(
        `Sync done: ${result.uploaded} uploaded, ${result.updated} updated, ${result.removed} removed`
      );
      if (result.errors.length) toast.error(`${result.errors.length} error(s) during sync`);
      mutate();
    } catch (e: unknown) {
      toast.error(String(e));
    } finally {
      setSyncing(null);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Sync Relations</h1>
        <Button size="sm" onClick={openCreate}>
          <Plus size={14} className="mr-1" />
          New
        </Button>
      </div>

      {!relations ? (
        <p className="text-muted-foreground text-sm">Loading…</p>
      ) : relations.length === 0 ? (
        <p className="text-muted-foreground text-sm">No sync relations yet. Create one to get started.</p>
      ) : (
        <div className="rounded-lg border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50 text-left">
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Knowledge Base</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2 font-medium">Last synced</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {relations.map((r) => (
                <tr key={r.id} className="border-b last:border-0 hover:bg-muted/30">
                  <td className="px-4 py-2">
                    <Link href={`/relations/${r.id}`} className="font-medium hover:underline">
                      {r.name}
                    </Link>
                    <div className="text-xs text-muted-foreground truncate max-w-[200px]">{r.sharepoint_site_id}</div>
                  </td>
                  <td className="px-4 py-2">{r.owui_kb_name}</td>
                  <td className="px-4 py-2">
                    <Badge variant={r.enabled ? "default" : "secondary"}>
                      {r.enabled ? "active" : "disabled"}
                    </Badge>
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">
                    {r.last_synced_at
                      ? new Date(r.last_synced_at).toLocaleString()
                      : "Never"}
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleSync(r)}
                        disabled={syncing === r.id}
                      >
                        <RefreshCw size={13} className={syncing === r.id ? "animate-spin" : ""} />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openEdit(r)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-destructive"
                        onClick={() => handleDelete(r)}
                      >
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <RelationModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => mutate()}
        existing={editing}
      />
    </div>
  );
}
