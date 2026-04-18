import useSWR from "swr";
import { getFeed } from "@/lib/api";
import type { FeedParams, FeedResponse } from "@/lib/types";

export function useFeed(params: FeedParams = {}) {
  const key = ["/api/feed", JSON.stringify(params)];
  return useSWR<FeedResponse>(key, () => getFeed(params), {
    refreshInterval: 30_000,
    keepPreviousData: true,
  });
}
