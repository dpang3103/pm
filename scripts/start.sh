#!/usr/bin/env bash
# Build and start the app (Mac and Linux)
set -euo pipefail
cd "$(dirname "$0")/.."

docker build -t pm-app .
docker rm -f pm-app >/dev/null 2>&1 || true
docker run -d --name pm-app --env-file .env -p 127.0.0.1:8000:8000 -v pm-data:/data pm-app >/dev/null

health() { docker inspect -f '{{.State.Health.Status}}' pm-app; }
while [ "$(health)" = starting ]; do sleep 1; done
if [ "$(health)" != healthy ]; then
  docker logs pm-app
  echo "The app failed to start" >&2
  exit 1
fi
echo "Running at http://localhost:8000"
