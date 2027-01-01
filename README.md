# Process Board

A tool for mapping how work gets done and finding where automation could help.

**Status:** early development. All companies, people and data shown are made up.

## Run it

Needs Node 22.22.2 or later.

```bash
npm install
npm run dev
```

Then open http://localhost:3000.

## See it as someone else

In development, use **View as** at the bottom of the sidebar to switch between sample people with different roles. A production build hides it unless you set `DEMO_ROLES=1`.

## Check it

```bash
npm test                          # unit tests
npm run lint
npm run typecheck
npx playwright install chromium   # once
npm run e2e                       # browser and accessibility checks
```

GitHub runs all of these on every push to `main` and every pull request.
