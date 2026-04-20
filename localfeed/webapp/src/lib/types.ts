export type SourceType = "rss" | "bluesky" | "email" | "instagram" | "rsshub";

export interface Source {
  id: string;
  name: string;
  type: SourceType;
  config: Record<string, string | number | boolean>;
  enabled: boolean;
  interval_minutes: number;
  last_collected_at: string | null;
  created_at: string;
}

export interface FeedItem {
  id: string;
  source_id: string;
  source_type: SourceType;
  title: string | null;
  content: string;
  url: string | null;
  author: string | null;
  published_at: string | null;
  collected_at: string;
  tags: string[];
  summary: string | null;
  category: string | null;
  image_url: string | null;
  image_path: string | null;
  is_read: boolean;
  pipeline_outputs: Record<string, PipelineOutput>;
  raw: Record<string, unknown>;
}

export interface PipelineOutput {
  name: string;
  summary?: string;
  category?: string;
  tags?: string[];
  [key: string]: unknown;
}

export interface FeedResponse {
  items: FeedItem[];
  total: number;
  page: number;
  limit: number;
}

export type AppConfig = Record<string, string>;

export interface InstagramCredential {
  username: string;
  password: string;
}

export interface SourceCreate {
  name: string;
  type: SourceType;
  config: Record<string, string | number | boolean>;
  enabled: boolean;
  interval_minutes: number;
}

export type PipelineType = "llm";

export interface Pipeline {
  id: string;
  name: string;
  type: PipelineType;
  config: Record<string, string | number | boolean>;
  enabled: boolean;
  created_at: string | null;
}

export interface PipelineCreate {
  name: string;
  type: PipelineType;
  config: Record<string, string | number | boolean>;
  enabled: boolean;
}

export interface PipelineUpdate {
  name?: string;
  config?: Record<string, string | number | boolean>;
  enabled?: boolean;
}

export interface Assignment {
  source_id: string;
  pipeline_id: string;
}

export interface FeedParams {
  source_id?: string;
  category?: string;
  tag?: string;
  search?: string;
  sort?: string;
  order?: string;
  page?: number;
  limit?: number;
}
