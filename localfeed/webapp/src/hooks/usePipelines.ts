import useSWR from "swr";
import {
  getAllAssignments,
  getPipeline,
  getPipelineSources,
  getPipelines,
  getSourcePipelines,
} from "@/lib/api";
import type { Assignment, Pipeline, Source } from "@/lib/types";

export function usePipeline(id: string | null) {
  return useSWR<Pipeline>(
    id ? `/api/pipelines/${id}` : null,
    () => getPipeline(id!),
    { refreshInterval: 0 }
  );
}

export function usePipelines() {
  return useSWR<Pipeline[]>("/api/pipelines", getPipelines, { refreshInterval: 30_000 });
}

export function usePipelineSources(pipelineId: string | null) {
  return useSWR<Source[]>(
    pipelineId ? `/api/pipelines/${pipelineId}/sources` : null,
    () => getPipelineSources(pipelineId!),
    { refreshInterval: 30_000 }
  );
}

export function useSourcePipelines(sourceId: string | null) {
  return useSWR<Pipeline[]>(
    sourceId ? `/api/sources/${sourceId}/pipelines` : null,
    () => getSourcePipelines(sourceId!),
    { refreshInterval: 30_000 }
  );
}

export function useAllAssignments() {
  return useSWR<Assignment[]>("/api/pipelines/assignments/all", getAllAssignments, {
    refreshInterval: 30_000,
  });
}
