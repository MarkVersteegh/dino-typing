const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createEnv } = require('./helpers');

const env = createEnv();
const app = env.window.MousePracticeApp;
const { calcScore, getTrend } = app.stats;

describe('calcScore', () => {
    it('basic formula: speed * (accuracy/100)^2', () => {
        assert.strictEqual(calcScore(100, 90), Math.round(100 * 0.81));
    });

    it('accuracy 0 → score 0', () => {
        assert.strictEqual(calcScore(100, 0), 0);
    });

    it('accuracy 100 → score = speed', () => {
        assert.strictEqual(calcScore(150, 100), 150);
    });

    it('accuracy 50 → score = speed * 0.25', () => {
        assert.strictEqual(calcScore(200, 50), Math.round(200 * 0.25));
    });

    it('rounds to integer', () => {
        const result = calcScore(77, 73);
        assert.strictEqual(result, Math.round(77 * Math.pow(73 / 100, 2)));
        assert.ok(Number.isInteger(result));
    });
});

describe('getTrend', () => {
    it('returns null with < 2 attempts', () => {
        assert.strictEqual(getTrend(0, []), null);
        assert.strictEqual(getTrend(0, [{ level: 0, speed: 50 }]), null);
    });

    it('returns null when attempts are for different level', () => {
        assert.strictEqual(getTrend(0, [
            { level: 1, speed: 50 },
            { level: 1, speed: 60 }
        ]), null);
    });

    it('returns up when speed increases', () => {
        assert.strictEqual(getTrend(0, [
            { level: 0, speed: 50 },
            { level: 0, speed: 60 }
        ]), 'up');
    });

    it('returns down when speed decreases', () => {
        assert.strictEqual(getTrend(0, [
            { level: 0, speed: 60 },
            { level: 0, speed: 50 }
        ]), 'down');
    });

    it('returns null when speed is equal', () => {
        assert.strictEqual(getTrend(0, [
            { level: 0, speed: 50 },
            { level: 0, speed: 50 }
        ]), null);
    });

    it('uses last 2 attempts only', () => {
        assert.strictEqual(getTrend(0, [
            { level: 0, speed: 100 },
            { level: 0, speed: 50 },
            { level: 0, speed: 60 }
        ]), 'up');
    });
});

describe('attemptsForMode', () => {
    it('separates modes and treats old attempts as normal mode', () => {
        const { attemptsForMode } = createEnv().window.MousePracticeApp.stats;
        const old = { speed: 1 }, normal = { speed: 2, capitals: false }, capitals = { speed: 3, capitals: true };
        assert.deepStrictEqual(attemptsForMode([old, normal, capitals], false), [old, normal]);
        assert.deepStrictEqual(attemptsForMode([old, normal, capitals], true), [capitals]);
    });
});
