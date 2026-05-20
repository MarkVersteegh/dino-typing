(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const THEMES = {
        light: { id: 'light', label: '☀️ Light' },
        dinosaur: { id: 'dinosaur', label: '🦕 Dinosaur' },
        dark: { id: 'dark', label: '🌙 Dark' }
    };

    const STORAGE_KEY = 'typing-theme';

    function getTheme() {
        return localStorage.getItem(STORAGE_KEY) || 'light';
    }

    function setTheme(themeId) {
        if (!THEMES[themeId]) return;
        localStorage.setItem(STORAGE_KEY, themeId);
        document.documentElement.setAttribute('data-theme', themeId === 'light' ? '' : themeId);
    }

    function initTheme() {
        const theme = getTheme();
        setTheme(theme);
    }

    app.theme = {
        THEMES,
        getTheme,
        setTheme,
        initTheme
    };
})();
