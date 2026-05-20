const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('./helpers');

const env = createEnv();
const words = env.window.WORD_DB;
const levels = env.window.TYPING_LEVELS;
const config = env.window.MousePracticeApp.config;

describe('WORD_DB', () => {
    it('has entries', () => {
        assert.ok(words.length > 0);
    });

    it('no empty strings', () => {
        for (const w of words) {
            assert.ok(typeof w === 'string' && w.length > 0, `empty or non-string word found`);
        }
    });

    it('only lowercase a-z', () => {
        for (const w of words) {
            assert.match(w, /^[a-z]+$/, `word "${w}" contains invalid characters`);
        }
    });

    it('no duplicates', () => {
        const seen = new Set();
        const dupes = [];
        for (const w of words) {
            if (seen.has(w)) dupes.push(w);
            seen.add(w);
        }
        assert.deepStrictEqual(dupes, [], `duplicate words: ${dupes.join(', ')}`);
    });

    it('every word fits in at least one level', () => {
        const NON_LETTER = new Set([' ', ';', 'Shift', ',', '.', ':', '!', '?']);
        for (const w of words) {
            const fits = levels.some(level => {
                const allowed = new Set(level.letters.filter(l => !NON_LETTER.has(l)));
                return [...w].every(c => allowed.has(c));
            });
            assert.ok(fits, `word "${w}" doesn't fit any level`);
        }
    });

    it('no word longer than minLineLength', () => {
        for (const w of words) {
            assert.ok(w.length <= config.minLineLength,
                `word "${w}" (${w.length}) exceeds minLineLength (${config.minLineLength})`);
        }
    });
});
