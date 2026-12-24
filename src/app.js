(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    function byId(id) {
        return document.getElementById(id);
    }

    function init() {
        const dinos = [...window.DINO_DB].sort((a, b) => a.unlockOrder - b.unlockOrder);
        const dinosById = Object.fromEntries(dinos.map(dino => [dino.id, dino]));
        const state = app.state.loadProgress(dinos);
        const saveProgress = () => app.state.saveProgress(state);

        const elements = {
            displayRows: byId('display-rows'),
            displayContainer: byId('display-container'),
            textInput: byId('text-input'),
            charsPerMinute: byId('chars-per-minute'),
            accuracy: byId('accuracy'),
            message: byId('message'),
            progressBar: byId('progress-bar'),
            currentLevel: byId('current-level'),
            levelChars: byId('level-chars'),
            levelsGrid: byId('levels-grid'),
            collectionCount: byId('collection-count'),
            latestUnlock: byId('latest-unlock'),
            dinoGrid: byId('dino-grid'),
            overlay: byId('dino-info-overlay'),
            panel: byId('dino-info-panel'),
            close: byId('dino-info-close'),
            cursorPosValue: byId('cursor-pos-value') || document.createElement('span'),
            cursorPosTotal: byId('cursor-pos-total') || document.createElement('span'),
            cursorPosCurrent: byId('cursor-pos-current') || document.createElement('span'),
            statsGrid: byId('stats-grid'),
            skillScale: byId('skill-scale'),
            speedChart: byId('speed-chart'),
            speedTrend: byId('speed-trend')
        };

        app.profiles.createProfileWidget();
        app.sound.initToggle(byId('sound-toggle'));
        const statsModule = app.stats.createStats(elements, state);

        function recordAttempt(attempt) {
            state.attempts.push(attempt);
            saveProgress();
            statsModule.updateDisplay();
        }

        const collection = app.dinoCollection.createDinoCollection(elements, state, dinos, saveProgress, null);
        const game = app.typingGame.createTypingGame(elements, state, saveProgress, collection, recordAttempt, () => statsModule.updateDisplay());
        const modal = app.dinoModal.createDinoModal(elements, dinosById, collection, game);
        collection.setModal(modal);

        collection.updateDisplay();
        statsModule.updateDisplay();
        game.init();

        const birdProgress = app.state.loadBirdProgress();
        const birdDetail = app.birdDetail.createBirdDetail({
            overlay: byId('bird-detail-overlay'),
            panel: byId('bird-detail-panel'),
            close: byId('bird-detail-close')
        }, window.BIRD_PHOTOS || {});
        const birdGame = app.birdGame.createBirdGame({
            panel: byId('tab-birds'),
            arena: byId('bi-arena'),
            overlay: byId('bi-overlay'),
            player: byId('bi-player'),
            capsWarning: byId('bi-caps-warning'),
            wave: byId('bi-wave'),
            toasts: byId('bi-toasts'),
            levelName: byId('bi-level-name'),
            keyboard: byId('bi-keyboard'),
            score: byId('bi-score'),
            lives: byId('bi-lives'),
            accuracy: byId('bi-accuracy'),
            time: byId('bi-time'),
            goal: byId('bi-goal'),
            levelsGrid: byId('bi-levels'),
            records: byId('bi-records'),
            birdCount: byId('bi-bird-count'),
            birdGrid: byId('bi-birds')
        }, birdProgress, () => app.state.saveBirdProgress(birdProgress), window.BIRD_DB, window.BIRD_PHOTOS || {}, birdDetail);
        birdGame.init();

        function showTab(name) {
            document.querySelectorAll('.tab-button').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.tab === name);
            });
            byId('tab-typing').hidden = name !== 'typing';
            byId('tab-birds').hidden = name !== 'birds';
            history.replaceState(null, '', name === 'birds' ? '#vogels' : location.pathname + location.search);
            if (name === 'typing') {
                birdGame.stop();
                elements.textInput.focus();
            }
        }

        document.querySelectorAll('.tab-button').forEach(btn => {
            btn.addEventListener('click', () => showTab(btn.dataset.tab));
        });
        showTab(location.hash === '#vogels' ? 'birds' : 'typing');

        window.resetExercise = game.resetExercise;
        window.newExercise = game.newExercise;
        window.startExtraExercise = (dinoId, onComplete) => game.startExtraExercise(onComplete);
    }

    document.addEventListener('DOMContentLoaded', init);
})();
