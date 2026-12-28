const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createMockWindow, loadModule } = require('./helpers');

function createStateEnv() {
    const mock = createMockWindow();
    const env = { window: mock.window, localStorage: mock.localStorage };
    loadModule('data/levels.js', env);
    loadModule('data/words.js', env);
    loadModule('data/dinos.js', env);
    loadModule('src/config.js', env);
    loadModule('src/state.js', env);
    return env;
}

function minimalDinos(env) {
    return env.window.DINO_DB.slice(0, 3);
}

describe('state', () => {
    describe('defaultState', () => {
        it('has required structure', () => {
            const env = createStateEnv();
            const state = env.window.MousePracticeApp.state.defaultState();
            assert.strictEqual(state.currentLevel, 0);
            assert.ok(Array.isArray(state.unlockedLevels));
            assert.ok(state.achievements && typeof state.achievements === 'object');
            assert.ok(Array.isArray(state.attempts));
            assert.ok(Array.isArray(state.achievements.unlockedDinos));
            assert.ok(Array.isArray(state.achievements.unlockedExtras));
            assert.strictEqual(state.achievements.latestUnlock, '');
            assert.strictEqual(state.achievements.totalGoodAttempts, 0);
        });

        it('first level is unlocked', () => {
            const env = createStateEnv();
            const state = env.window.MousePracticeApp.state.defaultState();
            assert.strictEqual(state.unlockedLevels[0], true);
        });
    });

    describe('loadProgress', () => {
        it('returns defaultState on empty storage', () => {
            const env = createStateEnv();
            const dinos = minimalDinos(env);
            const state = env.window.MousePracticeApp.state.loadProgress(dinos);
            assert.strictEqual(state.currentLevel, 0);
            assert.deepStrictEqual(state.attempts, []);
        });

        it('returns defaultState on corrupt JSON', () => {
            const env = createStateEnv();
            env.localStorage.setItem('typing-profile', 'mark');
            env.localStorage.setItem('typing-progress-mark', '{bad json!!!');
            const dinos = minimalDinos(env);
            const state = env.window.MousePracticeApp.state.loadProgress(dinos);
            assert.strictEqual(state.currentLevel, 0);
        });

        it('filters attempts with speed > 1000', () => {
            const env = createStateEnv();
            env.localStorage.setItem('typing-profile', 'mark');
            env.localStorage.setItem('typing-progress-mark', JSON.stringify({
                currentLevel: 0,
                unlockedLevels: env.window.TYPING_LEVELS.map((_, i) => i === 0),
                achievements: { unlockedDinos: [], unlockedExtras: [], latestUnlock: '', totalGoodAttempts: 0 },
                attempts: [
                    { ts: '2024-01-01', level: 0, speed: 50, accuracy: 90 },
                    { ts: '2024-01-02', level: 0, speed: 1500, accuracy: 95 },
                    { ts: '2024-01-03', level: 0, speed: 1000, accuracy: 80 }
                ]
            }));
            const state = env.window.MousePracticeApp.state.loadProgress(minimalDinos(env));
            assert.strictEqual(state.attempts.length, 2);
            assert.ok(state.attempts.every(a => a.speed <= 1000));
        });

        it('filters attempts with missing fields', () => {
            const env = createStateEnv();
            env.localStorage.setItem('typing-profile', 'mark');
            env.localStorage.setItem('typing-progress-mark', JSON.stringify({
                currentLevel: 0,
                unlockedLevels: env.window.TYPING_LEVELS.map((_, i) => i === 0),
                achievements: { unlockedDinos: [], unlockedExtras: [], latestUnlock: '', totalGoodAttempts: 0 },
                attempts: [
                    { ts: '2024-01-01', level: 0, speed: 50, accuracy: 90 },
                    { level: 0, speed: 50, accuracy: 90 },
                    { ts: '2024-01-01', speed: 50, accuracy: 90 },
                ]
            }));
            const state = env.window.MousePracticeApp.state.loadProgress(minimalDinos(env));
            assert.strictEqual(state.attempts.length, 1);
        });

        it('normalizes dino name → id', () => {
            const env = createStateEnv();
            const dinos = env.window.DINO_DB;
            const firstName = dinos[0].name;
            const firstId = dinos[0].id;
            env.localStorage.setItem('typing-profile', 'mark');
            env.localStorage.setItem('typing-progress-mark', JSON.stringify({
                currentLevel: 0,
                unlockedLevels: env.window.TYPING_LEVELS.map((_, i) => i === 0),
                achievements: {
                    unlockedDinos: [firstName],
                    unlockedExtras: [],
                    latestUnlock: firstName,
                    totalGoodAttempts: 1
                },
                attempts: []
            }));
            const state = env.window.MousePracticeApp.state.loadProgress(dinos);
            assert.ok(state.achievements.unlockedDinos.includes(firstId));
            assert.strictEqual(state.achievements.latestUnlock, firstId);
        });

        it('removes unknown dino references', () => {
            const env = createStateEnv();
            env.localStorage.setItem('typing-profile', 'mark');
            env.localStorage.setItem('typing-progress-mark', JSON.stringify({
                currentLevel: 0,
                unlockedLevels: env.window.TYPING_LEVELS.map((_, i) => i === 0),
                achievements: {
                    unlockedDinos: ['nonexistent-dino'],
                    unlockedExtras: [],
                    latestUnlock: 'nonexistent-dino',
                    totalGoodAttempts: 1
                },
                attempts: []
            }));
            const state = env.window.MousePracticeApp.state.loadProgress(minimalDinos(env));
            assert.deepStrictEqual(state.achievements.unlockedDinos, []);
            assert.strictEqual(state.achievements.latestUnlock, '');
        });

        it('deduplicates unlockedDinos', () => {
            const env = createStateEnv();
            const dinos = env.window.DINO_DB;
            const id = dinos[0].id;
            env.localStorage.setItem('typing-profile', 'mark');
            env.localStorage.setItem('typing-progress-mark', JSON.stringify({
                currentLevel: 0,
                unlockedLevels: env.window.TYPING_LEVELS.map((_, i) => i === 0),
                achievements: {
                    unlockedDinos: [id, id, id],
                    unlockedExtras: [],
                    latestUnlock: '',
                    totalGoodAttempts: 3
                },
                attempts: []
            }));
            const state = env.window.MousePracticeApp.state.loadProgress(dinos);
            assert.strictEqual(state.achievements.unlockedDinos.length, 1);
        });
    });

    describe('round-trip', () => {
        it('save → load preserves data', () => {
            const env = createStateEnv();
            const dinos = env.window.DINO_DB;
            const { saveProgress, loadProgress, setActiveProfile } = env.window.MousePracticeApp.state;

            setActiveProfile('emmy');

            const original = {
                currentLevel: 3,
                capitals: true,
                unlockedLevels: env.window.TYPING_LEVELS.map((_, i) => i <= 3),
                achievements: {
                    unlockedDinos: [dinos[0].id],
                    unlockedExtras: [],
                    latestUnlock: dinos[0].id,
                    totalGoodAttempts: 5
                },
                attempts: [
                    { ts: '2024-06-01T10:00:00Z', level: 0, speed: 80, accuracy: 92 }
                ]
            };

            saveProgress(original);
            const loaded = loadProgress(dinos);

            assert.deepStrictEqual(loaded.unlockedLevels, original.unlockedLevels);
            assert.deepStrictEqual(loaded.achievements.unlockedDinos, original.achievements.unlockedDinos);
            assert.deepStrictEqual(loaded.attempts, original.attempts);
            assert.strictEqual(loaded.capitals, true);
            assert.strictEqual(loaded.achievements.latestUnlock, original.achievements.latestUnlock);
        });
    });

    describe('puzzle progress', () => {
        it('defaults to easy with no records', () => {
            const env = createStateEnv();
            const progress = env.window.MousePracticeApp.state.loadPuzzleProgress();
            assert.deepStrictEqual(progress, { difficulty: 'easy', bestTimes: {}, solved: {} });
        });

        it('round-trips per profile and drops invalid values', () => {
            const env = createStateEnv();
            const { loadPuzzleProgress, savePuzzleProgress, setActiveProfile } = env.window.MousePracticeApp.state;
            setActiveProfile('joris');
            savePuzzleProgress({ difficulty: 'hard', bestTimes: { hard: 95, easy: 'x' }, solved: { hard: 2, normal: -1 } });
            assert.ok(env.localStorage.getItem('typing-puzzle-joris'));
            assert.deepStrictEqual(loadPuzzleProgress(), { difficulty: 'hard', bestTimes: { hard: 95 }, solved: { hard: 2 } });
            setActiveProfile('emmy');
            assert.deepStrictEqual(loadPuzzleProgress().bestTimes, {});
        });

        it('recovers from corrupt JSON', () => {
            const env = createStateEnv();
            env.localStorage.setItem('typing-profile', 'mark');
            env.localStorage.setItem('typing-puzzle-mark', '{oops');
            assert.strictEqual(env.window.MousePracticeApp.state.loadPuzzleProgress().difficulty, 'easy');
            assert.strictEqual(env.localStorage.getItem('typing-puzzle-mark'), null);
        });
    });
});
