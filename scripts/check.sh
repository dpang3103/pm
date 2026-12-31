#!/usr/bin/env bash
# Run all offline backend and frontend checks (Mac and Linux)
set -euo pipefail
cd "$(dirname "$0")/../backend"

uv run ruff check
uv run ruff format --check
uv run ty check
uv run pytest

cd ../frontend
npm run lint
npm run test:unit
npm run test:e2e
