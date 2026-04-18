from __future__ import annotations

from localfeed.pipelines.base import PipelineProcessor
from localfeed.pipelines.llm import LLMPipelineProcessor

_PIPELINE_MAP: dict[str, type[PipelineProcessor]] = {
    "llm": LLMPipelineProcessor,
}

PIPELINE_TYPES = list(_PIPELINE_MAP.keys())


def get_pipeline_processor(pipeline_type: str, config: dict) -> PipelineProcessor:
    cls = _PIPELINE_MAP.get(pipeline_type)
    if not cls:
        raise ValueError(f"Unknown pipeline type: {pipeline_type!r}")
    return cls(config)
