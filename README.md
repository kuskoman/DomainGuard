# DomainGuard

DomainGuard is an app designed to monitor domain expiration times.

## Running the application

The app requires installed docker-compose.
Head to the `backend/` directory and run:

```sh
docker-compose up -d
```

Then, copy `.env.example` file to `.env`:

```sh
cp .env.example .env
```

Now you can run backend:

```sh
yarn start:dev
```

After starting backend you can start frontend application:

```sh
cd frontend && yarn dev
```

## Testing

Unit tests do not need any services:

```sh
cd backend && yarn test
cd frontend && yarn test
```

End-to-end tests need PostgreSQL and Redis from `backend/docker-compose.yml`. They use a separate
database (`domainguard_e2e`) and Redis database (`1`), so development data is not affected.
Calls to whois, crt.sh and monitored hosts are mocked.

```sh
# API
cd backend && yarn test:e2e

# browser, starts both backend and frontend
cd frontend && yarn playwright install chromium && yarn test:e2e
```

Tests marked with `it.failing` / `test.fail` document known bugs. They start to fail when the bug is
fixed, and then the marker should be removed.
