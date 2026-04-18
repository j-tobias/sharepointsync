import useSWR from "swr";
import { getSources } from "@/lib/api";
import type { Source } from "@/lib/types";

export function useSources() {
  return useSWR<Source[]>("/api/sources", getSources);
}
