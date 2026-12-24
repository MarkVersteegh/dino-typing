(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const SYMBOLS = { E: '🥚', B: '🦴', _: '' };

    function parseCell(text) {
        const [r, c] = text.split(',').map(Number);
        return { r, c };
    }

    function parseMarker(text) {
        const [, dir, r, c, sign] = text.match(/^([hv])(\d),(\d)(.)$/);
        return { dir, r: Number(r), c: Number(c), sign };
    }

    function renderMini(el) {
        const rows = el.dataset.rows.split('/').map(row => row.trim().split(' '));
        const width = rows[0].length;
        const height = rows.length;
        const target = el.dataset.target ? parseCell(el.dataset.target) : { r: -1, c: -1 };
        const related = (el.dataset.related || '').split(' ').filter(Boolean).map(parseCell);
        const answer = SYMBOLS[el.dataset.answer];
        const tryIt = 'try' in el.dataset;

        el.style.setProperty('--cols', width);
        el.style.setProperty('--rows', height);
        const cells = rows.flatMap((row, r) => row.map((token, c) => {
            const isTarget = r === target.r && c === target.c;
            const classes = ['pz-cell'];
            if (token !== '_' && !isTarget) classes.push('pz-given');
            if (isTarget) classes.push('pz-hint-target');
            if (related.some(p => p.r === r && p.c === c)) classes.push('pz-hint-related');
            if (isTarget && tryIt) {
                return `<button type="button" class="${classes.join(' ')}" aria-label="Klik voor het antwoord">?</button>`;
            }
            return `<div class="${classes.join(' ')}">${isTarget ? answer : SYMBOLS[token]}</div>`;
        }));
        const markers = (el.dataset.markers || '').split(' ').filter(Boolean).map(parseMarker).map(m => {
            const left = (m.dir === 'h' ? m.c + 1 : m.c + 0.5) / width * 100;
            const top = (m.dir === 'h' ? m.r + 0.5 : m.r + 1) / height * 100;
            return `<span class="pz-marker" style="left:${left}%;top:${top}%">${m.sign}</span>`;
        });
        el.innerHTML = cells.join('') + markers.join('');

        const button = el.querySelector('button');
        if (button) {
            button.addEventListener('click', () => {
                button.textContent = answer;
                el.classList.add('pz-mini-solved');
            });
        }
    }

    function init() {
        document.querySelectorAll('.pz-mini').forEach(renderMini);
    }

    app.puzzleGuide = { init };
})();
