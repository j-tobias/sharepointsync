from __future__ import annotations

from copy import copy

from localfeed.engines.base import SourceEngine
from localfeed.engines.rss import RSSEngine
from localfeed.models import RawItem


class RSSHubEngine(SourceEngine):
    def validate_config(self) -> None:
        if not self.source.config.get("base_url"):
            raise ValueError("RSSHub source requires 'base_url'")
        if not self.source.config.get("route"):
            raise ValueError("RSSHub source requires 'route'")

    async def collect(self) -> list[RawItem]:
        base = str(self.source.config["base_url"]).rstrip("/")
        route = "/" + str(self.source.config["route"]).lstrip("/")
        modified = copy(self.source)
        modified.config = {**self.source.config, "url": f"{base}{route}"}
        items = await RSSEngine(modified).collect()
        for item in items:
            item.source_type = "rsshub"
        return items
