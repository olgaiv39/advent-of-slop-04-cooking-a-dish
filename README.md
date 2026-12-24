# Draniki

Potatoes. Patience. A little bit of Belarus.

[Open the kitchen](https://olgaiv39.github.io/advent-of-slop-04-cooking-a-dish/) · [Advent of AI Slop, Day 4](https://advent-of-slop.quesma.com/day/4/)

Peel and grate potatoes, keep the settled starch, then fry three pancakes independently. Choose heat, flip each pancake and bring the plate to the table with sour cream, dill and black tea. Download a 1800 × 2400 recipe postcard with the plate you made. The simulation compresses real cooking times.

## Sources and artwork

- [St. Elisabeth Convent, Minsk](https://obitel-minsk.org/en/belarusian-draniki) documents the finely grated potato-and-onion method, retaining settled starch, medium-heat frying and serving with sour cream. The quantities here are for a small household batch.
- [Visit Belarus](https://www.visit-belarus.com/en/dishes_belarusian_cuisine/) documents the dish and its place in Belarusian cuisine.
- [Inspirations for All](https://www.inspirationsforall.com/en/draniki/) provides a second reference for the egg-free, flour-free potato-and-onion variation and approximate frying times.
- Original OpenAI-generated kitchen photograph and isolated ingredients, composited with a procedurally drawn worktop, embroidery-inspired decoration and cooking effects. The sounds are synthesized locally with Web Audio.

## Development

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm build
```

TypeScript, Canvas 2D and Vite. Build output is static. To run `tests/browser.cjs`, install Playwright separately and set `NODE_PATH` to that directory’s `node_modules`. Set `PLAY_URL` to the served production build and optionally set `CHROME_BIN` to Chromium. Set `CAPTURE=1` to record screenshots and the social preview. Browser tests accelerate the simulation clock during frying.

## How it was made

Codex (GPT-6) researched, implemented and tested the experience. The OpenAI image generation tool created the original artwork. The image model version and token totals were unavailable.

## Docker

Run `docker compose up --build` to serve the production build locally. See the [Docker guide](docs/docker.md) for the port, development and validation commands.
