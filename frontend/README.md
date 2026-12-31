# DomainGuard frontend

Vue 3 application without a UI framework, styled with SCSS.

- `src/pages` – pages, routes are generated from file names
- `src/components` – components with their own styles (`<style lang="scss" scoped>`)
- `src/styles` – shared tokens, functions and mixins, available with `@use "@/styles" as *;`
- `src/stores`, `src/composables`, `src/utils` – logic
- `tests` – browser tests with a mocked API

```sh
yarn dev           # http://localhost:4000, needs backend on http://localhost:3000
yarn test          # unit tests
yarn test:browser  # browser tests, backend is not needed (first run: yarn playwright install chromium)
yarn lint
yarn build
```
