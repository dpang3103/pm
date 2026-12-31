# Scripts

- `start.sh`, `stop.sh`: Mac and Linux
- `start.ps1`, `stop.ps1`: Windows

Start builds the `pm-app` image and runs it as the `pm-app` container at http://localhost:8000, reading `.env` from the project root. The database lives in the `pm-data` Docker volume, so it survives stop and start.
