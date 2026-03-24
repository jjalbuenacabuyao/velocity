# Velocity Server

## Docker deployment

1. Copy `.env.example` to `.env`.
2. Update at least `SUPABASE_ISSUER` and `CORS_ALLOWED_ORIGIN` in `.env`.
3. Start the stack:

```bash
docker compose up --build -d
```

The API will be available on `http://localhost:${APP_PORT}` and the container exposes:

- `GET /health` for liveness checks
- the existing HTTP API controllers
- the SignalR hubs already mapped by the app

## Runtime configuration

The service now supports these deployment-oriented settings through `appsettings` or environment variables:

- `ConnectionStrings__DefaultConnection`
- `POSTGRES_HOST`
- `POSTGRES_PORT`
- `Supabase__Issuer`
- `Supabase__Audience`
- `Cors__AllowedOrigins__0` (add more origins with `__1`, `__2`, and so on)
- `Deployment__ApplyMigrationsOnStartup`
- `Deployment__MigrationMaxAttempts`
- `Deployment__MigrationRetryDelaySeconds`
- `ForwardedHeaders__Enabled`
- `ForwardedHeaders__TrustAllProxies`

`docker-compose.yml` starts both the API and PostgreSQL, waits for the database health check, and applies EF Core migrations automatically on app startup.
