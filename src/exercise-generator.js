(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const NON_LETTER = new Set([' ', ';', 'Shift', ',', '.', ':', '!', '?']);

    const CAPITALS_CHANCE = 0.7;
    const CAPITAL_NOT_IN_FRONT_CHANCE = 0.15;

    function pick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    function shuffle(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function levelForMode(level, capitals) {
        if (!capitals) return level;
        return {
            ...level,
            name: `${level.name} ⇧`,
            letters: [...new Set([...level.letters, 'Shift'])],
            capitals: true
        };
    }

    function getWordsForLevel(level) {
        const db = window.WORD_DB || [];
        const allowed = new Set(level.letters.filter(l => !NON_LETTER.has(l)));
        return db.filter(w => [...w].every(c => allowed.has(c)));
    }

    function generateBlock(available, mustInclude, len, maxRun) {
        const chars = [];
        for (let i = 0; i < len; i++) {
            const run = maxRun || 1;
            const blocked = run === 1
                ? chars.slice(-1)
                : (chars.length >= run && chars.slice(-run).every(c => c === chars[chars.length - 1])
                    ? chars.slice(-1)
                    : []);
            const pool = blocked.length
                ? (available.filter(c => !blocked.includes(c)) || available)
                : available;
            chars.push(pick(pool.length ? pool : available));
        }
        if (mustInclude && mustInclude.length && !chars.some(c => mustInclude.includes(c))) {
            chars[Math.floor(Math.random() * len)] = pick(mustInclude);
        }
        return chars.join('');
    }

    function randomLen() { return 2 + Math.floor(Math.random() * 4); }

    // Decoration config derived from a level definition
    function getDecoConfig(level) {
        const all = new Set(level.letters);
        const newSet = new Set(level.newLetters || []);
        const variant = level.variant || 'c';
        const hasShift = all.has('Shift');
        const punct = [',', '.', ':', '!', '?'].filter(p => all.has(p));
        const isShiftNew = newSet.has('Shift');
        const newPunct = punct.filter(p => newSet.has(p));

        if (!hasShift && !punct.length) return null;

        let capChance = 0;
        if (hasShift) {
            if (isShiftNew) capChance = variant === 'a' ? 1.0 : variant === 'b' ? 0.7 : 0.3;
            else capChance = 0.15;
            if (level.capitals) capChance = Math.max(capChance, CAPITALS_CHANCE);
        }

        let punctChance = 0;
        if (punct.length) {
            if (newPunct.length) punctChance = variant === 'a' ? 0.8 : variant === 'b' ? 0.5 : 0.25;
            else punctChance = 0.1;
        }

        const midCapChance = level.capitals ? CAPITAL_NOT_IN_FRONT_CHANCE : 0;

        return { capChance, midCapChance, punctChance, punct, newPunct };
    }

    function decorateWord(word, deco, isRealWord) {
        if (!deco) return word;
        let w = word;
        if (deco.capChance && Math.random() < deco.capChance) {
            const at = !isRealWord && Math.random() < deco.midCapChance
                ? 1 + Math.floor(Math.random() * (w.length - 1))
                : 0;
            w = w.slice(0, at) + w[at].toUpperCase() + w.slice(at + 1);
        }
        if (deco.punctChance && Math.random() < deco.punctChance) {
            const p = deco.newPunct.length ? pick(deco.newPunct) : pick(deco.punct);
            w = w + p;
        }
        return w;
    }

    function buildPool(level) {
        const available = level.letters.filter(l => !NON_LETTER.has(l));
        const newLetters = (level.newLetters || []).filter(l => !NON_LETTER.has(l));
        const newSet = new Set(newLetters);
        const variant    = level.variant || 'c';
        const poolSize   = 5 + Math.floor(Math.random() * 3);

        const allWords = getWordsForLevel(level);
        const wordsWithNew = allWords.filter(w => [...w].some(c => newSet.has(c)));
        const hasEnoughWords = allWords.length >= 3;

        const pool = [];

        if (hasEnoughWords) {
            let candidates;
            if (variant === 'a') {
                candidates = wordsWithNew.length ? shuffle(wordsWithNew) : shuffle(allWords);
            } else if (variant === 'b') {
                const needNew = Math.ceil(poolSize * 0.7);
                const withNew = shuffle(wordsWithNew).slice(0, needNew);
                const rest = shuffle(allWords).slice(0, poolSize - withNew.length);
                candidates = shuffle(withNew.concat(rest));
            } else {
                candidates = shuffle(allWords);
            }

            for (let i = 0; i < Math.min(poolSize, candidates.length); i++) {
                pool.push(candidates[i]);
            }
        }

        while (pool.length < poolSize) {
            let mustInclude = null;
            if (variant === 'a') {
                mustInclude = newLetters.length ? newLetters : null;
            } else if (variant === 'b' && newLetters.length && Math.random() < 0.7) {
                mustInclude = newLetters;
            }
            const maxRun = variant === 'a' ? 1 : 2;
            pool.push(generateBlock(available, mustInclude, randomLen(), maxRun));
        }

        return shuffle(pool);
    }

    function buildLine(pool, targetLength, level, repeatChance) {
        const available = level.letters.filter(l => !NON_LETTER.has(l));
        const isC = (level.variant || 'c') === 'c';
        const allWords = getWordsForLevel(level);
        const realWords = new Set(allWords);
        const hasEnoughWords = allWords.length >= 3;
        const deco = getDecoConfig(level);
        const words = [];
        let prev = null;
        let used = 0;
        while (true) {
            const space = words.length > 0 ? 1 : 0;
            const remaining = targetLength - used - space;
            if (remaining <= 0) break;

            let word;
            if (isC) {
                if (hasEnoughWords) {
                    const fits = allWords.filter(w => w.length <= remaining);
                    if (!fits.length) break;
                    word = pick(fits);
                } else {
                    const len = Math.min(randomLen(), remaining);
                    if (len < 2) break;
                    word = generateBlock(available, null, len, 2);
                }
            } else {
                const candidates = pool.filter(w => w.length <= remaining);
                if (!candidates.length) break;
                word = (prev && prev.length <= remaining && Math.random() < repeatChance)
                    ? prev
                    : pick(candidates);
            }

            let decorated = decorateWord(word, deco, realWords.has(word));
            if (decorated.length > remaining) decorated = word;
            words.push(decorated);
            prev = word;
            used += space + decorated.length;
        }
        return words.join(' ') + ' ';
    }

    function generateExercise(level, config, lineCount) {
        const count       = lineCount || config.exerciseLineCount;
        const target      = config.minLineLength + Math.floor(Math.random() * config.lineLengthVariation);
        const pool        = buildPool(level);
        const variant     = level.variant || 'c';
        const repeatChance = variant === 'a' ? 0.35 : variant === 'b' ? 0.55 : 0;
        return Array.from({ length: count }, () => buildLine(pool, target, level, repeatChance));
    }

    app.exerciseGenerator = { generateExercise, levelForMode };
})();
