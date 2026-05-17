# Health Sync Backend

Spring Boot backend for syncing daily wearable health metrics from the React Native app.

## Run Locally

Start MySQL:

```powershell
docker compose up -d
```

Run the app:

```powershell
mvn spring-boot:run
```

The default API base URL is `http://localhost:8080`.

## API

Upload a metric sync batch:

```http
POST /api/v1/metric-sync/batches
Content-Type: application/json

{
  "userId": "4f6b06fb-45f9-4275-a0dd-85afd3cf2863",
  "metrics": [
    { "metric": "steps", "date": "2026-05-17", "value": 8123 }
  ]
}
```

Read today's snapshot:

```http
GET /api/v1/users/{userId}/metrics/today
```

Read metric history:

```http
GET /api/v1/users/{userId}/metrics/{metric}?from=2026-05-01&to=2026-05-17
```

## Configuration

Override defaults with environment variables:

- `DB_URL`
- `DB_USERNAME`
- `DB_PASSWORD`
- `SERVER_PORT`

## Metric Sync Smoke Path

1. Start MySQL from this directory:

```powershell
docker compose up -d
```

2. Start the Metric Sync Service:

```powershell
mvn spring-boot:run
```

3. In the mobile app settings, save the API endpoint that reaches this service from the device or emulator. Android emulators usually need `http://10.0.2.2:8080`; a physical device needs the host machine LAN address, for example `http://192.168.1.20:8080`.

4. Run manual sync from the mobile dashboard. At least one Local Cache Daily Metric should upload through `POST /api/v1/metric-sync/batches`.

5. Confirm the uploaded Server Record through history:

```powershell
Invoke-RestMethod "http://localhost:8080/api/v1/users/<mobile-user-id>/metrics/steps?from=2026-05-01&to=2026-05-17"
```

6. Run manual sync again after changing the same local Daily Metric value. Re-read the history endpoint and confirm the same user, metric, and date returns one Server Record with the updated value rather than a duplicate row.
