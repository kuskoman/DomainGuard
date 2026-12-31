# DomainGuard

DomainGuard is an app designed to monitor domain expiration times.

The application consists of:

- `backend` – API, and a worker that checks SSL certificates and sends emails (the same codebase, separate process)
- `frontend` – Vue application
- `e2e` – tests of the whole application

## Running the application

Docker is required for PostgreSQL and Redis. Prepare the backend:

```sh
cd backend
docker compose up -d
cp .env.example .env
yarn
yarn prisma migrate deploy
yarn prisma generate
```

Then start all processes, each in a separate terminal:

```sh
cd backend && yarn start:dev          # API, http://localhost:3000
cd backend && yarn start:worker:dev   # without it certificates are not checked, and emails are not sent
cd frontend && yarn && yarn dev       # http://localhost:4000
```

Create an account with access to the admin panel, or give the access to an existing user:

```sh
cd backend && yarn build
yarn admin:create admin@example.com   # asks for a password
yarn admin:grant user@example.com
```

Emails sent during development are displayed on http://localhost:8025.

## Domains

- Expiration dates are read from RDAP, and from whois when a registry does not support it. Some registries (e.g. `.de`
  and `.eu`) do not publish them at all.
- Users have to add a TXT record to the DNS of a domain before it is checked. It is disabled in `.env.example` with
  `DOMAIN_VERIFICATION_REQUIRED=false`, and must not be disabled in production, as anyone could use the application to
  scan servers of other people.
- The worker never connects to private and reserved IP addresses.

## Production

- API and worker use the same Docker image, the worker is started with `yarn start:worker`. They can be scaled
  independently.
- Login, registration and password changes are limited to `AUTH_RATE_LIMIT` attempts per minute for each IP address.
  When the API is behind a proxy, `TRUST_PROXY` has to be set (e.g. `1` for a single ingress), otherwise all clients
  share the limit.
- `SMTP_URL`, `EMAIL_FROM` and `FRONTEND_URL` (used in links) have to be set for the worker, otherwise emails are not
  sent.

## Testing

| Tests | Command | Requirements |
| --- | --- | --- |
| Unit | `yarn test` in `backend` or `frontend` | |
| API with a real database | `yarn test:e2e` in `backend` | PostgreSQL, Redis |
| Frontend in a browser, mocked API | `yarn test:browser` in `frontend` | |
| Whole application in a browser | `yarn test` in `e2e` | PostgreSQL, Redis |

Tests use separate databases, so development data is not affected.
