import type {
  AppConfig,
  KnowledgeBase,
  ProbeRequest,
  ProbeResponse,
  RelationCreate,
  SyncFile,
  SyncRelation,
  SyncResult,
} from "./types";

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("sps_token");
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const res = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  if (res.status === 401) {
    if (typeof window !== "undefined") {
      localStorage.removeItem("sps_token");
      window.location.href = "/login";
    }
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new Error(`${res.status}: ${text}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function login(username: string, password: string): Promise<void> {
  const data = await request<{ token: string }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
  localStorage.setItem("sps_token", data.token);
}

export function logout(): void {
  request("/api/auth/logout", { method: "POST" }).catch(() => {});
  localStorage.removeItem("sps_token");
}

export const getRelations = () => request<SyncRelation[]>("/api/relations");

export const createRelation = (data: RelationCreate) =>
  request<SyncRelation>("/api/relations", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const updateRelation = (id: string, data: Partial<RelationCreate>) =>
  request<SyncRelation>(`/api/relations/${id}`, {
    method: "PUT",
    body: JSON.stringify(data),
  });

export const deleteRelation = (id: string) =>
  request<void>(`/api/relations/${id}`, { method: "DELETE" });

export const triggerSync = (id: string) =>
  request<SyncResult>(`/api/relations/${id}/sync`, { method: "POST" });

export const getRelationFiles = (id: string) =>
  request<SyncFile[]>(`/api/relations/${id}/files`);

export const toggleFileExclude = (
  relationId: string,
  fileId: string,
  excluded: boolean
) =>
  request<SyncFile>(
    `/api/relations/${relationId}/files/${fileId}/exclude`,
    {
      method: "PUT",
      body: JSON.stringify({ excluded }),
    }
  );

export const getKnowledgeBases = () =>
  request<KnowledgeBase[]>("/api/owui/knowledge-bases");

export const probe = (data: ProbeRequest) =>
  request<ProbeResponse>("/api/probe", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const getConfig = () => request<AppConfig>("/api/config");

export const updateConfig = (data: Partial<AppConfig> & { new_password?: string }) =>
  request<AppConfig>("/api/config", {
    method: "PUT",
    body: JSON.stringify(data),
  });
