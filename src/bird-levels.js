(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const LETTER = /^[a-z]$/;
    const MAX_TARGET_LENGTH = 4;
    const LEVELS_PER_LENGTH_STEP = 3;
    const NEW_LETTER_CHANCE = 0.4;

    function isLetter(c) {
        return LETTER.test(c);
    }

    function pick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    function randomCase(c) {
        return Math.random() < 0.5 ? c.toUpperCase() : c;
    }

    function buildLevels(typingLevels) {
        return typingLevels
            .filter(l => l.variant === 'a' && l.newLetters.some(isLetter))
            .map((l, i) => ({
                name: `${i + 1}`,
                letters: l.letters.filter(isLetter),
                newLetters: l.newLetters.filter(isLetter),
                maxTargetLength: Math.min(MAX_TARGET_LENGTH, 1 + Math.floor(i / LEVELS_PER_LENGTH_STEP))
            }));
    }

    function generateTarget(level) {
        const len = 1 + Math.floor(Math.random() * level.maxTargetLength);
        const chars = [];
        while (chars.length < len) {
            const source = Math.random() < NEW_LETTER_CHANCE ? level.newLetters : level.letters;
            const c = randomCase(pick(source));
            if (c !== chars[chars.length - 1]) chars.push(c);
        }
        return chars.join('');
    }

    function finalScore(hits, accuracy) {
        return app.stats.calcScore(hits, accuracy);
    }

    function bestScore(attempts, levelIndex) {
        return attempts
            .filter(a => levelIndex === undefined || a.level === levelIndex)
            .reduce((best, a) => Math.max(best, a.score), 0);
    }

    function medalIndex(score, medals) {
        return medals.reduce((reached, m, i) => score >= m.score ? i : reached, -1);
    }

    function unlockedLevelCount(attempts, levelCount, unlockScore) {
        let count = 1;
        while (count < levelCount && bestScore(attempts, count - 1) >= unlockScore) count++;
        return count;
    }

    function spotBirds(birds, attempts, perLevel) {
        const spotted = [];
        const countByLevel = {};
        attempts.forEach(a => {
            let next = birds[spotted.length];
            while (next && a.score >= next.minScore && (countByLevel[a.level] || 0) < perLevel) {
                spotted.push(next);
                countByLevel[a.level] = (countByLevel[a.level] || 0) + 1;
                next = birds[spotted.length];
            }
        });
        return { spotted, countByLevel };
    }

    function birdForScore(birds, score) {
        return birds.filter(b => b.minScore <= score).pop();
    }

    app.birdLevels = {
        buildLevels,
        generateTarget,
        finalScore,
        bestScore,
        medalIndex,
        unlockedLevelCount,
        spotBirds,
        birdForScore
    };
})();
