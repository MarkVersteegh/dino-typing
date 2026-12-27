(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const START_FALL_SECONDS = 14;
    const MIN_FALL_SECONDS = 5;
    const START_SPAWN_SECONDS = 1.6;
    const MIN_SPAWN_SECONDS = 0.6;
    const SPEEDUP_EVERY_SECONDS = 10;
    const FALL_SPEEDUP_FACTOR = 0.95;
    const SPAWN_SPEEDUP_FACTOR = 0.96;
    const GROUND_MARGIN = 56;
    const START_GROUP_SIZE = 2;
    const MAX_GROUP_SIZE = 4;
    const WAVES_PER_GROUP_STEP = 3;
    const LANES = [10, 30, 50, 70, 90];
    const LANE_JITTER = 4;
    const GROUP_STAGGER_PX = 30;
    const TARGET_GAP_PX = 12;
    const UNIQUE_TEXT_TRIES = 5;
    const MAX_FRAME_SECONDS = 0.05;
    const RECORDS_SHOWN = 5;
    const PAUSE_AFTER_LIFE_LOST_SECONDS = 1;
    const STREAK_MILESTONES = [10, 25, 50, 100, 200];
    const BANNER_FLOCK_MIN = 4;
    const BANNER_FLOCK_MAX = 7;

    const KEY_FOR_MARK = { '!': '1', '?': '/' };

    function createBirdGame(elements, progress, saveProgress, birds, photosById, detail) {
        const logic = app.birdLevels;
        const levels = logic.buildLevels(app.config.levels, window.WORD_DB || [], window.ANIMAL_WORDS || [], window.ANIMAL_PLURALS || {});
        const medals = app.config.birdMedals;
        const unlockScore = medals[0].score;
        const perLevel = app.config.birdsPerLevel;
        let game = null;

        logic.ensureUnlocks(progress, birds, levels.length, unlockScore, perLevel);
        if (progress.currentLevel >= unlockedCount()) progress.currentLevel = unlockedCount() - 1;

        function unlockedCount() {
            return progress.unlockedLevels;
        }

        function currentLevel() {
            return levels[progress.currentLevel];
        }

        function difficulty() {
            const steps = game.wave - 1;
            return {
                fall: Math.max(MIN_FALL_SECONDS, START_FALL_SECONDS * Math.pow(FALL_SPEEDUP_FACTOR, steps)),
                spawn: Math.max(MIN_SPAWN_SECONDS, START_SPAWN_SECONDS * Math.pow(SPAWN_SPEEDUP_FACTOR, steps))
            };
        }

        function accuracy() {
            return game.keystrokes ? Math.round((game.correct / game.keystrokes) * 100) : 100;
        }

        function groundY() {
            return elements.arena.clientHeight - GROUND_MARGIN;
        }

        function spotted() {
            const list = logic.spottedBirdList(birds, progress);
            return {
                spotted: list,
                next: birds.find(b => !list.includes(b)),
                atCurrentLevel: logic.spottedAtLevel(progress, progress.currentLevel)
            };
        }

        function playerBird() {
            return spotted().spotted.pop() || birds[0];
        }

        function renderTarget(target) {
            target.el.innerHTML = [...target.text].map((c, i) => {
                const caseClass = c !== c.toLowerCase() ? 'bi-upper' : 'bi-lower';
                const typedClass = i < target.typed ? ' bi-typed' : '';
                return `<span class="${caseClass}${typedClass}">${c}</span>`;
            }).join('');
        }

        function groupSize() {
            return Math.min(MAX_GROUP_SIZE, START_GROUP_SIZE + Math.floor((game.wave - 1) / WAVES_PER_GROUP_STEP));
        }

        function uniqueText() {
            let text = logic.generateTarget(currentLevel());
            for (let i = 0; i < UNIQUE_TEXT_TRIES && game.targets.some(t => t.text === text); i++) {
                text = logic.generateTarget(currentLevel());
            }
            return text;
        }

        function freeCenter(width, taken) {
            const arenaWidth = elements.arena.clientWidth;
            const half = width / 2 + TARGET_GAP_PX;
            const lanes = LANES.slice().sort(() => Math.random() - 0.5);
            for (const lane of lanes) {
                const wanted = (lane + (Math.random() * 2 - 1) * LANE_JITTER) / 100 * arenaWidth;
                const center = Math.min(arenaWidth - half, Math.max(half, wanted));
                if (taken.every(t => Math.abs(t.center - center) >= t.half + half)) return { center, half };
            }
            return null;
        }

        function spawnTarget(index, taken) {
            const text = uniqueText();
            const el = document.createElement('div');
            el.className = 'bi-target';
            const target = { text, typed: 0, x: 50, y: -40 - index * GROUP_STAGGER_PX, el };
            renderTarget(target);
            elements.arena.appendChild(el);
            const spot = freeCenter(el.offsetWidth, taken);
            if (!spot) {
                el.remove();
                return null;
            }
            taken.push(spot);
            target.x = spot.center / elements.arena.clientWidth * 100;
            el.style.left = `${target.x}%`;
            game.targets.push(target);
            return text;
        }

        function spawn() {
            const taken = [];
            const texts = [];
            for (let i = 0; i < groupSize(); i++) {
                const text = spawnTarget(i, taken);
                if (!text) break;
                texts.push(text);
            }
            if (game.elapsed - game.waveStart < SPEEDUP_EVERY_SECONDS) {
                game.waveSpawned += texts.reduce((sum, text) => sum + text.length, 0);
            }
            const { spawn: interval } = difficulty();
            const groupSeconds = texts.reduce((sum, text) => sum + interval * (0.6 + 0.4 * text.length), 0);
            game.nextSpawn = game.elapsed + groupSeconds;
        }

        function toast(text, big) {
            const el = document.createElement('div');
            el.className = big ? 'bi-toast bi-toast-big' : 'bi-toast';
            el.textContent = text;
            elements.toasts.appendChild(el);
            setTimeout(() => el.remove(), 1400);
        }

        function floatText(text, target) {
            const el = document.createElement('div');
            el.className = 'bi-float';
            el.textContent = text;
            el.style.left = `${target.x}%`;
            el.style.top = `${target.y}px`;
            elements.arena.appendChild(el);
            setTimeout(() => el.remove(), 800);
        }

        function showBanner(wave, subtitle) {
            const flockEnd = Math.min(birds.length, wave + BANNER_FLOCK_MIN - 1);
            const flock = birds
                .slice(Math.max(0, flockEnd - BANNER_FLOCK_MAX), flockEnd)
                .map(b => `<span>${b.emoji}</span>`)
                .join('');
            const el = document.createElement('div');
            el.className = 'bi-banner';
            el.innerHTML = `
                <div class="bi-banner-flock">${flock}</div>
                <div class="bi-banner-title">Level ${wave}</div>
                <div class="bi-banner-sub">${subtitle}</div>`;
            elements.arena.appendChild(el);
            setTimeout(() => el.remove(), 1800);
        }

        function checkLiveProgress() {
            const score = logic.finalScore(game.hits, accuracy());
            if (!game.recordShown && game.levelBest > 0 && score > game.levelBest) {
                game.recordShown = true;
                toast('🏆 Nieuw record!', true);
                app.sound.play('record');
            }
            const medal = logic.medalIndex(score, medals);
            if (medal > game.medalShown) {
                game.medalShown = medal;
                toast(`${medals[medal].icon} ${medals[medal].label}!`, true);
                app.sound.play('record');
            }
        }

        function removeLater(el, className) {
            el.classList.add(className);
            setTimeout(() => el.remove(), 300);
        }

        function dropTarget(target) {
            game.targets = game.targets.filter(t => t !== target);
            if (game.locked === target) game.locked = null;
        }

        function clearField() {
            game.targets.forEach(t => removeLater(t.el, 'bi-pop'));
            game.targets = [];
            game.locked = null;
            game.nextSpawn = game.elapsed + PAUSE_AFTER_LIFE_LOST_SECONDS;
        }

        function targetLanded(target) {
            dropTarget(target);
            removeLater(target.el, 'bi-splat');
            clearField();
            game.lives--;
            game.streak = 0;
            app.sound.play('lifeLost');
            if (game.lives > 0) toast(`💔 Nog ${game.lives} ${game.lives === 1 ? 'leven' : 'levens'}`);
            elements.arena.classList.remove('bi-hurt');
            void elements.arena.offsetWidth;
            elements.arena.classList.add('bi-hurt');
        }

        function shoot(target) {
            elements.player.style.left = `${target.x}%`;
            const shot = document.createElement('div');
            shot.className = 'bi-shot';
            shot.style.left = `${target.x}%`;
            shot.style.setProperty('--shot-distance', `${Math.max(0, groundY() - target.y)}px`);
            elements.arena.appendChild(shot);
            setTimeout(() => shot.remove(), 200);
        }

        function updateHud() {
            const acc = accuracy();
            elements.score.textContent = logic.finalScore(game.hits, acc);
            elements.accuracy.textContent = game.keystrokes ? `${acc}%` : '—';
            elements.time.textContent = Math.floor(game.elapsed);
            elements.wave.textContent = `Level ${game.wave}`;
            elements.lives.textContent = '❤️'.repeat(Math.max(0, game.lives)) + '🤍'.repeat(app.config.birdLives - Math.max(0, game.lives));
        }

        function frame(now) {
            const dt = Math.min((now - game.lastFrame) / 1000, MAX_FRAME_SECONDS);
            game.lastFrame = now;
            game.elapsed += dt;

            const waveDone = game.elapsed - game.waveStart >= SPEEDUP_EVERY_SECONDS
                && game.correct - game.waveCorrectStart >= game.waveSpawned;
            if (waveDone) {
                game.wave++;
                game.waveStart = game.elapsed;
                game.waveCorrectStart = game.correct;
                game.waveSpawned = 0;
                showBanner(game.wave, 'Sneller!');
                app.sound.play('levelUp');
            }

            if (game.elapsed >= game.nextSpawn) spawn();

            const ground = groundY();
            const speed = (ground + 40) / difficulty().fall;
            game.targets.slice().forEach(target => {
                if (!game.targets.includes(target)) return;
                target.y += speed * dt;
                target.el.style.transform = `translate(-50%, ${target.y}px)`;
                if (target.y >= ground) targetLanded(target);
            });

            updateHud();

            if (game.lives <= 0) {
                endGame();
                return;
            }
            game.rafId = requestAnimationFrame(frame);
        }

        function clearArena() {
            elements.arena.querySelectorAll('.bi-target, .bi-shot, .bi-float, .bi-banner').forEach(el => el.remove());
            elements.toasts.innerHTML = '';
        }

        function showOverlay(html) {
            elements.overlay.innerHTML = html;
            elements.overlay.hidden = false;
        }

        function startOverlayHtml() {
            const level = currentLevel();
            const kind = level.maxNumber
                ? `woorden en getallen tot ${level.maxNumber} met dieren, zoals "3 Apen."`
                : level.maxTargetLength === 1 ? 'losse letters' : `letters en combinaties tot ${level.maxTargetLength} letters`;
            return `
                <div class="bi-overlay-title">Niveau ${level.name}</div>
                <p>Schiet de vallende ${kind} af door ze precies te typen, ook hoofdletters${currentLevel().punctuation.length ? ` en leestekens (${currentLevel().punctuation.join(" ")})` : ""}!</p>
                <p><span class="bi-upper bi-legend">Oranje</span> = hoofdletter: houd <kbd>Shift</kbd> ingedrukt!</p>
                <p class="bi-overlay-hint">Druk op <kbd>spatie</kbd> om te beginnen</p>`;
        }

        function startGame() {
            if (document.activeElement) document.activeElement.blur();
            clearArena();
            elements.overlay.hidden = true;
            elements.player.textContent = playerBird().emoji;
            elements.player.style.left = '50%';
            const levelBest = logic.bestScore(progress.attempts, progress.currentLevel);
            game = {
                targets: [],
                locked: null,
                hits: 0,
                keystrokes: 0,
                correct: 0,
                lives: app.config.birdLives,
                elapsed: 0,
                nextSpawn: 0,
                over: false,
                wave: 1,
                waveStart: 0,
                waveCorrectStart: 0,
                waveSpawned: 0,
                streak: 0,
                bestStreak: 0,
                levelBest,
                recordShown: false,
                medalShown: logic.medalIndex(levelBest, medals),
                lastFrame: performance.now(),
                rafId: null
            };
            showBanner(1, 'Daar gaan we!');
            app.sound.play('start');
            game.rafId = requestAnimationFrame(frame);
        }

        function stopGame() {
            if (!game || game.over) return;
            cancelAnimationFrame(game.rafId);
            game = null;
            clearArena();
            showOverlay(startOverlayHtml());
        }

        function endGame() {
            cancelAnimationFrame(game.rafId);
            game.over = true;
            const acc = accuracy();
            const score = logic.finalScore(game.hits, acc);
            const attempts = progress.attempts;
            const levelIndex = progress.currentLevel;

            const previousLevelBest = logic.bestScore(attempts, levelIndex);
            const previousUnlocked = unlockedCount();

            let newBirds = [];
            if (game.keystrokes > 0) {
                newBirds = logic.recordAttempt(progress, {
                    ts: new Date().toISOString(),
                    level: levelIndex,
                    score,
                    hits: game.hits,
                    accuracy: acc,
                    seconds: Math.round(game.elapsed)
                }, birds, levels.length, unlockScore, perLevel);
                saveProgress();
            }

            const lines = [];
            if (score > previousLevelBest) {
                lines.push(previousLevelBest > 0 ? '🎉 Nieuw record!' : '🎉 Eerste record gezet!');
            } else {
                lines.push(`Record op dit niveau: ${previousLevelBest}`);
            }
            const medal = logic.medalIndex(score, medals);
            if (medal > logic.medalIndex(previousLevelBest, medals)) {
                lines.push(`${medals[medal].icon} ${medals[medal].label} gehaald!`);
            }
            if (unlockedCount() > previousUnlocked) {
                lines.push(`🔓 Niveau ${levels[previousUnlocked].name} ontgrendeld!`);
            }
            const nowSpotted = spotted();
            newBirds.forEach(bird => {
                lines.push(`Nieuwe vogel gespot: ${bird.emoji} ${bird.name}!`);
            });
            app.sound.play('gameOver');
            if (newBirds.length) setTimeout(() => app.sound.play('bird'), 700);
            const speedBird = logic.birdForScore(nowSpotted.spotted, score);
            if (speedBird) lines.push(`Je was zo vlug als een ${speedBird.name.toLowerCase()} ${speedBird.emoji}`);
            if (nowSpotted.atCurrentLevel >= perLevel && nowSpotted.next) {
                lines.push('Op dit niveau heb je alle vogels gespot. Nieuwe vogels vind je op een ander niveau!');
            }

            showOverlay(`
                <div class="bi-overlay-title">Score: ${score}</div>
                <p>${game.hits} letters geraakt · ${acc}% nauwkeurig · ${Math.round(game.elapsed)} s</p>
                <p>Je haalde <strong>level ${game.wave}</strong> · langste reeks: ${game.bestStreak} op rij</p>
                ${lines.map(line => `<p>${line}</p>`).join('')}
                <p class="bi-overlay-hint">Druk op <kbd>spatie</kbd> voor een nieuw potje</p>`);

            renderAll();
        }

        function findTarget(key) {
            if (game.locked) return game.locked.text[game.locked.typed] === key ? game.locked : null;
            return game.targets
                .filter(t => t.text[0] === key)
                .reduce((lowest, t) => (!lowest || t.y > lowest.y) ? t : lowest, null);
        }

        function handleLetter(key) {
            game.keystrokes++;
            const target = findTarget(key);
            if (!target) {
                game.streak = 0;
                app.sound.play('miss');
                elements.arena.classList.remove('bi-miss');
                void elements.arena.offsetWidth;
                elements.arena.classList.add('bi-miss');
                return;
            }
            game.correct++;
            game.streak++;
            game.bestStreak = Math.max(game.bestStreak, game.streak);
            if (STREAK_MILESTONES.includes(game.streak)) {
                toast(`🔥 ${game.streak} op rij!`);
                app.sound.play('streak');
            }
            target.typed++;
            shoot(target);
            if (target.typed === target.text.length) {
                app.sound.play('hit');
                game.hits += target.text.length;
                floatText(`+${target.text.length}`, target);
                checkLiveProgress();
                dropTarget(target);
                target.el.textContent = '💥';
                removeLater(target.el, 'bi-pop');
            } else {
                app.sound.play('shoot');
                game.locked = target;
                target.el.classList.add('bi-locked');
                renderTarget(target);
            }
        }

        function handleKeydown(event) {
            if (elements.panel.hidden || detail.isOpen() || event.ctrlKey || event.metaKey || event.altKey) return;
            if (event.target.closest && event.target.closest('input, textarea')) return;
            elements.capsWarning.hidden = !(event.getModifierState && event.getModifierState('CapsLock'));

            const running = game && !game.over;
            if (!running) {
                if (event.key === ' ' || event.key === 'Enter') {
                    event.preventDefault();
                    startGame();
                }
                return;
            }
            if (event.key.length !== 1) return;
            event.preventDefault();
            const expectsSpace = game.locked && game.locked.text[game.locked.typed] === ' ';
            if (event.key !== ' ' || expectsSpace) handleLetter(event.key);
        }

        function selectLevel(index) {
            if (index >= unlockedCount()) return;
            if (game && !game.over) cancelAnimationFrame(game.rafId);
            game = null;
            clearArena();
            progress.currentLevel = index;
            saveProgress();
            renderAll();
            showOverlay(startOverlayHtml());
        }

        function renderLevelInfo() {
            const level = currentLevel();
            elements.levelName.textContent = `Niveau ${level.name}`;
            const markKeys = level.punctuation.map(m => KEY_FOR_MARK[m] || m);
            const numberKeys = level.maxNumber ? [...level.digits, 'Spatie'] : [];
            elements.keyboard.innerHTML = app.keyboard.renderKeyboard([...level.letters, ...markKeys, ...numberKeys, 'Shift']);
        }

        function renderGoal() {
            const levelBest = logic.bestScore(progress.attempts, progress.currentLevel);
            const medal = logic.medalIndex(levelBest, medals);
            const nextMedal = medals[medal + 1];
            const parts = [`🏆 Record: <strong>${levelBest}</strong>`];
            parts.push(nextMedal
                ? `Volgend doel: ${nextMedal.icon} ${nextMedal.label} bij ${nextMedal.score}`
                : `${medals[medal].icon} Alle medailles! Verbeter je record`);
            const { spotted: seen, next: bird, atCurrentLevel } = spotted();
            if (bird && atCurrentLevel >= perLevel) {
                parts.push(`🐦 Alle vogels van dit niveau gespot`);
            } else if (bird && !seen.length) {
                parts.push('Speel een potje en spot je eerste vogel');
            } else if (bird) {
                parts.push(`Volgende vogel bij score ${bird.minScore}`);
            }
            elements.goal.innerHTML = parts.join(' · ');
        }

        function renderLevels() {
            const count = unlockedCount();
            elements.levelsGrid.innerHTML = '';
            levels.forEach((level, index) => {
                const btn = document.createElement('button');
                btn.className = 'level-button';
                const medal = logic.medalIndex(logic.bestScore(progress.attempts, index), medals);
                if (index < count) {
                    btn.classList.add('unlocked');
                    if (index === progress.currentLevel) btn.classList.add('active');
                    btn.textContent = `${level.name} ${medal >= 0 ? medals[medal].icon : ''}`.trim();
                    btn.title = level.letters.join(' ');
                    btn.addEventListener('click', () => selectLevel(index));
                } else {
                    btn.classList.add('locked');
                    btn.textContent = `${level.name} 🔒`;
                    btn.disabled = true;
                }
                elements.levelsGrid.appendChild(btn);
            });
        }

        function renderRecords() {
            const rows = progress.attempts
                .filter(a => a.level === progress.currentLevel)
                .slice()
                .sort((a, b) => b.score - a.score)
                .slice(0, RECORDS_SHOWN);

            if (!rows.length) {
                elements.records.innerHTML = '<p class="stats-empty">Nog geen potjes op dit niveau.</p>';
                return;
            }

            const rowsHtml = rows.map((a, i) => `
                <tr class="${i === 0 ? 'hs-first' : ''}">
                    <td class="hs-rank">${i === 0 ? '🏆' : i + 1}</td>
                    <td class="hs-date">${app.stats.formatDate(a.ts)}</td>
                    <td class="hs-speed">${a.hits}</td>
                    <td class="hs-acc">${a.accuracy}%</td>
                    <td class="hs-speed">${a.seconds} s</td>
                    <td class="hs-score">${a.score}</td>
                </tr>`).join('');

            elements.records.innerHTML = `
                <table class="hs-table">
                    <thead><tr><th>#</th><th>Datum</th><th>Letters</th><th>Nauwk.</th><th>Tijd</th><th>Score</th></tr></thead>
                    <tbody>${rowsHtml}</tbody>
                </table>`;
        }

        function birdThumb(bird) {
            const photo = (photosById[bird.id] || [])[0];
            return photo
                ? `<img class="bird-photo" src="${photo.src}" alt="${bird.name}" loading="lazy">`
                : `<div class="bird-emoji">${bird.emoji}</div>`;
        }

        function renderBirds() {
            const seen = new Set(spotted().spotted.map(b => b.id));
            elements.birdCount.textContent = `${seen.size} / ${birds.length} vogels gespot · maximaal ${app.config.birdsPerLevel} per niveau`;
            elements.birdGrid.innerHTML = birds.map(bird => seen.has(bird.id)
                ? `<button type="button" class="bird-card" data-bird="${bird.id}">
                        ${birdThumb(bird)}
                        <div class="bird-name">${bird.emoji} ${bird.name}</div>
                        <div class="bird-fact">${bird.fact}</div>
                        <div class="bird-threshold">vanaf score ${bird.minScore}</div>
                   </button>`
                : `<div class="bird-card bird-card-locked">
                        <div class="bird-emoji">❓</div>
                        <div class="bird-threshold">score ${bird.minScore}</div>
                   </div>`).join('');
            elements.birdGrid.querySelectorAll('button.bird-card').forEach(card => {
                card.addEventListener('click', () => {
                    stopGame();
                    detail.open(birds.find(b => b.id === card.dataset.bird));
                });
            });
        }

        function renderAll() {
            renderLevelInfo();
            renderGoal();
            renderLevels();
            renderRecords();
            renderBirds();
        }

        function init() {
            elements.player.textContent = playerBird().emoji;
            renderAll();
            showOverlay(startOverlayHtml());
            elements.overlay.addEventListener('click', () => {
                if (!game || game.over) startGame();
            });
            document.addEventListener('keydown', handleKeydown);
        }

        return { init, stop: stopGame };
    }

    app.birdGame = { createBirdGame };
})();
