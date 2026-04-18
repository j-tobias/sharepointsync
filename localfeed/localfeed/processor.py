from __future__ import annotations

import json
import logging

from openai import AsyncOpenAI

from localfeed.models import ProcessorResult, RawItem

logger = logging.getLogger(__name__)

_CATEGORIES = (
    "technology", "politics", "science", "business",
    "culture", "sports", "health", "other",
)

_PROMPT_TEMPLATE = """\
You are a news classifier. Analyze the following article and respond with ONLY valid JSON.

Title: {title}
Content: {content}

Respond with exactly this JSON structure (no markdown, no explanation):
{{"summary": "2-3 sentence factual summary", "category": "one of: technology|politics|science|business|culture|sports|health|other", "tags": ["tag1", "tag2", "tag3"]}}"""


class Processor:
    def __init__(self, base_url: str, api_key: str, model: str) -> None:
        self._base_url = base_url
        self._api_key = api_key
        self._model = model

    def _make_client(self) -> AsyncOpenAI:
        return AsyncOpenAI(base_url=self._base_url, api_key=self._api_key)

    async def process(self, item: RawItem) -> ProcessorResult:
        title = item.title or "(no title)"
        content = item.content[:2000] if item.content else ""
        prompt = _PROMPT_TEMPLATE.format(title=title, content=content)

        try:
            client = self._make_client()
            response = await client.chat.completions.create(
                model=self._model,
                messages=[{"role": "user", "content": prompt}],
                response_format={"type": "json_object"},
                temperature=0.2,
            )
            raw = response.choices[0].message.content or "{}"
            data = json.loads(raw)
            return ProcessorResult(
                summary=str(data.get("summary", "")),
                category=str(data.get("category", "other")),
                tags=[str(t) for t in data.get("tags", []) if t][:10],
            )
        except Exception as exc:
            logger.warning("LLM processing failed for item '%s': %s", item.title, exc)
            return ProcessorResult(summary="", category="other", tags=[])

    def update_credentials(self, base_url: str, api_key: str, model: str) -> None:
        self._base_url = base_url
        self._api_key = api_key
        self._model = model
