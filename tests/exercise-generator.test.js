const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('./helpers');

const env = createEnv();
const app = env.window.MousePracticeApp;
const levels = app.config.levels;
const generate = app.exerciseGenerator.generateExercise;
const config = app.config;

const NON_LETTER = new Set([' ', ';', 'Shift', ',', '.', ':', '!', '?']);

function allowedChars(level) {
    const set = new Set(level.letters.filter(l => !NON_LETTER.has(l)));
    if (level.letters.includes('Shift')) {
        for (const c of [...set]) set.add(c.toUpperCase());
    }
    for (const p of [',', '.', ':', '!', '?']) {
        if (level.letters.includes(p)) set.add(p);
    }
    set.add(' ');
    return set;
}

describe('exercise-generator', () => {
    it('produces array of strings', () => {
        const lines = generate(levels[0], config);
        assert.ok(Array.isArray(lines));
        for (const line of lines) {
            assert.ok(typeof line === 'string');
        }
    });

    it('produces correct number of lines', () => {
        const lines = generate(levels[0], config);
        assert.strictEqual(lines.length, config.exerciseLineCount);
    });

    it('respects custom lineCount', () => {
        const lines = generate(levels[0], config, 4);
        assert.strictEqual(lines.length, 4);
    });

    it('lines end with space', () => {
        const lines = generate(levels[0], config);
        for (const line of lines) {
            assert.ok(line.endsWith(' '), `line doesn't end with space: "${line}"`);
        }
    });

    it('lines are non-empty', () => {
        const lines = generate(levels[0], config);
        for (const line of lines) {
            assert.ok(line.trim().length > 0, 'empty line produced');
        }
    });

    it('only valid characters for each level', () => {
        for (let i = 0; i < levels.length; i++) {
            const level = levels[i];
            const allowed = allowedChars(level);
            const lines = generate(level, config);
            for (const line of lines) {
                for (const ch of line) {
                    assert.ok(allowed.has(ch),
                        `invalid char "${ch}" (code ${ch.charCodeAt(0)}) in level ${level.name}: "${line}"`);
                }
            }
        }
    });

    it('works for every level without error', () => {
        for (const level of levels) {
            assert.doesNotThrow(() => generate(level, config));
        }
    });

    it('Shift levels produce uppercase letters', () => {
        const shiftLevels = levels.filter(l => l.letters.includes('Shift'));
        assert.ok(shiftLevels.length > 0, 'no Shift levels found');

        let foundUpper = false;
        for (const level of shiftLevels) {
            for (let run = 0; run < 20 && !foundUpper; run++) {
                const lines = generate(level, config);
                if (lines.some(line => /[A-Z]/.test(line))) foundUpper = true;
            }
        }
        assert.ok(foundUpper, 'no uppercase found in 20 runs of Shift levels');
    });

    it('punctuation levels produce punctuation', () => {
        const punctLevels = levels.filter(l =>
            l.letters.includes(',') || l.letters.includes('.'));
        assert.ok(punctLevels.length > 0, 'no punctuation levels found');

        let foundPunct = false;
        for (const level of punctLevels) {
            for (let run = 0; run < 20 && !foundPunct; run++) {
                const lines = generate(level, config);
                if (lines.some(line => /[,.:!?]/.test(line))) foundPunct = true;
            }
        }
        assert.ok(foundPunct, 'no punctuation found in 20 runs of punct levels');
    });
});
