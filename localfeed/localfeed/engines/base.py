from __future__ import annotations

from abc import ABC, abstractmethod
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from localfeed.models import RawItem, Source


class SourceEngine(ABC):
    def __init__(self, source: "Source") -> None:
        self.source = source

    @abstractmethod
    async def collect(self) -> list["RawItem"]:
        """Fetch new items from the source."""

    @abstractmethod
    def validate_config(self) -> None:
        """Raise ValueError if the source config is missing required fields."""
