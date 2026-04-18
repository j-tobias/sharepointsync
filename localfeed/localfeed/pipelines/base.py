from __future__ import annotations

from abc import ABC, abstractmethod

from localfeed.models import PipelineResult, RawItem


class PipelineProcessor(ABC):
    def __init__(self, config: dict) -> None:
        self.config = config

    @abstractmethod
    async def process(self, item: RawItem) -> PipelineResult:
        ...
