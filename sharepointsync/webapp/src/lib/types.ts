export interface SyncRelation {
  id: string;
  name: string;
  sharepoint_site_id: string;
  owui_kb_id: string;
  owui_kb_name: string;
  enabled: boolean;
  sync_interval_minutes: number;
  last_synced_at: string | null;
  created_at: string;
}

export interface RelationCreate {
  name: string;
  sharepoint_site_id: string;
  owui_kb_id: string;
  owui_kb_name: string;
  enabled: boolean;
  sync_interval_minutes: number;
}

export interface SyncFile {
  id: string;
  relation_id: string;
  sharepoint_file_id: string;
  sharepoint_etag: string;
  filename: string;
  web_url: string;
  owui_file_id: string | null;
  sharepoint_last_modified: string;
  last_synced_at: string | null;
  excluded: boolean;
  created_at: string;
}

export interface KnowledgeBase {
  id: string;
  name: string;
  description: string | null;
}

export interface SyncResult {
  uploaded: number;
  updated: number;
  removed: number;
  skipped: number;
  errors: string[];
}

export interface ProbeRequest {
  sharepoint_site_id: string;
  owui_kb_id: string;
}

export interface ProbeResponse {
  sharepoint_ok: boolean;
  owui_kb_ok: boolean;
  sharepoint_error: string | null;
  owui_kb_error: string | null;
}

export interface AppConfig {
  owui_base_url: string;
  owui_api_key: string;
  n8n_base_url: string;
  n8n_username: string;
  n8n_password: string;
  app_username: string;
}
