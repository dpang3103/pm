# Scripts

- `start.sh`, `stop.sh`: Mac and Linux
- `start.ps1`, `stop.ps1`: Windows
- `check.sh`: all offline lint, format, type and test checks for both parts; stops at the first failure

Start builds the `pm-app` image and runs it as the `pm-app` container at http://localhost:8000, reading `.env` from the project root. The database lives in the `pm-data` Docker volume, so it survives stop and start.
