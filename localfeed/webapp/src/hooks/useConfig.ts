import useSWR from "swr";
import { getConfig } from "@/lib/api";
import type { AppConfig } from "@/lib/types";

export function useConfig() {
  return useSWR<AppConfig>("/api/config", getConfig);
}
