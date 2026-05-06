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

    // Returns position (%) on the skill bar proportional to speed within its tier segment.
    function markerPos(speed, ti) {
        const n = TIERS.length;
        const segW = 100 / n;
        if (ti < 0) return 0;
        const lo = TIERS[ti].minSpeed;
        const hi = ti < n - 1 ? TIERS[ti + 1].minSpeed : lo + 30;
        const frac = Math.min((speed - lo) / (hi - lo), 1);
        return segW * ti + segW * frac;
    }

    function renderSkillScale(container, attempts) {
        if (!container) return;

        const valid = attempts.filter(a => a.speed <= 1000);
        const last = valid.length ? valid[valid.length - 1] : null;
        const ti = last ? tierIndex(last.speed, last.accuracy) : -1;

        const n = TIERS.length;
        const segW = 100 / n;

        const segments = TIERS.map((t, i) => {
            const active = i === ti;
            return `
                <div class="ss-segment ${active ? 'ss-active' : ''}" style="background:${t.color}; opacity:${i > ti && ti >= 0 ? 0.35 : i <= ti ? 1 : 0.35}">
                    <span class="ss-name">${t.name}</span>
                    <span class="ss-thresh">${t.minSpeed} APM · ${t.minAcc}%</span>
                </div>`;
        }).join('');

        let markerHtml = '';
        if (last) {
            const pos = markerPos(last.speed, ti);
            markerHtml = `
                <div class="ss-marker" style="left:${pos}%">
                    <div class="ss-marker-label">${last.speed} APM · ${last.accuracy}%</div>
                    <div class="ss-marker-arrow">▲</div>
                </div>`;

            // Personal best marker — only when the last attempt is not already the best
            const best = valid.reduce((b, a) => a.speed > b.speed ? a : b, valid[0]);
            if (best.speed > last.speed) {
                const bestTi = tierIndex(best.speed, best.accuracy);
                const bestPos = markerPos(best.speed, bestTi);
                markerHtml += `
                <div class="ss-marker ss-marker-best" style="left:${bestPos}%">
                    <div class="ss-marker-label">PB: ${best.speed} APM</div>
                    <div class="ss-marker-arrow">▲</div>
                </div>`;
            }
        }

        const noAttempt = !last ? '<p class="stats-empty">Nog geen pogingen geregistreerd.</p>' : '';

        container.innerHTML = `
            <div class="ss-wrap">
                <div class="ss-bar">${segments}</div>
                ${markerHtml}
            </div>
            ${noAttempt}`;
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
            const attempts = state.attempts || [];
            const levels = app.config.levels;

            if (attempts.length === 0) {
                elements.statsGrid.innerHTML = '<p class="stats-empty">Nog geen pogingen geregistreerd.</p>';
                renderSkillScale(elements.skillScale, attempts);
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
            renderSkillScale(elements.skillScale, attempts);
            renderSpeedChart(elements.speedChart, attempts, index);
        }

        return { updateDisplay, calcScore };
    }

    app.stats = { createStats, calcScore, getTrend };
})();
