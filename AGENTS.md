# Leren Typen

## Project overview
Statische HTML/CSS/JS typegame voor kinderen, live op https://dinotypen.nl (Azure Static Web Apps, deploy bij push naar `main`). Geen build-stap, geen bundler, geen npm — alles draait direct in de browser via `file://` of een lokale HTTP-server. Python-scripts voor content-download.

Drie gebruikersprofielen: Emmy, Joris, Mark (hardcoded). Voortgang per profiel opgeslagen in `localStorage`.

## Bestandsstructuur

```
index.html           — Hoofdpagina met tabs: Typen (game + dino-collectie), Vlugge Vogels (#vogels) en Eitjes & Botjes (#puzzel)
dinoadmin.html       — Admin-overzicht van alle dino's (tabel)
birdadmin.html       — Admin Vlugge Vogels: vogeltabel (foto's, licenties, links) + voortgang per profiel (niveaus/vogels instellen, potjes verwijderen, reset)
dino-detail.html     — Detailpagina per dino (?id=<dino-id>; afbeeldingen, stats)
eitjes-uitleg.html   — Uitlegpagina Eitjes & Botjes: regels + alle hint-trucjes met mini-voorbeelden (id per trucje = `HINT_GUIDE[rule].anchor`)
styles.css           — Alle styling voor index.html (incl. thema's)
robots.txt, sitemap.xml — SEO voor dinotypen.nl

src/
  config.js          — Profielen, constanten (levels komen uit data/levels.js)
  theme.js           — Thema's light/dinosaur/dark (localStorage `typing-theme`)
  sound.js           — Geluidjes via Web Audio (synthese, geen bestanden) + geluid-aan/uit-knop
  footprints.js      — Decoratieve dino-voetafdrukken op de achtergrond
  state.js           — localStorage load/save, profielbeheer
  profiles.js        — Profielwidget UI (rondje rechtsboven)
  keyboard.js        — Keyboard-layout rendering (KB_ROWS + renderKeyboard)
  exercise-generator.js — Oefentekst genereren (pool-systeem, varianten a/b/c)
  typing-game.js     — Kern-gamelogica (input, cursor, voortgang, completer)
  bird-levels.js     — Vlugge Vogels: pure logica (niveaus, doelwitten, scores, unlocks, vogels)
  bird-game.js       — Vlugge Vogels: speelveld met vallende letters (requestAnimationFrame, keydown)
  puzzle-logic.js    — Eitjes & Botjes: pure logica (oplossing genereren, solver, aanwijzingen weghalen, validatie, beredeneerde hints)
  puzzle-game.js     — Eitjes & Botjes: bord, klik/rechtsklik/toetsenbord, hints, timer, records
  puzzle-guide.js    — Eitjes & Botjes: tekent de mini-voorbeelden op eitjes-uitleg.html (data-rows/-markers/-target/-answer, data-try)
  bird-detail.js     — Vlugge Vogels: detailkaart per vogel (foto's, feiten, links)
  dino-collection.js — Dino-collectie weergave (rarity-secties)
  dino-modal.js      — Dino-info overlay (tabs: Basis / Extra)
  stats.js           — Highscore-tabel per niveau
  app.js             — Initialisatie en bedrading van alle modules

data/
  dinos.js           — window.DINO_DB: 171 dino's (common/rare/epic/legendary) met stats, beschrijving, links
  dinosaur-pictures.js — window.DINOSAUR_PICTURES_DB: gecachede HTML + globe-URL per dino
  levels.js          — window.TYPING_LEVELS: alle niveaudefinities (1a–16c)
  birds.js           — window.BIRD_DB: 26 vogels met emoji, minScore, feiten, eBird/BOW-code (handmatig onderhouden)
  bird-photos.js     — window.BIRD_PHOTOS: foto's + naamsvermelding per vogel (gegenereerd)
  words.js           — window.WORD_DB: Nederlandse woorden voor oefeningen (alleen a–z, lowercase), incl. window.ANIMAL_WORDS (dierennamen) en window.ANIMAL_PLURALS (meervouden)
  dinosaur-pictures-cache/ — Gecachede afbeeldingen per dino
  images/cards/      — Kaartplaatjes (PNG, gedownload via tools/)
  images/heroes/     — Hero-plaatjes (PNG)
  images/fandom/     — JWA-hybride renders (gebruikt op dino-detail.html)
  images/footprints/ — Voetafdruk-decoraties
  images/birds/      — Vogelfoto's van Wikimedia Commons (gegenereerd)

tests/               — node:test suites (levels, words, exercise-generator, state, stats, dinos, bird-levels, sound, puzzle-logic)
  helpers.js         — Laadt modules in een mock-window zonder browser

tools/
  download_dino_content.py — Downloadt kaart/hero-plaatjes, DinosaurPictures.org cache,
                             Wikimedia Commons aanvulling (< 10 afbeeldingen → Wikimedia)
  download_fandom_renders.py — Eenmalig: JWA-hybride renders van Fandom → images/fandom/
  fetch_jwa_legendaries.py   — Eenmalig: haalt JWA legendary stats op (paleo.gg), print dinos.js-entries
  download_bird_photos.py    — Vogelfoto's uit Engelse Wikipedia-artikelen (Commons, alleen vrije licenties) → images/birds/ + bird-photos.js
```

## Module-architectuur

Alle modules leven in `window.MousePracticeApp` (alias `app`). Laadvolgorde in `index.html`:
```
data/dinos → data/dinosaur-pictures → data/levels → data/words → data/birds →
config → theme → sound → footprints → state → profiles → stats →
dino-modal → dino-collection → keyboard → exercise-generator → typing-game →
bird-levels → bird-detail → bird-game → puzzle-logic → puzzle-game → app
```

**Circulaire afhankelijkheid** tussen `dino-modal` en `dino-collection` is opgelost via `collection.setModal(modal)` dat na beide initialisaties wordt aangeroepen.

**Dino-unlock**: elke voltooide oefening met ≥ 70% accuraatheid (`config.unlockAccuracyThreshold`) ontgrendelt de volgende dino op `unlockOrder`. Het volgende niveau wordt bij voltooiing altijd ontgrendeld, ongeacht accuraatheid.

**Extra-tab unlock**: klik op "Extra" in dino-modal → 4-regel oefening moet ≥ 70% accuraatheid halen → `game.startExtraExercise(callback, onOpenExtra)`.

## Niveausysteem

48 niveaus in 16 groepen: 1a/1b/1c t/m 16a/16b/16c. Groep 1–13 introduceren letters (eerst thuisrij, dan boven/onder), 14 Shift (hoofdletters), 15 `, .`, 16 `: ! ?`. Per groep zijn `letters` (alle bekende letters), `newLetters` (nieuw in deze groep) en `variant` ('a'/'b'/'c') gedefinieerd in `data/levels.js` (`window.TYPING_LEVELS`).

- **a**: elke oefenblok bevat een nieuwe letter
- **b**: ~70% van de blokken bevat een nieuwe letter
- **c**: volledig random uit alle bekende letters

Exercise-generator (`exercise-generator.js`):
- Gebruikt echte woorden uit `WORD_DB` zodra er ≥ 3 woorden passen bij de bekende letters; anders random letterblokken.
- **a/b**: pool van 5–7 herbruikbare blokken; regels vullen met herhaling (kans op herhaling vorig blok: a 35%, b 55%).
- **c**: elk woord los gekozen, geen pool.
- Shift en leestekens worden als decoratie toegevoegd (hoofdletter / leesteken achter het woord), met hogere kans wanneer ze nieuw zijn in de groep.

**Hoofdlettermodus**: schakelaar boven de niveaus (`state.capitals`, per profiel bewaard). `exerciseGenerator.levelForMode(level, capitals)` leidt van elk niveau een versie met Shift af (naam `1a ⇧`); `TYPING_LEVELS` blijft ongewijzigd. ~70% van de blokken krijgt precies één hoofdletter, vooraan; alleen bij willekeurige letterreeksen staat hij soms (15%) verderop. Unlocks zijn gedeeld tussen beide modi, highscores/trend/vaardigheidsniveau zijn gescheiden (`stats.attemptsForMode`).

## Vlugge Vogels (tab)

Space-invaders-achtige modus: letters vallen, typen schiet ze af. Hoofd- en kleine letters door elkaar; `f` ≠ `F`. Hoofdletters worden oranje en iets groter getoond (`.bi-upper`, CSS-variabele `--upper-color` per thema).

- 15 niveaus: 13 afgeleid van de letter-groepen in `TYPING_LEVELS` (variant `a`, alleen a–z). Doelwitlengte groeit: niveau 1–3 losse letters, daarna tot 4 tekens. Combinaties zijn echte woorden uit `WORD_DB` zodra er ≥ 3 woorden van die lengte bij de letters passen, bij voorkeur (70%) een dierennaam uit `ANIMAL_WORDS`; anders random letters. Woorden krijgen alleen vooraan een hoofdletter (60%); losse letters zijn willekeurig hoofd/klein. Vanaf niveau 7 kan er een leesteken achter een woord staan (`, .`, vanaf niveau 10 ook `! ?`). Niveau 14–15 voegen cijfers toe: 60% van de doelwitten is een getal (14: 1–9, 15: 1–99) met een dier, enkelvoud bij 1, anders meervoud uit `ANIMAL_PLURALS` (bv. `3 Apen.`); de spatie telt mee als teken. Doelwitten in een groepje worden op gemeten breedte binnen het veld en zonder overlap geplaatst.
- Eerste getypte letter kiest het laagste passende doelwit en lockt het; volgende letters moeten dat doelwit afmaken.
- 3 levens. Valt een letter op de grond: leven eraf, geluid, en het speelveld wordt leeggemaakt (1 s pauze in spawnen; tempo/golf blijven gelijk). Nieuw in-game *Level* (golf) met grote banner zodra de golf minstens 10 s duurt én er sinds de golfstart minstens zoveel tekens goed getypt zijn als er in de eerste 10 s van de golf verschenen (wie niet bijhoudt, blijft op hetzelfde tempo): valtijd ×0,95 (14 s → min 5 s, ~Level 21), tijd tussen nieuwe letters ×0,96 (1,6 s → min 0,6 s, ~Level 25). Doelwitten komen in groepjes (2, elke 3 golven +1, max 4) tegelijk, verdeeld over 5 banen; de wachttijd tot het volgende groepje is de som van de tijden per doelwit, dus het aantal tekens per minuut is gelijk aan één-voor-één spawnen. Niet verwarren met *Niveau* (letterset).
- Feedback tijdens het spel: +punten bij raak, reeks-toasts (10/25/50/100/200 op rij), live record/medaille-melding, levens-melding, geluidjes (`app.sound.play('<naam>')`; namen staan in `SOUNDS`, een test controleert dat elke gebruikte naam bestaat).
- Score = geraakte letters × (nauwkeurigheid/100)² (`stats.calcScore`).
- Medailles per niveau (`config.birdMedals`); brons opent het volgende niveau.
- Vogels worden in volgorde gespot: een potje met score ≥ `minScore` van de volgende vogel spot hem, maar per niveau maximaal `config.birdsPerLevel` (2). Aantal vogels ≤ niveaus × 2, zodat alles haalbaar is (test bewaakt dit).
- Detailkaart: foto's met naamsvermelding (verplicht voor CC BY/BY-SA), links naar Wikipedia (zoeken op Latijnse naam) en Birds of the World (`bow` = eBird-soortcode). BOW-teksten/foto's niet overnemen: auteursrechtelijk beschermd.
- Vrijgespeelde niveaus (`unlockedLevels`) en gespotte vogels (`spottedBirds: [{ id, level }]`) worden opgeslagen, zodat birdadmin.html ze kan wijzigen; `recordAttempt` werkt ze bij na elk potje. Ontbreken ze (oude data), dan leidt `ensureUnlocks` ze eenmalig af uit `attempts`. Vogels die de admin aanzet hebben `level: null` en tellen niet mee voor de limiet per niveau. Medailles en records komen uit `attempts`.

## Eitjes & Botjes (tab)

Eigen logische puzzel (genre binaire puzzel / Takuzu) op een 6×6-bord met 🥚 en 🦴. Niet naar andere merken/spellen vernoemen of hun uiterlijk kopiëren.

- Regels: per rij en kolom 3 eitjes en 3 botjes; nooit 3 dezelfde naast/onder elkaar; `=` tussen twee vakjes = hetzelfde, `×` = verschillend. Gekleurde vakjes zijn gegeven en niet klikbaar.
- Bediening: klik wisselt leeg → 🥚 → 🦴 → leeg, rechtsklik zet/haalt direct een 🦴, pijltjes + spatie/Enter. Ongedaan maken, Wissen, 💡 Hint, Nieuwe puzzel.
- Generator (`puzzle-logic.js`): random geldige oplossing (backtracking) → alle vakjes gegeven + 14 random markers → aanwijzingen één voor één weghalen (eerst vakjes, dan markers) zolang de logische solver de puzzel nog volledig oplost. De solver doet alleen afgedwongen deducties (tellen, geen drie op een rij, markers, de paarregels uit `pairDeductions`: `=`-paar naast een symbool, `=`-paar in een lijn met al 2 van een symbool, `×`-paar plus 2 van een symbool, en `lineDeductions`: per rij/kolom alle geldige invullingen (3/3, geen drie op een rij, tekentjes binnen de lijn) opsommen; wat in alle invullingen gelijk is, ligt vast; bij Moeilijk ook één stap vooruitkijken), dus als hij klaarkomt is de oplossing uniek en zonder gokken te vinden. Tests controleren dit ook met een brute-force `countSolutions`.
- Moeilijkheid: Makkelijk = minimale puzzel + 6 extra gegeven vakjes; Normaal = minimaal met basis-deducties; Moeilijk = minimaal met vooruitkijken (bij voorkeur een puzzel die basis-deducties alleen níet oplossen).
- Alle functies nemen een optionele `rand` (default `Math.random`) zodat tests deterministisch zijn.
- Hints (`findHint(puzzle, board)` → `{ rule, index, row, col, value, cells, text }`): eerst fouten aanwijzen (`mistake`: regelbreuk met uitleg, anders "klopt niet met de oplossing"), daarna de eenvoudigste afgedwongen stap op het huidige bord, strikt op eenvoud (niet op positie): `marker` → `pair` → `gap` → `count` → `eq-neighbour` → `eq-count` → `x-count` → lijnpatronen `rand` / `bijna-vol` / `paar-in-rij` / `rij-afmaken` (samen `simpleHints`) → `verborgen` (afgeleide =/× tussen cellen, o.a. "twee lege vakjes, nog één van elk nodig", aan elkaar geregen en toegepast in een andere lijn; alleen hint-techniek, niet in de generator-solver) → `lookahead-short` → `lookahead`. Elke regel heeft een label + anker in `HINT_GUIDE`; de hint toont "💡 <label>: …" met een link "Meer uitleg" naar eitjes-uitleg.html#<anker>. Een test controleert dat elk anker bestaat en dat elk voorbeeld met `data-rule` door die regel wordt opgelost. Vooruitkijken kiest de kortste keten naar een tegenspraak (alleen de stappen die echt nodig zijn), noemt rij/kolom 1-based en omlijnt alleen de betrokken vakjes. De hint vult niets in; markering verdwijnt bij de volgende zet.
- Beste tijd en aantal opgeloste puzzels per moeilijkheid per profiel in `typing-puzzle-<profiel>`. Tijd start bij de eerste zet. Alleen oplossingen zonder hints tellen voor het tijdrecord.

## Keyboard-layout (`keyboard.js`)

`KB_ROWS` bevat rijen met toets-strings. **Leading spaces = extra breedte**: elke spatie voegt `KEY_W/16 = 2px` toe aan de basisbreedte van `KEY_W = 32px`.

```js
'   Shift'   // 3 spaties → 32 + 3×2 = 38px breed
'      Backspace'  // 6 spaties → 32 + 6×2 = 44px
```

## Scorberekening

`score = charsPerMinute × (accuracy / 100)²`

Opgeslagen in `state.attempts[]`: `{ ts, level, speed, accuracy, capitals }` (`capitals` ontbreekt bij oude pogingen = gewone modus).

## Profielen & localStorage

| Key | Inhoud |
|-----|--------|
| `typing-profile` | actief profiel-id (`emmy`/`joris`/`mark`) |
| `typing-progress-mark` | voortgang Mark (gemigreerd van `typing-progress`) |
| `typing-progress-emmy` | voortgang Emmy |
| `typing-progress-joris` | voortgang Joris |
| `typing-theme` | gekozen thema (`light`/`dinosaur`/`dark`) |
| `typing-sound` | `off` als geluid uit staat (geldt voor alle profielen) |
| `typing-puzzle-<profiel>` | Eitjes & Botjes: `{ difficulty, bestTimes: { easy/normal/hard: seconden }, solved: { easy/normal/hard: aantal } }` |
| `typing-birds-<profiel>` | Vlugge Vogels: `{ currentLevel, unlockedLevels, spottedBirds: [{ id, level }], attempts: [{ ts, level, score, hits, accuracy, seconds }] }` |

Attempts met > 1000 tekens/min worden bij het laden weggefilterd.

## Tests

```bash
node --test tests/*.test.js
```

Node's ingebouwde test runner, geen packages. `tests/helpers.js` laadt modules zonder DOM; houd pure logica daarom gescheiden van DOM-code (zie `bird-levels.js` vs `bird-game.js`). `node --test tests/` werkt niet op Node 24 (behandelt de map als één bestand).

## Content downloaden

```bash
python tools/download_dino_content.py              # alles
python tools/download_dino_content.py --skip-images  # alleen DinosaurPictures + Wikimedia
python tools/download_dino_content.py --skip-wikimedia  # geen Wikimedia-aanvulling
python tools/download_dino_content.py --force        # herdownload bestaande bestanden
```

## Codeerstijl

- Vanilla JS, geen frameworks, geen TypeScript
- IIFE-patroon: `(function () { ... })()` per module
- Exports via `app.moduleName = { ... }`
- Geen comments tenzij de *waarom* niet vanzelf spreekt
- Geen error handling voor scenario's die niet kunnen voorkomen
- HTML-templating via template literals in JS (geen aparte template-engine)
- CSS: BEM-achtige naamgeving (`dino-rarity-heading`, `kb-key`, `kb-active`)

## Commit-conventies

Groepeer commits functioneel — niet per prompt, maar per afgerond onderdeel:
- Één commit per feature/bugfix/refactor
- Meerdere kleine edits aan hetzelfde onderdeel = één commit
- Formaat: `<werkwoord> <wat>` in het Nederlands of Engels, kort

## Eenmalig vs. structureel

Eenmalige taken (data-import, bulk-download, migratie) mogen quick & dirty — bijv. een plat lijstje URLs, een wegwerp-scriptje, of handmatige stappen. Geen nette abstracties of herbruikbaarheid nodig. Bij twijfel: vraag of iets eenmalig is of structureel moet.

## Wat Claude niet mag doen

- Geen npm, package.json, bundlers, of build-stappen introduceren
- Geen TypeScript of JSX
- Geen externe CDN-links toevoegen
- Geen `console.log` achterlaten
- Geen comments die beschrijven *wat* de code doet (namen zijn zelfverklarend)
- `data/dinos.js`, `data/dinosaur-pictures.js`, `data/dinosaur-pictures-cache/` en `data/bird-photos.js` zijn gegenereerde bestanden — niet handmatig bewerken



# General Guidelines
Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.