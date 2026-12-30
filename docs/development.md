# Development

**CI profile** Basic

Use Node from `.nvmrc` and pnpm from `package.json` (pnpm@11.5.2). Install dependencies with `pnpm install --frozen-lockfile`. Use `pnpm dev` for local work and `pnpm build` for the production bundle. The build already includes the TypeScript check.

## Checks

- `pnpm test` runs the deterministic kitchen model tests.

CI validates the compiled HTML, repository-relative entry assets, Advent badge and social preview. Browser checks use Playwright 1.58.2 and the hosted Ubuntu Chrome build (the runner version is logged) at the GitHub Pages repository subpath. Basic checks use a desktop viewport.
- `CAPTURE=1 PLAY_URL="$url" node tests/browser.cjs`

To run the smoke test locally, install `playwright@1.58.2` with npm in a temporary directory, run its `playwright install chromium`, and set `NODE_PATH` to that directory’s `node_modules`. Build the site, copy `dist` into a directory named `advent-of-slop-04-cooking-a-dish` under the HTTP server root, and run `node scripts/ci-browser.cjs http://127.0.0.1:4173/advent-of-slop-04-cooking-a-dish/`. Set `VITE_SITE_URL` to the canonical Pages URL when building for release.

## Kitchen transitions

| Stage | Legal actions and completion |
| --- | --- |
| Welcome | Start a fresh kitchen. Restart clears progress and begins at Peel. |
| Peel | Select any of the three potatoes. Each takes seven strokes. A peeled potato cannot be peeled again. Completing all three opens Grate. |
| Grate | Grate the onion for five strokes, then grate the peeled potatoes for fourteen. The last stroke opens Drain. |
| Drain | Set moisture from 20 to 92 percent. Return the settled starch once to open Season. Dry and wet mixtures remain playable. |
| Season | Add salt once. Six stirs with the starch and salt in the bowl open Heat. |
| Heat | Adjust the heat and add oil once. The first valid spoonful opens Fry. A cold or switched-off pan is allowed. |
| Fry | Spoon into an empty slot. Flip a pancake in the pan, lift it at any stage of browning, or return or replace a plated pancake. Only the side touching the pan browns. Three plated pancakes permit serving and turn the heat off. |
| Serve | Add cream and tea once. Dill can be toggled. Cream and tea permit moving to Table. |
| Table | Read the completed assessment or restart. Cooking actions leave the finished batch untouched. |

Heating uses elapsed seconds in Heat and Fry, with the existing 240-second per-update cap. Flip and spoon timestamps are nonnegative milliseconds. Early flipping, undercooking, burning and poor drainage remain part of the assessment.

## Review and release

Open a pull request targeting main. Initial topic-branch pushes run the build and model checks. The Basic browser smoke also runs on topic pushes. CI evidence is attached to the workflow run. Use the manual CI audit input when reviewing pnpm advisories.

The owner merges after review. Publish runs the shared validation, uploads the tested artifact and deploys from main. The dependent verification job checks the expected release SHA and critical asset hashes after a bounded propagation period. If live verification fails after deployment succeeded, inspect the Pages URL and release marker in the verification log before retrying Publish. Checkout and validation use read-only permissions. The production URL is [Draniki](https://olgaiv39.github.io/advent-of-slop-04-cooking-a-dish/).
