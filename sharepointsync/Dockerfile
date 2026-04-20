FROM python:3.13-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv

WORKDIR /app

COPY pyproject.toml uv.lock* ./
RUN uv sync --frozen --no-dev

COPY sharepointsync/ sharepointsync/
COPY main.py .

RUN mkdir -p /app/data

EXPOSE 8020

CMD ["uv", "run", "python", "main.py"]
