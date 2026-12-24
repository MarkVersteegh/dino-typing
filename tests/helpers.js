const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

function createMockWindow() {
    const storage = new Map();
    const localStorage = {
        getItem: (k) => storage.has(k) ? storage.get(k) : null,
        setItem: (k, v) => storage.set(k, String(v)),
        removeItem: (k) => storage.delete(k),
        clear: () => storage.clear()
    };
    return { window: { MousePracticeApp: {} }, localStorage };
}

function loadModule(relPath, env) {
    const code = fs.readFileSync(path.join(ROOT, relPath), 'utf8');
    const fn = new Function('window', 'localStorage', 'document', code);
    fn(env.window, env.localStorage, {});
}

function createEnv() {
    const mock = createMockWindow();
    const env = { window: mock.window, localStorage: mock.localStorage };

    // Data files assign to window globals directly
    loadModule('data/levels.js', env);
    loadModule('data/words.js', env);
    loadModule('data/dinos.js', env);
    loadModule('data/birds.js', env);

    // Config needs TYPING_LEVELS on window
    loadModule('src/config.js', env);
    loadModule('src/state.js', env);
    loadModule('src/stats.js', env);
    loadModule('src/exercise-generator.js', env);
    loadModule('src/bird-levels.js', env);
    loadModule('src/puzzle-logic.js', env);

    return env;
}

module.exports = { createMockWindow, loadModule, createEnv, ROOT };
