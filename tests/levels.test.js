const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('./helpers');

const env = createEnv();
const levels = env.window.TYPING_LEVELS;

describe('TYPING_LEVELS', () => {
    it('has entries', () => {
        assert.ok(levels.length > 0);
    });

    it('count is multiple of 3', () => {
        assert.strictEqual(levels.length % 3, 0);
    });

    it('every level has required fields', () => {
        for (const l of levels) {
            assert.ok(l.name, 'missing name');
            assert.ok(Array.isArray(l.letters), `letters not array on ${l.name}`);
            assert.ok(Array.isArray(l.newLetters), `newLetters not array on ${l.name}`);
            assert.ok(l.variant, `missing variant on ${l.name}`);
        }
    });

    it('variant is a, b, or c', () => {
        for (const l of levels) {
            assert.ok(['a', 'b', 'c'].includes(l.variant), `invalid variant "${l.variant}" on ${l.name}`);
        }
    });

    it('letters contains space', () => {
        for (const l of levels) {
            assert.ok(l.letters.includes(' '), `no space in letters on ${l.name}`);
        }
    });

    it('newLetters is subset of letters', () => {
        for (const l of levels) {
            const set = new Set(l.letters);
            for (const nl of l.newLetters) {
                assert.ok(set.has(nl), `newLetter "${nl}" not in letters on ${l.name}`);
            }
        }
    });

    it('no duplicate letters within a level', () => {
        for (const l of levels) {
            const dupes = l.letters.filter((c, i) => l.letters.indexOf(c) !== i);
            assert.deepStrictEqual(dupes, [], `duplicate letters on ${l.name}: ${dupes.join(', ')}`);
        }
    });

    it('letters are cumulative across groups', () => {
        for (let i = 3; i < levels.length; i += 3) {
            const prev = new Set(levels[i - 3].letters);
            const curr = new Set(levels[i].letters);
            for (const c of prev) {
                assert.ok(curr.has(c), `level ${levels[i].name} missing letter "${c}" from ${levels[i - 3].name}`);
            }
        }
    });

    it('three variants per group have same letters', () => {
        for (let i = 0; i < levels.length; i += 3) {
            const a = levels[i], b = levels[i + 1], c = levels[i + 2];
            assert.deepStrictEqual(a.letters, b.letters, `letters mismatch ${a.name} vs ${b.name}`);
            assert.deepStrictEqual(b.letters, c.letters, `letters mismatch ${b.name} vs ${c.name}`);
        }
    });

    it('name matches pattern \\d+[abc]', () => {
        for (const l of levels) {
            assert.match(l.name, /^\d+[abc]$/, `name "${l.name}" doesn't match pattern`);
        }
    });

    it('variants within group are a, b, c in order', () => {
        for (let i = 0; i < levels.length; i += 3) {
            assert.strictEqual(levels[i].variant, 'a', `${levels[i].name} not variant a`);
            assert.strictEqual(levels[i + 1].variant, 'b', `${levels[i + 1].name} not variant b`);
            assert.strictEqual(levels[i + 2].variant, 'c', `${levels[i + 2].name} not variant c`);
        }
    });
});
