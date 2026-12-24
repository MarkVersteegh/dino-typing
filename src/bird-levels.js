(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const LETTER = /^[a-z]$/;
    const MAX_TARGET_LENGTH = 4;
    const LEVELS_PER_LENGTH_STEP = 3;
    const NEW_LETTER_CHANCE = 0.4;
    const MIN_WORDS_PER_LENGTH = 3;
    const ANIMAL_CHANCE = 0.7;
    const CAPITALIZE_CHANCE = 0.6;
    const PUNCTUATION_CHANCE = 0.3;
    const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
    const NUMBER_LEVELS = [9, 99];
    const NUMBER_TARGET_CHANCE = 0.6;
    const PUNCTUATION_STEPS = [
        { fromLevel: 6, marks: [',', '.'] },
        { fromLevel: 9, marks: ['!', '?'] }
    ];

    function isLetter(c) {
        return LETTER.test(c);
    }

    function pick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    function randomCase(c) {
        return Math.random() < 0.5 ? c.toUpperCase() : c;
    }

    function fittingByLength(words, letters, maxLength) {
        const byLength = {};
        words
            .filter(w => w.length >= 2 && w.length <= maxLength && [...w].every(c => letters.includes(c)))
            .forEach(w => (byLength[w.length] = byLength[w.length] || []).push(w));
        return byLength;
    }

    function wordsByLength(words, letters, maxLength) {
        const byLength = fittingByLength(words, letters, maxLength);
        Object.keys(byLength).forEach(len => {
            if (byLength[len].length < MIN_WORDS_PER_LENGTH) delete byLength[len];
        });
        return byLength;
    }

    function numberLevels(letterLevels, plurals) {
        const last = letterLevels[letterLevels.length - 1];
        return NUMBER_LEVELS.map((maxNumber, i) => ({
            ...last,
            name: `${letterLevels.length + i + 1}`,
            digits: DIGITS,
            maxNumber,
            plurals
        }));
    }

    function buildLevels(typingLevels, words = [], animals = [], plurals = {}) {
        const letterLevels = typingLevels
            .filter(l => l.variant === 'a' && l.newLetters.some(isLetter))
            .map((l, i) => {
                const letters = l.letters.filter(isLetter);
                const maxTargetLength = Math.min(MAX_TARGET_LENGTH, 1 + Math.floor(i / LEVELS_PER_LENGTH_STEP));
                return {
                    name: `${i + 1}`,
                    letters,
                    newLetters: l.newLetters.filter(isLetter),
                    maxTargetLength,
                    punctuation: PUNCTUATION_STEPS.filter(p => i >= p.fromLevel).flatMap(p => p.marks),
                    wordsByLength: wordsByLength(words, letters, maxTargetLength),
                    animalsByLength: fittingByLength(animals, letters, maxTargetLength)
                };
            });
        if (!Object.keys(plurals).length) return letterLevels;
        return [...letterLevels, ...numberLevels(letterLevels, plurals)];
    }

    function pickWord(level, len) {
        const words = level.wordsByLength[len];
        if (!words) return null;
        const animals = level.animalsByLength[len];
        if (animals && Math.random() < ANIMAL_CHANCE) return pick(animals);
        const withNewLetter = words.filter(w => level.newLetters.some(c => w.includes(c)));
        return pick(withNewLetter.length && Math.random() < NEW_LETTER_CHANCE ? withNewLetter : words);
    }

    function numberTarget(level) {
        const n = 1 + Math.floor(Math.random() * level.maxNumber);
        const singular = pick(Object.keys(level.plurals));
        const animal = n === 1 ? singular : level.plurals[singular];
        const mark = Math.random() < PUNCTUATION_CHANCE ? pick(level.punctuation) : '';
        return `${n} ${animal[0].toUpperCase()}${animal.slice(1)}${mark}`;
    }

    function generateTarget(level) {
        if (level.maxNumber && Math.random() < NUMBER_TARGET_CHANCE) return numberTarget(level);
        const len = 1 + Math.floor(Math.random() * level.maxTargetLength);
        const word = pickWord(level, len);
        if (word) {
            const capitalized = Math.random() < CAPITALIZE_CHANCE ? word[0].toUpperCase() + word.slice(1) : word;
            const mark = level.punctuation.length && Math.random() < PUNCTUATION_CHANCE ? pick(level.punctuation) : '';
            return capitalized + mark;
        }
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

    function spottedAtLevel(progress, level) {
        return progress.spottedBirds.filter(s => s.level === level).length;
    }

    function recordAttempt(progress, attempt, birds, levelCount, unlockScore, perLevel) {
        progress.attempts.push(attempt);
        if (attempt.score >= unlockScore && attempt.level + 1 === progress.unlockedLevels) {
            progress.unlockedLevels = Math.min(levelCount, progress.unlockedLevels + 1);
        }
        const newBirds = [];
        const spottedIds = new Set(progress.spottedBirds.map(s => s.id));
        let next = birds.find(b => !spottedIds.has(b.id));
        while (next && attempt.score >= next.minScore && spottedAtLevel(progress, attempt.level) < perLevel) {
            progress.spottedBirds.push({ id: next.id, level: attempt.level });
            spottedIds.add(next.id);
            newBirds.push(next);
            next = birds.find(b => !spottedIds.has(b.id));
        }
        return newBirds;
    }

    function ensureUnlocks(progress, birds, levelCount, unlockScore, perLevel) {
        if (Number.isInteger(progress.unlockedLevels) && Array.isArray(progress.spottedBirds)) return;
        const derived = { unlockedLevels: 1, spottedBirds: [], attempts: [] };
        progress.attempts.forEach(a => recordAttempt(derived, a, birds, levelCount, unlockScore, perLevel));
        progress.unlockedLevels = derived.unlockedLevels;
        progress.spottedBirds = derived.spottedBirds;
    }

    function spottedBirdList(birds, progress) {
        const spottedIds = new Set(progress.spottedBirds.map(s => s.id));
        return birds.filter(b => spottedIds.has(b.id));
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
        spottedAtLevel,
        recordAttempt,
        ensureUnlocks,
        spottedBirdList,
        birdForScore
    };
})();
