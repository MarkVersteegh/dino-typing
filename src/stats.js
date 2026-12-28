(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const TIERS = [
        { name: 'Bronze',     minSpeed:  40, minAcc: 75, color: '#b08d57' },
        { name: 'Silver',     minSpeed:  70, minAcc: 82, color: '#94a3b8' },
        { name: 'Gold',       minSpeed: 100, minAcc: 88, color: '#eab308' },
        { name: 'Platinum',   minSpeed: 130, minAcc: 92, color: '#22d3ee' },
        { name: 'Diamond',    minSpeed: 160, minAcc: 95, color: '#60a5fa' },
        { name: 'Master',     minSpeed: 190, minAcc: 97, color: '#a78bfa' },
        { name: 'Grandmaster',minSpeed: 220, minAcc: 98, color: '#f43f5e' },
    ];

    function calcScore(speed, accuracy) {
        return Math.round(speed * Math.pow(accuracy / 100, 2));
    }

    function formatDate(isoString) {
        const d = new Date(isoString);
        return d.toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit', year: '2-digit' })
             + ' ' + d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });
    }

    function tierIndex(speed, accuracy) {
        let reached = -1;
        TIERS.forEach((t, i) => {
            if (speed >= t.minSpeed && accuracy >= t.minAcc) reached = i;
        });
        return reached;
    }

    function renderSkillScale(container, attempts, levelIndex) {
        if (!container) return;

        const valid = attempts.filter(a => a.speed <= 1000);
        if (!valid.length) {
            container.innerHTML = '<p class="stats-empty">Nog geen pogingen geregistreerd.</p>';
            return;
        }

        const overallPB = valid.reduce((b, a) => a.speed > b.speed ? a : b, valid[0]);
        const levelValid = valid.filter(a => a.level === levelIndex);
        const last     = levelValid.length ? levelValid[levelValid.length - 1] : null;
        const levelPB  = levelValid.length ? levelValid.reduce((b, a) => a.speed > b.speed ? a : b, levelValid[0]) : null;

        const maxSpeed = Math.max(250, overallPB.speed);
        const pct = s => (Math.min(s, maxSpeed) / maxSpeed * 100).toFixed(3);
        const ti = last ? tierIndex(last.speed, last.accuracy) : -1;

        // Pre-Bronze segment (0 → first tier threshold)
        const preBronzeEnd = Math.min(TIERS[0].minSpeed, maxSpeed);
        let segmentsHtml = `<div class="ss-segment ss-pre-tier" style="width:${pct(preBronzeEnd)}%">
            <span class="ss-thresh">0</span>
        </div>`;

        for (let i = 0; i < TIERS.length; i++) {
            const lo = TIERS[i].minSpeed;
            if (lo >= maxSpeed) break;
            const hi = i < TIERS.length - 1 ? TIERS[i + 1].minSpeed : maxSpeed;
            const w = (pct(hi) - pct(lo)).toFixed(3);
            const active = i === ti;
            const opacity = i > ti && ti >= 0 ? 0.35 : i <= ti ? 1 : 0.35;
            segmentsHtml += `<div class="ss-segment ${active ? 'ss-active' : ''}" style="width:${w}%; background:${TIERS[i].color}; opacity:${opacity}">
                <span class="ss-name">${TIERS[i].name}</span>
                <span class="ss-thresh">${TIERS[i].minSpeed}</span>
            </div>`;
        }

        let markerHtml = '';

        // Current attempt for this level
        if (last) {
            markerHtml += `
            <div class="ss-marker" style="left:${pct(last.speed)}%">
                <div class="ss-marker-label">${last.speed} APM · ${last.accuracy}%</div>
                <div class="ss-marker-arrow">▲</div>
            </div>`;
        }

        // Level PB — only when strictly better than current, and not equal to overall PB
        const lastSpeed = last ? last.speed : -1;
        if (levelPB && levelPB.speed > lastSpeed && levelPB.speed < overallPB.speed) {
            markerHtml += `
            <div class="ss-marker ss-marker-level-pb" style="left:${pct(levelPB.speed)}%">
                <div class="ss-marker-label">PB niveau: ${levelPB.speed} APM</div>
                <div class="ss-marker-arrow">▲</div>
            </div>`;
        }

        // Overall PB — at proportional position, unless current attempt IS the overall PB
        if (overallPB.speed > lastSpeed) {
            const pbLevelName = app.config.levels[overallPB.level]?.name ?? '';
            markerHtml += `
            <div class="ss-marker ss-marker-overall-pb" style="left:${pct(overallPB.speed)}%">
                <div class="ss-marker-label">PB: ${overallPB.speed} APM<span class="ss-marker-sublabel">${pbLevelName}</span></div>
                <div class="ss-marker-arrow">▲</div>
            </div>`;
        }

        container.innerHTML = `
            <div class="ss-wrap">
                <div class="ss-bar">${segmentsHtml}</div>
                ${markerHtml}
            </div>`;
    }

    function renderSpeedChart(container, attempts, levelIndex) {
        if (!container) return;
        const pts = attempts
            .filter(a => a.level === levelIndex)
            .slice(-10);

        if (pts.length < 2) {
            container.innerHTML = '';
            return;
        }

        const W = 300, H = 60, PAD = 6;
        const speeds = pts.map(a => a.speed);
        const minS = Math.min(...speeds);
        const maxS = Math.max(...speeds);
        const range = maxS - minS || 1;

        const x = i => PAD + (i / (pts.length - 1)) * (W - PAD * 2);
        const y = s => PAD + (1 - (s - minS) / range) * (H - PAD * 2);

        const points = pts.map((a, i) => `${x(i)},${y(a.speed)}`).join(' ');
        const dots = pts.map((a, i) => `<circle class="chart-dot" cx="${x(i)}" cy="${y(a.speed)}" r="3"/>`).join('');

        container.innerHTML = `
            <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
                <polyline class="chart-line" points="${points}"/>
                ${dots}
            </svg>`;
    }

    function attemptsForMode(attempts, capitals) {
        return attempts.filter(a => Boolean(a.capitals) === Boolean(capitals));
    }

    function getTrend(levelIndex, attempts) {
        const lvl = attempts.filter(a => a.level === levelIndex);
        if (lvl.length < 2) return null;
        const last2 = lvl.slice(-2);
        if (last2[1].speed > last2[0].speed) return 'up';
        if (last2[1].speed < last2[0].speed) return 'down';
        return null;
    }

    function createStats(elements, state) {
        function updateDisplay() {
            const attempts = attemptsForMode(state.attempts || [], state.capitals);
            const levels = app.config.levels.map(l => app.exerciseGenerator.levelForMode(l, state.capitals));

            if (attempts.length === 0) {
                elements.statsGrid.innerHTML = '<p class="stats-empty">Nog geen pogingen geregistreerd.</p>';
                renderSkillScale(elements.skillScale, attempts, state.currentLevel);
                renderSpeedChart(elements.speedChart, attempts, state.currentLevel);
                return;
            }

            const index = state.currentLevel;
            const level = levels[index];
            const rows = attempts
                .filter(a => a.level === index)
                .map(a => ({ ...a, score: calcScore(a.speed, a.accuracy) }))
                .sort((a, b) => b.score - a.score)
                .slice(0, 10);

            if (rows.length === 0) {
                elements.statsGrid.innerHTML = '<p class="stats-empty">Nog geen pogingen voor dit niveau.</p>';
            } else {
                const rowsHtml = rows.map((a, i) => `
                    <tr class="${i === 0 ? 'hs-first' : ''}">
                        <td class="hs-rank">${i === 0 ? '🏆' : i + 1}</td>
                        <td class="hs-date">${formatDate(a.ts)}</td>
                        <td class="hs-speed">${a.speed}</td>
                        <td class="hs-acc">${a.accuracy}%</td>
                        <td class="hs-score">${a.score}</td>
                    </tr>`).join('');

                elements.statsGrid.innerHTML = `
                    <div class="hs-level-block">
                        <div class="hs-level-name">${level.name}</div>
                        <table class="hs-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Datum</th>
                                    <th>Tekens/min</th>
                                    <th>Nauwk.</th>
                                    <th>Score</th>
                                </tr>
                            </thead>
                            <tbody>${rowsHtml}</tbody>
                        </table>
                    </div>`;
            }
            renderSkillScale(elements.skillScale, attempts, state.currentLevel);
            renderSpeedChart(elements.speedChart, attempts, index);
        }

        return { updateDisplay, calcScore };
    }

    app.stats = { createStats, calcScore, getTrend, attemptsForMode, formatDate };
})();
