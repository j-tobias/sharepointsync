import useSWR from "swr";
import { getRelations } from "@/lib/api";
import type { SyncRelation } from "@/lib/types";

export function useRelations() {
  return useSWR<SyncRelation[]>("/api/relations", getRelations);
}
