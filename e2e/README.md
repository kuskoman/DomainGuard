# DomainGuard E2E tests

Test the whole application in a browser: built frontend, API, SSL worker, PostgreSQL and Redis.

```sh
cd backend && docker compose up -d postgres redis && yarn
cd ../frontend && yarn
cd ../e2e && yarn && yarn playwright install chromium

yarn test       # builds and starts everything
yarn test:ui    # interactive mode
```

Data is saved in the `domainguard_e2e_browser` database and Redis database `15`, so development data is not affected.
Other servers can be set with `E2E_POSTGRES_URL` and `E2E_REDIS_URL`. `openssl` is required to create certificates.

## Internet

Whois, RDAP, DNS, crt.sh, monitored hosts and an SMTP server are replaced with a local server (`support/fakeInternet.mjs`), because their data
changes and they are often unavailable. Only network connections are redirected (`support/redirectInternet.cjs`), code of
the application is not mocked. Behaviour of a domain depends on its name, e.g. `expires-5d-*` or `crtsh-down-*`.
