from __future__ import annotations

import json
import logging

from openai import AsyncOpenAI

from localfeed.models import PipelineResult, RawItem
from localfeed.pipelines.base import PipelineProcessor

logger = logging.getLogger(__name__)

_DEFAULT_PROMPT = """\
You are a news classifier. Analyze the following article and respond with ONLY valid JSON.

Title: {title}
Content: {content}

Respond with exactly this JSON structure (no markdown, no explanation):
{{"summary": "2-3 sentence factual summary", "category": "one of: technology|politics|science|business|culture|sports|health|other", "tags": ["tag1", "tag2", "tag3"]}}"""

_CATEGORIES = frozenset(
    {"technology", "politics", "science", "business", "culture", "sports", "health", "other"}
)


class LLMPipelineProcessor(PipelineProcessor):
    """Configurable LLM pipeline. Config keys:
      base_url       – OpenAI-compatible endpoint (e.g. LiteLLM)
      api_key        – API key
      model          – model ID
      prompt         – (optional) custom Jinja-style {title}/{content} template
      output_fields  – comma-separated subset of: summary,category,tags  (default: all)
      temperature    – float (default 0.2)
    """

    async def process(self, item: RawItem) -> PipelineResult:
        base_url: str = self.config.get("base_url", "http://localhost:4100/v1")
        api_key: str = self.config.get("api_key", "")
        model: str = self.config.get("model", "")
        prompt_tmpl: str = self.config.get("prompt", _DEFAULT_PROMPT)
        temperature: float = float(self.config.get("temperature", 0.2))
        output_fields = {
            f.strip()
            for f in self.config.get("output_fields", "summary,category,tags").split(",")
            if f.strip()
        }

        placeholders = {
            "title": item.title or "(no title)",
            "content": item.content[:2000] if item.content else "",
            "url": item.url or "",
            "author": item.author or "",
            "source_type": item.source_type,
            "published_at": item.published_at.isoformat() if item.published_at else "",
            "raw": json.dumps(item.raw, ensure_ascii=False),
        }
        prompt = prompt_tmpl
        for key, value in placeholders.items():
            prompt = prompt.replace(f"{{{key}}}", value)

        try:
            client = AsyncOpenAI(base_url=base_url, api_key=api_key)
            response = await client.chat.completions.create(
                model=model,
                messages=[{"role": "user", "content": prompt}],
                response_format={"type": "json_object"},
                temperature=temperature,
            )
            data = json.loads(response.choices[0].message.content or "{}")

            category = str(data.get("category", "other"))
            if category not in _CATEGORIES:
                category = "other"

            return PipelineResult(
                summary=str(data.get("summary", "")) if "summary" in output_fields else "",
                category=category if "category" in output_fields else "other",
                tags=(
                    [str(t) for t in data.get("tags", []) if t][:10]
                    if "tags" in output_fields
                    else []
                ),
                raw_output=data,
            )
        except Exception as exc:
            logger.warning("LLM pipeline failed for '%s': %s", item.title, exc)
            return PipelineResult()
