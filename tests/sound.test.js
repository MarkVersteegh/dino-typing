const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createMockWindow, loadModule, ROOT } = require('./helpers');

const env = createMockWindow();
loadModule('src/sound.js', env);
const sound = env.window.MousePracticeApp.sound;

describe('sound', () => {
    it('is enabled by default', () => {
        env.localStorage.clear();
        assert.strictEqual(sound.isEnabled(), true);
    });

    it('remembers being switched off and on', () => {
        sound.setEnabled(false);
        assert.strictEqual(sound.isEnabled(), false);
        sound.setEnabled(true);
        assert.strictEqual(sound.isEnabled(), true);
    });

    it('play does nothing when muted, without needing audio support', () => {
        sound.setEnabled(false);
        assert.doesNotThrow(() => sound.play('hit'));
    });

    it('every sound name used in the code exists', () => {
        const srcDir = path.join(ROOT, 'src');
        const used = fs.readdirSync(srcDir)
            .flatMap(f => [...fs.readFileSync(path.join(srcDir, f), 'utf8').matchAll(/sound\.play\('([a-zA-Z]+)'\)/g)])
            .map(m => m[1]);
        assert.ok(used.length > 0);
        for (const name of used) assert.ok(sound.SOUNDS[name], `unknown sound "${name}"`);
    });
});
