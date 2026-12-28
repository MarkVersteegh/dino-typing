# Leren Typen met Dino's

A free touch-typing game for kids, in Dutch. Players learn the keyboard step by step, starting with `f` and `j`, and earn dinosaur cards for each exercise they finish accurately.

Live at **https://dinotypen.nl**.

## Features

- **48 levels in 16 groups**, each group introducing new keys: the home row first, then the top and bottom rows, then Shift, `, .` and `: ! ?`. Exercises switch to real Dutch words (`data/words.js`) once enough words fit the keys learned so far. Every level also has a capitals version, switched on above the level list.
- **Three variants per group:** `a` puts a new key in every block, `b` in about 70% of blocks, and `c` draws at random from every key learned so far.
- **On-screen keyboard** that highlights the next key.
- **Dino collection:** 171 dinosaurs (common, rare, epic, legendary). Finishing an exercise with at least 70% accuracy unlocks the next one. Each dino has an info card, and its "Extra" tab unlocks after a 4-line bonus exercise.
- **Vlugge Vogels tab (`#vogels`):** letters fall from the sky and you shoot them down by typing them exactly, with upper and lower case mixed. It starts with single letters (`f j F J`) and moves on to combinations of up to 4 letters. The pace keeps rising, you have 3 lives, and each level awards bronze, silver and gold medals. Good scores unlock 26 birds, from the dodo to the peregrine falcon, at most two per level. Each bird has a detail card with photos, facts and links to Wikipedia and Birds of the World.
- **Eitjes & Botjes tab (`#puzzel`):** a 6×6 logic puzzle with eggs 🥚 and bones 🦴. Every row and column holds 3 of each, never more than 2 of the same in a line, and `=` / `×` markers between cells mean same / different. Three difficulty levels, every puzzle has exactly one solution that can be found without guessing, and best times are kept per profile. Click cycles a cell, right-click places a bone. The 💡 Hint button points out a mistake or the next cell you can fill, and explains why; only hint-free solves count for the best time. Each hint links to `eitjes-uitleg.html`, which explains every trick with small examples.
- **Highscores and progress:** speed chart, personal bests and a skill scale. Score = characters per minute × (accuracy / 100)².
- **Profiles and themes:** three built-in profiles, each with its own progress in `localStorage`, and light, dinosaur and dark themes.
- **Sound effects:** short synthesised sounds (Web Audio, no audio files). The 🔊 button at the top left turns all sound off.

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
| `eitjes-uitleg.html` | Explanation of every Eitjes & Botjes solving trick, with small examples to try |
| `dinoadmin.html` | Admin table of every dino |
| `birdadmin.html` | Admin for Vlugge Vogels: every bird, and progress per profile |

## Tests

The tests use Node's built-in test runner (Node 18+), with no packages to install:

```bash
node --test tests/*.test.js
```

They cover level definitions, the word list, exercise generation, state loading and migration, score calculation, the dino data, the Vlugge Vogels logic and the Eitjes & Botjes puzzle generator and hints.

## Project structure

```
index.html, dino-detail.html, eitjes-uitleg.html, dinoadmin.html, styles.css
src/          Game modules (vanilla JS, IIFE per module, shared via window.MousePracticeApp)
data/
  levels.js            Level definitions (window.TYPING_LEVELS)
  words.js             Dutch word list for exercises (window.WORD_DB)
  birds.js             Birds for the Vlugge Vogels tab (window.BIRD_DB)
  bird-photos.js       Bird photo credits (generated)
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
python tools/download_bird_photos.py             # bird photos from Wikimedia Commons (free licences only)
```

Bird photos come from Wikimedia Commons under free licences. Each photo's author and licence appear on its bird's detail card.

`data/dinos.js`, `data/dinosaur-pictures.js`, `data/dinosaur-pictures-cache/` and `data/bird-photos.js` are generated: do not edit them by hand.

## Deployment

Every push to `main` deploys the repository root to Azure Static Web Apps (`.github/workflows/deploy.yml`). The workflow needs the `AZURE_STATIC_WEB_APPS_API_TOKEN` secret.
