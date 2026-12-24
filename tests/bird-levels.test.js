const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('./helpers');

const env = createEnv();
const app = env.window.MousePracticeApp;
const logic = app.birdLevels;
const birds = env.window.BIRD_DB;
const medals = app.config.birdMedals;
const levels = logic.buildLevels(app.config.levels);

function attempt(level, score) {
    return { ts: '2026-12-24T10:00:00.000Z', level, score, hits: score, accuracy: 100, seconds: 30 };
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
                assert.ok(t.length >= 1 && t.length <= level.maxTargetLength, `"${t}" on ${level.name}`);
                assert.ok([...t].every(c => allowed.has(c)), `"${t}" on ${level.name}`);
            }
        }
    });

    it('mixes lowercase and uppercase', () => {
        const all = Array.from({ length: 200 }, () => logic.generateTarget(levels[0])).join('');
        assert.match(all, /[a-z]/);
        assert.match(all, /[A-Z]/);
    });

    it('never repeats the same character twice in a row', () => {
        for (let i = 0; i < 500; i++) {
            const t = logic.generateTarget(levels[levels.length - 1]);
            for (let j = 1; j < t.length; j++) assert.notStrictEqual(t[j], t[j - 1], t);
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
        assert.strictEqual(logic.unlockedLevelCount([], 13, bronze), 1);
        assert.strictEqual(logic.unlockedLevelCount([attempt(0, bronze - 1)], 13, bronze), 1);
        assert.strictEqual(logic.unlockedLevelCount([attempt(0, bronze)], 13, bronze), 2);
        assert.strictEqual(logic.unlockedLevelCount([attempt(0, bronze), attempt(2, 999)], 13, bronze), 2);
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
        assert.deepStrictEqual(logic.spotBirds(birds, [], perLevel).spotted, []);
    });

    it('first game spots the first bird, even with score 0', () => {
        assert.deepStrictEqual(logic.spotBirds(birds, [attempt(0, 0)], perLevel).spotted.map(b => b.id), [birds[0].id]);
    });

    it('spots at most birdsPerLevel birds per level', () => {
        const { spotted, countByLevel } = logic.spotBirds(birds, [attempt(0, 999), attempt(0, 999)], perLevel);
        assert.strictEqual(spotted.length, perLevel);
        assert.strictEqual(countByLevel[0], perLevel);
    });

    it('continues on another level, in bird order', () => {
        const { spotted } = logic.spotBirds(birds, [attempt(0, 999), attempt(1, 999)], perLevel);
        assert.deepStrictEqual(spotted.map(b => b.id), birds.slice(0, perLevel * 2).map(b => b.id));
    });

    it('still needs the score of the next bird', () => {
        const { spotted } = logic.spotBirds(birds, [attempt(0, 999), attempt(1, birds[perLevel].minScore - 1)], perLevel);
        assert.strictEqual(spotted.length, perLevel);
    });

    it('all birds are reachable by playing every level well', () => {
        const attempts = levels.map((_, i) => attempt(i, 999));
        assert.strictEqual(logic.spotBirds(birds, attempts, perLevel).spotted.length, birds.length);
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
