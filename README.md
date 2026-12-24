# Typen Leren met Dino's

A free touch-typing game for kids, in Dutch. Players learn the keyboard step by step, starting with `f` and `j`, and earn dinosaur cards for each exercise they finish accurately.

Live at **https://dinotypen.nl**.

## Features

- **48 levels in 16 groups**, each group introducing new keys: the home row first, then the top and bottom rows, then Shift, `, .` and `: ! ?`. Exercises switch to real Dutch words (`data/words.js`) once enough words fit the keys learned so far.
- **Three variants per group:** `a` puts a new key in every block, `b` in about 70% of blocks, and `c` draws at random from every key learned so far.
- **On-screen keyboard** that highlights the next key.
- **Dino collection:** 171 dinosaurs (common, rare, epic, legendary). Finishing an exercise with at least 70% accuracy unlocks the next one. Each dino has an info card, and its "Extra" tab unlocks after a 4-line bonus exercise.
- **Highscores and progress:** speed chart, personal bests and a skill scale. Score = characters per minute × (accuracy / 100)².
- **Profiles and themes:** three built-in profiles, each with its own progress in `localStorage`, and light, dinosaur and dark themes.

## Running locally

No build step and no dependencies. Open `index.html` in a browser, or serve the folder:

```bash
python -m http.server 8000
# open http://localhost:8000
```

| Page | Purpose |
|------|---------|
| `index.html` | The game, highscores and collection |
| `dino-detail.html?id=<dino-id>` | Detail page for a dino (images, stats) |
| `dinoadmin.html` | Admin table of every dino |

## Tests

The tests use Node's built-in test runner (Node 18+), with no packages to install:

```bash
node --test tests/*.test.js
```

They cover level definitions, the word list, exercise generation, state loading and migration, score calculation and the dino data.

## Project structure

```
index.html, dino-detail.html, dinoadmin.html, styles.css
src/          Game modules (vanilla JS, IIFE per module, shared via window.MousePracticeApp)
data/
  levels.js            Level definitions (window.TYPING_LEVELS)
  words.js             Dutch word list for exercises (window.WORD_DB)
  dinos.js             Dino database (generated)
  dinosaur-pictures.js Cached DinosaurPictures.org data (generated)
  images/              Card, hero, fandom and footprint images
tests/        node:test suites
tools/        Python scripts for downloading content
```

See [AGENTS.md](AGENTS.md) for the module architecture, load order, keyboard layout and coding conventions.

## Content tools

Python 3, standard library only:

```bash
python tools/download_dino_content.py            # card/hero images, DinosaurPictures.org cache, Wikimedia top-up
python tools/download_dino_content.py --force    # re-download existing files
python tools/download_fandom_renders.py          # one-off: JWA hybrid renders
python tools/fetch_jwa_legendaries.py            # one-off: prints dinos.js entries for JWA legendaries
```

`data/dinos.js`, `data/dinosaur-pictures.js` and `data/dinosaur-pictures-cache/` are generated: do not edit them by hand.

## Deployment

Every push to `main` deploys the repository root to Azure Static Web Apps (`.github/workflows/deploy.yml`). The workflow needs the `AZURE_STATIC_WEB_APPS_API_TOKEN` secret.
