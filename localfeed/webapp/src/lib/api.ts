import type {
  AppConfig,
  FeedItem,
  FeedParams,
  FeedResponse,
  Source,
  SourceCreate,
} from "./types";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json", ...init?.headers },
    ...init,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${res.status}: ${text}`);
  }
  if (res.status === 204 || res.headers.get("content-length") === "0") {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}

// ── Feed ─────────────────────────────────────────────────────────────────────

export function getFeed(params: FeedParams = {}): Promise<FeedResponse> {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  }
  return request<FeedResponse>(`/api/feed?${q}`);
}

export function getFeedItem(id: string): Promise<FeedItem> {
  return request<FeedItem>(`/api/feed/${id}`);
}

export function markRead(id: string, is_read: boolean): Promise<FeedItem> {
  return request<FeedItem>(`/api/feed/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ is_read }),
  });
}

// ── Sources ───────────────────────────────────────────────────────────────────

export function getSources(): Promise<Source[]> {
  return request<Source[]>("/api/sources");
}

export function createSource(data: SourceCreate): Promise<Source> {
  return request<Source>("/api/sources", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function updateSource(
  id: string,
  data: Partial<SourceCreate>
): Promise<Source> {
  return request<Source>(`/api/sources/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function deleteSource(id: string): Promise<void> {
  return request<void>(`/api/sources/${id}`, { method: "DELETE" });
}

export function triggerCollect(id: string): Promise<{ new_items: number }> {
  return request<{ new_items: number }>(`/api/sources/${id}/collect`, {
    method: "POST",
  });
}

// ── Config ────────────────────────────────────────────────────────────────────

export function getConfig(): Promise<AppConfig> {
  return request<AppConfig>("/api/config");
}

export function updateConfig(data: AppConfig): Promise<AppConfig> {
  return request<AppConfig>("/api/config", {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export function getImageUrl(image_path: string | null): string | null {
  if (!image_path) return null;
  return `/${image_path}`;
}
