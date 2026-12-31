#!/usr/bin/env bash
# Stop the app (Mac and Linux). Data is kept in the pm-data volume.
set -euo pipefail

docker rm -f pm-app >/dev/null
echo "Stopped"
