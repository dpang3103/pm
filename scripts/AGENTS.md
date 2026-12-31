# Scripts

- `start.sh`, `stop.sh`: Mac and Linux
- `start.ps1`, `stop.ps1`: Windows
- `check.sh`: all offline lint, format, type and test checks for both parts; stops at the first failure

Start builds the `pm-app` image and runs it as the `pm-app` container at http://localhost:8000, reading `.env` from the project root. The database lives in the `pm-data` Docker volume, so it survives stop and start. Start waits for the image's health check to pass, and prints the logs if it fails.

The app runs as the non-root user `app`. A `pm-data` volume created by an older, root-run image needs its ownership changed once, after building: `docker run --rm -u root -v pm-data:/data pm-app chown -R app:app /data`
