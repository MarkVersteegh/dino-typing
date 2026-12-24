const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('./helpers');

const env = createEnv();
const app = env.window.MousePracticeApp;
const logic = app.birdLevels;
const birds = env.window.BIRD_DB;
const medals = app.config.birdMedals;
const levels = logic.buildLevels(app.config.levels, env.window.WORD_DB, env.window.ANIMAL_WORDS);

function attempt(level, score) {
    return { ts: '2026-12-24T10:00:00.000Z', level, score, hits: score, accuracy: 100, seconds: 30 };
}

function derive(attempts, extra = {}) {
    const progress = { currentLevel: 0, attempts, ...extra };
    logic.ensureUnlocks(progress, birds, levels.length, medals[0].score, app.config.birdsPerLevel);
    return progress;
}

function spottedIds(attempts) {
    return derive(attempts).spottedBirds.map(s => s.id);
}

describe('buildLevels', () => {
    it('has one level per letter group (13)', () => {
        assert.strictEqual(levels.length, 13);
    });

    it('starts with f and j only', () => {
        assert.deepStrictEqual(levels[0].letters, ['f', 'j']);
    });

    it('contains only lowercase a-z letters', () => {
        for (const l of levels) {
            assert.ok(l.letters.every(c => /^[a-z]$/.test(c)), `level ${l.name}`);
            assert.ok(l.newLetters.length > 0, `level ${l.name} has no new letters`);
            assert.ok(l.newLetters.every(c => l.letters.includes(c)), `level ${l.name}`);
        }
    });

    it('ends with all 26 letters', () => {
        assert.strictEqual(levels[levels.length - 1].letters.length, 26);
    });

    it('target length grows from single letters to combinations', () => {
        assert.strictEqual(levels[0].maxTargetLength, 1);
        assert.ok(levels[levels.length - 1].maxTargetLength > 1);
        for (let i = 1; i < levels.length; i++) {
            assert.ok(levels[i].maxTargetLength >= levels[i - 1].maxTargetLength);
        }
    });
});

describe('generateTarget', () => {
    it('uses only level letters, in both cases, within max length', () => {
        for (const level of levels) {
            const allowed = new Set([...level.letters, ...level.letters.map(c => c.toUpperCase())]);
            for (let i = 0; i < 200; i++) {
                const t = logic.generateTarget(level);
                const letters = level.punctuation.includes(t[t.length - 1]) ? t.slice(0, -1) : t;
                assert.ok(letters.length >= 1 && letters.length <= level.maxTargetLength, `"${t}" on ${level.name}`);
                assert.ok([...letters].every(c => allowed.has(c)), `"${t}" on ${level.name}`);
            }
        }
    });

    it('mixes lowercase and uppercase', () => {
        const all = Array.from({ length: 200 }, () => logic.generateTarget(levels[0])).join('');
        assert.match(all, /[a-z]/);
        assert.match(all, /[A-Z]/);
    });

    it('uses real words for combinations once enough words fit the level', () => {
        const last = levels[levels.length - 1];
        const words = new Set(env.window.WORD_DB);
        const combos = Array.from({ length: 300 }, () => logic.generateTarget(last)).filter(t => t.length > 1);
        assert.ok(combos.length > 0);
        const bare = t => t.replace(/[,.!?]$/, '').toLowerCase();
        assert.ok(combos.every(t => words.has(bare(t))), combos.find(t => !words.has(bare(t))));
    });

    it('capitalizes words only at the start, and sometimes not at all', () => {
        const combos = Array.from({ length: 300 }, () => logic.generateTarget(levels[levels.length - 1])).filter(t => t.length > 1);
        assert.ok(combos.every(t => t.slice(1) === t.slice(1).toLowerCase()), combos.find(t => t.slice(1) !== t.slice(1).toLowerCase()));
        assert.ok(combos.some(t => /^[A-Z]/.test(t)));
        assert.ok(combos.some(t => /^[a-z]/.test(t)));
    });

    it('adds punctuation only at the end of words, from level 7 on', () => {
        assert.deepStrictEqual(levels[5].punctuation, []);
        assert.deepStrictEqual(levels[6].punctuation, [',', '.']);
        assert.deepStrictEqual(levels[levels.length - 1].punctuation, [',', '.', '!', '?']);
        const targets = Array.from({ length: 400 }, () => logic.generateTarget(levels[levels.length - 1]));
        assert.ok(targets.some(t => /[,.!?]$/.test(t)));
        assert.ok(targets.every(t => !/[,.!?]./.test(t)), targets.find(t => /[,.!?]./.test(t)));
    });

    it('prefers animal names where they fit', () => {
        const last = levels[levels.length - 1];
        const animals = new Set(env.window.ANIMAL_WORDS);
        const combos = Array.from({ length: 3000 }, () => logic.generateTarget(last)).filter(t => t.length > 1);
        const animalShare = combos.filter(t => animals.has(t.replace(/[,.!?]$/, '').toLowerCase())).length / combos.length;
        assert.ok(animalShare > 0.6, `animal share ${animalShare}`);
    });

    it('falls back to random letters without words', () => {
        const plain = logic.buildLevels(app.config.levels)[levels.length - 1];
        assert.deepStrictEqual(plain.wordsByLength, {});
        const t = Array.from({ length: 50 }, () => logic.generateTarget(plain)).find(x => x.length > 1);
        assert.ok(t);
    });

    it('never repeats the same character twice in a row in random letters', () => {
        const plain = logic.buildLevels(app.config.levels)[levels.length - 1];
        for (let i = 0; i < 500; i++) {
            const t = logic.generateTarget(plain);
            for (let j = 1; j < t.length; j++) assert.notStrictEqual(t[j], t[j - 1], t);
        }
    });
});

describe('number levels', () => {
    const all = logic.buildLevels(app.config.levels, env.window.WORD_DB, env.window.ANIMAL_WORDS, env.window.ANIMAL_PLURALS);
    const numberLevels = all.slice(levels.length);
    const phrase = /^(\d+) ([A-Z][a-z]+)([,.!?]?)$/;

    it('adds two number levels after the letter levels', () => {
        assert.deepStrictEqual(numberLevels.map(l => [l.name, l.maxNumber]), [['14', 9], ['15', 99]]);
    });

    it('makes phrases like "3 Apen." with singular for 1 and plural otherwise', () => {
        const plurals = env.window.ANIMAL_PLURALS;
        const singulars = new Set(Object.keys(plurals));
        const pluralSet = new Set(Object.values(plurals));
        for (const level of numberLevels) {
            const phrases = Array.from({ length: 400 }, () => logic.generateTarget(level)).map(t => t.match(phrase)).filter(Boolean);
            assert.ok(phrases.length > 100);
            const others = Array.from({ length: 400 }, () => logic.generateTarget(level)).filter(t => !phrase.test(t));
            assert.ok(others.every(t => !/\d/.test(t)), others.find(t => /\d/.test(t)));
            for (const [, n, animal] of phrases) {
                const num = Number(n);
                assert.ok(num >= 1 && num <= level.maxNumber, n);
                assert.ok((num === 1 ? singulars : pluralSet).has(animal.toLowerCase()), `${n} ${animal}`);
            }
        }
    });

    it('has valid plurals for known animals, typeable with a-z only', () => {
        for (const [singular, plural] of Object.entries(env.window.ANIMAL_PLURALS)) {
            assert.ok(env.window.ANIMAL_WORDS.includes(singular), singular);
            assert.match(plural, /^[a-z]+$/);
        }
    });
});

describe('scores and unlocks', () => {
    it('finalScore penalises inaccuracy', () => {
        assert.strictEqual(logic.finalScore(100, 100), 100);
        assert.strictEqual(logic.finalScore(100, 50), 25);
    });

    it('bestScore filters by level', () => {
        const attempts = [attempt(0, 10), attempt(1, 40), attempt(0, 30)];
        assert.strictEqual(logic.bestScore(attempts, 0), 30);
        assert.strictEqual(logic.bestScore(attempts), 40);
        assert.strictEqual(logic.bestScore([], 0), 0);
    });

    it('medalIndex returns highest reached medal', () => {
        assert.strictEqual(logic.medalIndex(0, medals), -1);
        assert.strictEqual(logic.medalIndex(medals[0].score, medals), 0);
        assert.strictEqual(logic.medalIndex(medals[2].score + 1, medals), 2);
    });

    it('unlocks the next level only after bronze on the previous one', () => {
        const bronze = medals[0].score;
        assert.strictEqual(derive([]).unlockedLevels, 1);
        assert.strictEqual(derive([attempt(0, bronze - 1)]).unlockedLevels, 1);
        assert.strictEqual(derive([attempt(0, bronze)]).unlockedLevels, 2);
        assert.strictEqual(derive([attempt(0, bronze), attempt(2, 999)]).unlockedLevels, 2);
        assert.strictEqual(derive(levels.map((_, i) => attempt(i, 999))).unlockedLevels, levels.length);
    });
});

describe('birds', () => {
    const perLevel = app.config.birdsPerLevel;

    it('BIRD_DB has unique ids and ascending thresholds starting at 0', () => {
        assert.strictEqual(birds[0].minScore, 0);
        assert.strictEqual(new Set(birds.map(b => b.id)).size, birds.length);
        for (let i = 1; i < birds.length; i++) assert.ok(birds[i].minScore > birds[i - 1].minScore);
    });

    it('every bird can be earned: at most levels × birdsPerLevel birds, and no more than 30', () => {
        assert.ok(birds.length <= levels.length * perLevel);
        assert.ok(birds.length <= 30);
    });

    it('every bird has the fields the detail card needs', () => {
        for (const b of birds) {
            for (const key of ['name', 'emoji', 'latin', 'bow', 'fact', 'habitat', 'food', 'didYouKnow']) {
                assert.ok(b[key], `${b.id} missing ${key}`);
            }
        }
    });

    it('no birds spotted before the first game', () => {
        assert.deepStrictEqual(spottedIds([]), []);
    });

    it('first game spots the first bird, even with score 0', () => {
        assert.deepStrictEqual(spottedIds([attempt(0, 0)]), [birds[0].id]);
    });

    it('spots at most birdsPerLevel birds per level', () => {
        const progress = derive([attempt(0, 999), attempt(0, 999)]);
        assert.strictEqual(progress.spottedBirds.length, perLevel);
        assert.strictEqual(logic.spottedAtLevel(progress, 0), perLevel);
    });

    it('continues on another level, in bird order', () => {
        assert.deepStrictEqual(spottedIds([attempt(0, 999), attempt(1, 999)]), birds.slice(0, perLevel * 2).map(b => b.id));
    });

    it('still needs the score of the next bird', () => {
        assert.strictEqual(spottedIds([attempt(0, 999), attempt(1, birds[perLevel].minScore - 1)]).length, perLevel);
    });

    it('all birds are reachable by playing every level well', () => {
        const attempts = levels.map((_, i) => attempt(i, 999));
        assert.strictEqual(spottedIds(attempts).length, birds.length);
    });

    it('keeps stored unlocks instead of deriving them again', () => {
        const progress = derive([attempt(0, 999)], { unlockedLevels: 5, spottedBirds: [] });
        assert.strictEqual(progress.unlockedLevels, 5);
        assert.deepStrictEqual(progress.spottedBirds, []);
    });

    it('recordAttempt skips birds an admin already spotted, and those do not count for the cap', () => {
        const progress = derive([], { unlockedLevels: 1, spottedBirds: [{ id: birds[0].id, level: null }] });
        const newBirds = logic.recordAttempt(progress, attempt(0, 999), birds, levels.length, medals[0].score, perLevel);
        assert.deepStrictEqual(newBirds.map(b => b.id), [birds[1].id, birds[2].id]);
        assert.deepStrictEqual(logic.spottedBirdList(birds, progress).map(b => b.id), birds.slice(0, 3).map(b => b.id));
        assert.strictEqual(progress.attempts.length, 1);
    });

    it('birdForScore returns the fastest bird at or below the score', () => {
        assert.strictEqual(logic.birdForScore(birds, birds[3].minScore + 1).id, birds[3].id);
        assert.strictEqual(logic.birdForScore([], 50), undefined);
    });
});

describe('bird progress storage', () => {
    it('round-trips per profile and drops invalid attempts', () => {
        env.localStorage.clear();
        app.state.setActiveProfile('emmy');
        app.state.saveBirdProgress({ currentLevel: 2, attempts: [attempt(0, 30), { ts: 'x', level: 0 }] });
        const loaded = app.state.loadBirdProgress();
        assert.strictEqual(loaded.currentLevel, 2);
        assert.strictEqual(loaded.attempts.length, 1);
        assert.strictEqual(loaded.unlockedLevels, undefined);

        app.state.saveBirdProgress({ currentLevel: 0, attempts: [], unlockedLevels: 3, spottedBirds: [{ id: 'dodo', level: 0 }, { id: 'kiwi', level: null }, { level: 1 }] });
        const withUnlocks = app.state.loadBirdProgress();
        assert.strictEqual(withUnlocks.unlockedLevels, 3);
        assert.deepStrictEqual(withUnlocks.spottedBirds.map(s => s.id), ['dodo', 'kiwi']);

        app.state.setActiveProfile('joris');
        assert.deepStrictEqual(app.state.loadBirdProgress(), { currentLevel: 0, attempts: [] });
    });

    it('survives corrupt JSON', () => {
        env.localStorage.clear();
        app.state.setActiveProfile('mark');
        env.localStorage.setItem('typing-birds-mark', '{nope');
        assert.deepStrictEqual(app.state.loadBirdProgress(), { currentLevel: 0, attempts: [] });
    });
});
