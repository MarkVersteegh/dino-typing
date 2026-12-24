(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const SIZE = 6;
    const HALF = SIZE / 2;
    const EMPTY = 0;
    const EGG = 1;
    const BONE = 2;

    const DIFFICULTIES = [
        { id: 'easy',   label: 'Makkelijk', lookahead: false, extraGivens: 6, preferHard: false },
        { id: 'normal', label: 'Normaal',   lookahead: false, extraGivens: 0, preferHard: false },
        { id: 'hard',   label: 'Moeilijk',  lookahead: true,  extraGivens: 0, preferHard: true }
    ];
    const START_MARKERS = 14;
    const HARD_ATTEMPTS = 12;

    const ROWS = Array.from({ length: SIZE }, (_, r) => Array.from({ length: SIZE }, (_, c) => r * SIZE + c));
    const COLS = Array.from({ length: SIZE }, (_, c) => Array.from({ length: SIZE }, (_, r) => r * SIZE + c));
    const LINES = [...ROWS, ...COLS];
    const ALL_EDGES = [];
    for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
            const i = r * SIZE + c;
            if (c < SIZE - 1) ALL_EDGES.push([i, i + 1]);
            if (r < SIZE - 1) ALL_EDGES.push([i, i + SIZE]);
        }
    }

    function opposite(v) {
        return v === EGG ? BONE : EGG;
    }

    function shuffle(arr, rand) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function fitsAt(board, i) {
        const r = Math.floor(i / SIZE);
        const c = i % SIZE;
        const v = board[i];
        if (ROWS[r].filter(j => board[j] === v).length > HALF) return false;
        if (COLS[c].filter(j => board[j] === v).length > HALF) return false;
        if (c >= 2 && board[i - 1] === v && board[i - 2] === v) return false;
        if (r >= 2 && board[i - SIZE] === v && board[i - 2 * SIZE] === v) return false;
        return true;
    }

    function generateSolution(rand = Math.random) {
        const board = new Array(SIZE * SIZE).fill(EMPTY);
        function fill(i) {
            if (i === board.length) return true;
            for (const v of shuffle([EGG, BONE], rand)) {
                board[i] = v;
                if (fitsAt(board, i) && fill(i + 1)) return true;
            }
            board[i] = EMPTY;
            return false;
        }
        fill(0);
        return board;
    }

    // Applies only forced deductions, so a board it completes is the one and only solution.
    function edgeLine(e) {
        return e.b === e.a + 1 ? Math.floor(e.a / SIZE) : SIZE + e.a % SIZE;
    }

    function pairNeighbours(e) {
        const step = e.b - e.a;
        const line = LINES[edgeLine(e)];
        return [e.a - step, e.b + step].filter(i => line.includes(i));
    }

    function pairDeductions(board, edges) {
        const found = [];
        for (const e of edges) {
            if (board[e.a] || board[e.b]) continue;
            const lineIndex = edgeLine(e);
            const line = LINES[lineIndex];
            for (const v of [EGG, BONE]) {
                const xs = line.filter(i => board[i] === v);
                if (e.same) {
                    pairNeighbours(e).filter(n => board[n] === v).forEach(n => found.push(
                        { rule: 'eq-neighbour', edge: e, lineIndex, v, value: opposite(v), targets: [e.a, e.b], support: [n] }));
                    if (xs.length === HALF - 1) found.push(
                        { rule: 'eq-count', edge: e, lineIndex, v, value: opposite(v), targets: [e.a, e.b], support: xs });
                } else if (xs.length === HALF - 1) {
                    const targets = line.filter(i => board[i] === EMPTY && i !== e.a && i !== e.b);
                    if (targets.length) found.push(
                        { rule: 'x-count', edge: e, lineIndex, v, value: opposite(v), targets, support: [e.a, e.b, ...xs] });
                }
            }
        }
        const order = ['eq-neighbour', 'eq-count', 'x-count'];
        return found.sort((x, y) => order.indexOf(x.rule) - order.indexOf(y.rule));
    }

    const LINE_PATTERNS = [];
    for (let mask = 0; mask < 2 ** SIZE; mask++) {
        const pattern = Array.from({ length: SIZE }, (_, k) => (mask >> k) & 1 ? EGG : BONE);
        const balanced = pattern.filter(v => v === EGG).length === HALF;
        const noThree = pattern.every((v, k) => k < 2 || v !== pattern[k - 1] || v !== pattern[k - 2]);
        if (balanced && noThree) LINE_PATTERNS.push(pattern);
    }

    function lineEdges(line, edges) {
        return edges.filter(e => line.includes(e.a) && line.includes(e.b));
    }

    function lineCompletions(board, line, edges) {
        const inner = lineEdges(line, edges);
        return LINE_PATTERNS.filter(pattern =>
            pattern.every((v, k) => !board[line[k]] || board[line[k]] === v) &&
            inner.every(e => (pattern[line.indexOf(e.a)] === pattern[line.indexOf(e.b)]) === e.same));
    }

    // Returns null when some line can no longer be completed.
    function lineDeductions(board, edges) {
        const found = [];
        for (let l = 0; l < LINES.length; l++) {
            const line = LINES[l];
            const options = lineCompletions(board, line, edges);
            if (!options.length) return null;
            line.forEach((i, k) => {
                if (board[i] === EMPTY && options.every(o => o[k] === options[0][k])) {
                    found.push({ lineIndex: l, index: i, value: options[0][k] });
                }
            });
        }
        return found;
    }

    function propagate(board, edges) {
        let changed = true;
        function set(i, v) {
            board[i] = v;
            changed = true;
        }
        while (changed) {
            changed = false;
            for (const line of LINES) {
                for (const v of [EGG, BONE]) {
                    const count = line.filter(i => board[i] === v).length;
                    if (count > HALF) return false;
                    if (count === HALF) line.forEach(i => { if (board[i] === EMPTY) set(i, opposite(v)); });
                }
                for (let k = 0; k + 2 < SIZE; k++) {
                    const trio = [line[k], line[k + 1], line[k + 2]];
                    for (const v of [EGG, BONE]) {
                        const same = trio.filter(i => board[i] === v).length;
                        if (same === 3) return false;
                        const empties = trio.filter(i => board[i] === EMPTY);
                        if (same === 2 && empties.length === 1) set(empties[0], opposite(v));
                    }
                }
            }
            for (const e of edges) {
                const va = board[e.a];
                const vb = board[e.b];
                if (va && vb) {
                    if ((va === vb) !== e.same) return false;
                } else if (va) {
                    set(e.b, e.same ? va : opposite(va));
                } else if (vb) {
                    set(e.a, e.same ? vb : opposite(vb));
                }
            }
            for (const d of pairDeductions(board, edges)) {
                d.targets.forEach(i => { if (board[i] === EMPTY) set(i, d.value); });
            }
            const forced = lineDeductions(board, edges);
            if (!forced) return false;
            forced.forEach(d => { if (board[d.index] === EMPTY) set(d.index, d.value); });
        }
        return true;
    }

    function solveLogically(givens, edges, lookahead) {
        const board = [...givens];
        for (;;) {
            if (!propagate(board, edges)) return null;
            if (!board.includes(EMPTY)) return board;
            if (!lookahead) return null;
            let progress = false;
            for (let i = 0; i < board.length && !progress; i++) {
                if (board[i] !== EMPTY) continue;
                for (const v of [EGG, BONE]) {
                    const trial = [...board];
                    trial[i] = v;
                    if (!propagate(trial, edges)) {
                        board[i] = opposite(v);
                        progress = true;
                        break;
                    }
                }
            }
            if (!progress) return null;
        }
    }

    function countSolutions(givens, edges, limit = 2) {
        let count = 0;
        function search(board) {
            if (count >= limit || !propagate(board, edges)) return;
            const i = board.indexOf(EMPTY);
            if (i === -1) {
                count++;
                return;
            }
            for (const v of [EGG, BONE]) {
                const next = [...board];
                next[i] = v;
                search(next);
            }
        }
        search([...givens]);
        return count;
    }

    function isSolvable(givens, edges, lookahead) {
        return solveLogically(givens, edges, lookahead) !== null;
    }

    function minimizeClues(solution, rand, lookahead) {
        let givens = [...solution];
        let edges = shuffle(ALL_EDGES, rand).slice(0, START_MARKERS)
            .map(([a, b]) => ({ a, b, same: solution[a] === solution[b] }));
        const clues = [
            ...shuffle(givens.map((_, i) => ({ cell: i })), rand),
            ...edges.map(edge => ({ edge }))
        ];
        for (const clue of clues) {
            if (clue.edge) {
                const fewer = edges.filter(e => e !== clue.edge);
                if (isSolvable(givens, fewer, lookahead)) edges = fewer;
            } else {
                const fewer = [...givens];
                fewer[clue.cell] = EMPTY;
                if (isSolvable(fewer, edges, lookahead)) givens = fewer;
            }
        }
        return { givens, edges };
    }

    function difficultyById(id) {
        return DIFFICULTIES.find(d => d.id === id) || DIFFICULTIES[1];
    }

    function generatePuzzle(difficultyId, rand = Math.random) {
        const difficulty = difficultyById(difficultyId);
        let puzzle;
        for (let attempt = 0; attempt < (difficulty.preferHard ? HARD_ATTEMPTS : 1); attempt++) {
            const solution = generateSolution(rand);
            const { givens, edges } = minimizeClues(solution, rand, difficulty.lookahead);
            puzzle = { difficulty: difficulty.id, solution, givens, edges };
            if (!difficulty.preferHard || !isSolvable(givens, edges, false)) break;
        }
        const hidden = shuffle(puzzle.givens.map((v, i) => v ? -1 : i).filter(i => i >= 0), rand);
        hidden.slice(0, difficulty.extraGivens).forEach(i => { puzzle.givens[i] = puzzle.solution[i]; });
        return puzzle;
    }

    function validate(board, edges) {
        const badCells = new Set();
        const badRows = [];
        const badCols = [];
        const badEdges = [];

        function lineIsBad(line) {
            return [EGG, BONE].some(v => line.filter(i => board[i] === v).length > HALF);
        }
        ROWS.forEach((line, r) => { if (lineIsBad(line)) badRows.push(r); });
        COLS.forEach((line, c) => { if (lineIsBad(line)) badCols.push(c); });

        for (const line of LINES) {
            for (let k = 0; k + 2 < SIZE; k++) {
                const trio = [line[k], line[k + 1], line[k + 2]];
                const v = board[trio[0]];
                if (v && trio.every(i => board[i] === v)) trio.forEach(i => badCells.add(i));
            }
        }

        edges.forEach((e, index) => {
            const va = board[e.a];
            const vb = board[e.b];
            if (va && vb && (va === vb) !== e.same) badEdges.push(index);
        });

        const hasErrors = badCells.size > 0 || badRows.length > 0 || badCols.length > 0 || badEdges.length > 0;
        return {
            badCells: [...badCells].sort((a, b) => a - b),
            badRows,
            badCols,
            badEdges,
            solved: !hasErrors && !board.includes(EMPTY)
        };
    }

    const HINT_GUIDE = {
        mistake: { label: 'Foutje', anchor: 'fouten' },
        marker: { label: 'Tekentje', anchor: 'tekentje' },
        pair: { label: 'Twee naast elkaar', anchor: 'twee-naast-elkaar' },
        gap: { label: 'Gat ertussen', anchor: 'gat' },
        count: { label: 'Tellen', anchor: 'tellen' },
        'eq-neighbour': { label: '=-paar met een buur', anchor: 'is-paar-buur' },
        'eq-count': { label: '=-paar en tellen', anchor: 'is-paar-tellen' },
        'x-count': { label: '×-paar en tellen', anchor: 'keer-paar-tellen' },
        rand: { label: 'Aan beide randen', anchor: 'rand' },
        'bijna-vol': { label: 'Bijna vol', anchor: 'bijna-vol' },
        'paar-in-rij': { label: 'Paar in de rij', anchor: 'paar-in-rij' },
        'rij-afmaken': { label: 'Rij afmaken', anchor: 'rij-afmaken' },
        verborgen: { label: 'Verborgen tekentjes', anchor: 'verborgen' },
        'lookahead-short': { label: 'Stel dat…', anchor: 'stel-dat' },
        lookahead: { label: 'Stel dat…', anchor: 'stel-dat' }
    };
    const SYMBOL = { [EGG]: '🥚', [BONE]: '🦴' };
    const NEIGHBOUR_WORD = { [-1]: 'Links', 1: 'Rechts', [-SIZE]: 'Erboven', [SIZE]: 'Eronder' };

    function lineName(lineIndex) {
        return lineIndex < SIZE ? `rij ${lineIndex + 1}` : `kolom ${lineIndex - SIZE + 1}`;
    }

    function cellName(i) {
        return `rij ${Math.floor(i / SIZE) + 1}, kolom ${i % SIZE + 1}`;
    }

    function markerSign(e) {
        return e.same ? '=' : '×';
    }

    function makeHint(rule, index, value, cells, text, because = '') {
        return { rule, index, row: Math.floor(index / SIZE), col: index % SIZE, value, cells, text, because };
    }

    function markerHints(board, edges) {
        const hints = [];
        for (const e of edges) {
            const [known, target] = board[e.a] && !board[e.b] ? [e.a, e.b] : board[e.b] && !board[e.a] ? [e.b, e.a] : [];
            if (known === undefined) continue;
            const v = board[known];
            const value = e.same ? v : opposite(v);
            const where = NEIGHBOUR_WORD[known - target];
            const text = e.same
                ? `Tussen deze twee vakjes staat een =. ${where} staat een ${SYMBOL[v]}, dus hier moet ook een ${SYMBOL[v]}.`
                : `Tussen deze twee vakjes staat een ×: ze zijn verschillend. ${where} staat een ${SYMBOL[v]}, dus hier moet een ${SYMBOL[value]}.`;
            hints.push(makeHint('marker', target, value, [known], text, `door de ${markerSign(e)} ertussen`));
        }
        return hints;
    }

    function trioHints(board, wantGap) {
        const hints = [];
        LINES.forEach((line, l) => {
            const together = l < SIZE ? 'naast elkaar' : 'onder elkaar';
            for (let k = 0; k + 2 < SIZE; k++) {
                const trio = [line[k], line[k + 1], line[k + 2]];
                const empties = trio.filter(i => board[i] === EMPTY);
                if (empties.length !== 1) continue;
                const filled = trio.filter(i => board[i] !== EMPTY);
                const v = board[filled[0]];
                if (board[filled[1]] !== v || (empties[0] === trio[1]) !== wantGap) continue;
                const value = opposite(v);
                const text = wantGap
                    ? `Aan beide kanten van dit vakje staat een ${SYMBOL[v]}. Nog een ${SYMBOL[v]} ertussen geeft 3 ${together}, en dat mag niet. Dus hier komt een ${SYMBOL[value]}.`
                    : `Er staan al twee ${SYMBOL[v]} ${together}. Een derde mag niet, dus hier komt een ${SYMBOL[value]}.`;
                const because = wantGap ? `want het zit dan tussen twee ${SYMBOL[v]}` : `want er staan dan al twee ${SYMBOL[v]} ${together}`;
                hints.push(makeHint(wantGap ? 'gap' : 'pair', empties[0], value, filled, text, because));
            }
        });
        return hints;
    }

    function countHints(board) {
        const hints = [];
        LINES.forEach((line, l) => {
            for (const v of [EGG, BONE]) {
                const xs = line.filter(i => board[i] === v);
                if (xs.length !== HALF) continue;
                const value = opposite(v);
                const text = `In ${lineName(l)} staan al 3 ${SYMBOL[v]}. Meer mag niet, dus de lege vakjes worden ${SYMBOL[value]}.`;
                line.filter(i => board[i] === EMPTY).forEach(i =>
                    hints.push(makeHint('count', i, value, xs, text, `want ${lineName(l)} heeft dan al 3 ${SYMBOL[v]}`)));
            }
        });
        return hints;
    }

    function pairRuleHints(board, edges) {
        return pairDeductions(board, edges).flatMap(d => {
            const v = SYMBOL[d.v];
            const value = SYMBOL[d.value];
            const name = lineName(d.lineIndex);
            const texts = {
                'eq-neighbour': `Deze twee vakjes moeten hetzelfde zijn (=). Als het allebei ${v} wordt, staan er 3 ${v} op een rij met de ${v} ernaast. Dus worden ze allebei ${value}.`,
                'eq-count': `Deze twee vakjes moeten hetzelfde zijn (=). In ${name} staan al 2 ${v}. Als deze twee ook ${v} worden, zijn het er 4, en dat mag niet. Dus worden ze allebei ${value}.`,
                'x-count': `Tussen deze twee vakjes staat een ×, dus daar komt precies één 🥚 en één 🦴. In ${name} staan verder al 2 ${v}; met die ene erbij zijn het er 3. Dus worden de andere lege vakjes in ${name} ${value}.`
            };
            const because = {
                'eq-neighbour': `door de = en de ${v} ernaast`,
                'eq-count': `door de = en de 2 ${v} in ${name}`,
                'x-count': `door de × en de 2 ${v} in ${name}`
            };
            return d.targets.map(t => makeHint(d.rule, t, d.value,
                [...d.targets.filter(x => x !== t), ...d.support.filter(x => x !== t)], texts[d.rule], because[d.rule]));
        });
    }

    const LINE_RULE_ORDER = ['rand', 'bijna-vol', 'paar-in-rij', 'rij-afmaken'];

    function lineViolation(board, line, edges) {
        for (let k = 0; k + 2 < SIZE; k++) {
            const trio = [line[k], line[k + 1], line[k + 2]];
            const v = board[trio[0]];
            if (v && trio.every(i => board[i] === v)) return { text: `staan er 3 ${SYMBOL[v]} op een rij`, cells: trio };
        }
        const broken = lineEdges(line, edges).find(e => (board[e.a] === board[e.b]) !== e.same);
        return { text: `klopt de ${markerSign(broken)} tussen ${cellName(broken.a)} en ${cellName(broken.b)} niet meer`, cells: [broken.a, broken.b] };
    }

    function explainLineDeduction(board, edges, { lineIndex, index, value }) {
        const line = LINES[lineIndex];
        const name = lineName(lineIndex);
        const because = `want anders kan ${name} nooit goed worden afgemaakt`;
        const filled = line.filter(i => board[i] !== EMPTY);
        const x = [EGG, BONE].find(v => line.filter(i => board[i] === v).length === HALF - 1);

        if (x) {
            const xs = line.filter(i => board[i] === x);
            const atBothEnds = xs[0] === line[0] && xs[1] === line[SIZE - 1];
            const rule = atBothEnds ? 'rand' : 'bijna-vol';
            const intro = atBothEnds ? `Aan beide uiteinden van ${name} staat een ${SYMBOL[x]}. ` : '';
            const start = `${intro}In ${name} staan al 2 ${SYMBOL[x]}, dus er moet er nog precies één bij.`;
            if (value === x) {
                const text = `${start} Op elke andere lege plek in ${name} gaat het mis, dus de laatste ${SYMBOL[x]} komt hier.`;
                return makeHint(rule, index, value, xs, text, because);
            }
            const trial = [...board];
            line.forEach(i => { if (!board[i]) trial[i] = i === index ? x : value; });
            const violation = lineViolation(trial, line, edges);
            const text = `${start} Komt die hier, dan worden de andere lege vakjes in ${name} allemaal ${SYMBOL[value]}, en dan ${violation.text}. Dus hier komt een ${SYMBOL[value]}.`;
            return makeHint(rule, index, value, unique([...xs, ...violation.cells], index), text, because);
        }

        const inner = lineEdges(line, edges);
        const other = SYMBOL[opposite(value)];
        if (inner.length) {
            const pairText = inner[0].same
                ? 'zit een =: die twee vakjes zijn samen 2 van hetzelfde'
                : 'zit een ×: die twee vakjes zijn samen één 🥚 en één 🦴';
            const text = `In ${name} ${pairText}. Als hier een ${other} komt, lukt het nooit om ${name} goed af te maken (3 en 3, en nooit 3 op een rij). Dus hier komt een ${SYMBOL[value]}.`;
            return makeHint('paar-in-rij', index, value, unique([...inner.flatMap(e => [e.a, e.b]), ...filled], index), text, because);
        }
        const text = `In ${name} kan dit vakje alleen een ${SYMBOL[value]} zijn: met een ${other} lukt het nooit om ${name} goed af te maken (3 en 3, en nooit 3 op een rij).`;
        return makeHint('rij-afmaken', index, value, filled, text, because);
    }

    function lineHints(board, edges) {
        return (lineDeductions(board, edges) || [])
            .map(d => explainLineDeduction(board, edges, d))
            .sort((a, b) => LINE_RULE_ORDER.indexOf(a.rule) - LINE_RULE_ORDER.indexOf(b.rule));
    }

    function simpleHints(board, edges) {
        return [
            ...markerHints(board, edges),
            ...trioHints(board, false),
            ...trioHints(board, true),
            ...countHints(board),
            ...pairRuleHints(board, edges),
            ...lineHints(board, edges)
        ];
    }

    function sameCells(e, a, b) {
        return (e.a === a && e.b === b) || (e.a === b && e.b === a);
    }

    function relationsOf(board, edges) {
        const relations = edges
            .filter(e => !board[e.a] && !board[e.b])
            .map(e => ({ a: e.a, b: e.b, same: e.same, kind: 'marker' }));
        LINES.forEach((line, l) => {
            const options = lineCompletions(board, line, edges);
            if (!options.length) return;
            const empties = line.filter(i => !board[i]);
            const inner = lineEdges(line, edges);
            empties.forEach((a, x) => empties.slice(x + 1).forEach(b => {
                if (inner.some(e => sameCells(e, a, b))) return;
                const [ka, kb] = [line.indexOf(a), line.indexOf(b)];
                const same = options[0][ka] === options[0][kb];
                if (!options.every(o => (o[ka] === o[kb]) === same)) return;
                relations.push({ a, b, same, kind: empties.length === 2 ? 'two-left' : 'line', lineIndex: l });
            }));
        });
        return relations;
    }

    function relationPath(relations, from, to, skip) {
        const previous = new Map([[from, null]]);
        const queue = [from];
        while (queue.length) {
            const cell = queue.shift();
            if (cell === to) break;
            for (const r of relations) {
                if (skip(r)) continue;
                const next = r.a === cell ? r.b : r.b === cell ? r.a : null;
                if (next === null || previous.has(next)) continue;
                previous.set(next, { cell, relation: r });
                queue.push(next);
            }
        }
        if (!previous.has(to)) return null;
        const path = [];
        for (let cell = to; previous.get(cell); cell = previous.get(cell).cell) path.unshift(previous.get(cell).relation);
        return path;
    }

    function relationText(r) {
        const pair = `${cellName(r.a)} en ${cellName(r.b)}`;
        const kind = r.same ? 'hetzelfde' : 'verschillend';
        if (r.kind === 'marker') return `${pair} zijn ${kind} (door de ${r.same ? '=' : '×'})`;
        if (r.kind === 'two-left') return `${pair} zijn ${kind}, want in ${lineName(r.lineIndex)} zijn alleen die twee nog leeg en er moet nog één 🥚 en één 🦴 bij`;
        return `${pair} zijn ${kind}, want anders kan ${lineName(r.lineIndex)} niet goed worden afgemaakt`;
    }

    function hiddenRelationHints(board, edges) {
        const relations = relationsOf(board, edges);
        const hints = [];
        LINES.forEach((line, l) => {
            const empties = line.filter(i => !board[i]);
            const plain = lineCompletions(board, line, edges);
            empties.forEach((p, x) => empties.slice(x + 1).forEach(q => {
                const path = relationPath(relations, p, q, r => r.lineIndex === l || lineEdges(line, [r]).length > 0);
                if (!path) return;
                const same = path.filter(r => !r.same).length % 2 === 0;
                const options = plain.filter(o => (o[line.indexOf(p)] === o[line.indexOf(q)]) === same);
                if (!options.length) return;
                empties.forEach(t => {
                    const k = line.indexOf(t);
                    if (!options.every(o => o[k] === options[0][k])) return;
                    const value = options[0][k];
                    const other = SYMBOL[opposite(value)];
                    const text = `Zoek de verborgen tekentjes: ${path.map(relationText).join('; ')}. ` +
                        `Dus zijn ${cellName(p)} en ${cellName(q)} ${same ? 'hetzelfde' : 'verschillend'}. ` +
                        `Daardoor kan dit vakje in ${lineName(l)} alleen een ${SYMBOL[value]} zijn: met een ${other} lukt het nooit om ${lineName(l)} goed af te maken.`;
                    const cells = unique(path.flatMap(r => [r.a, r.b]), t);
                    hints.push({ ...makeHint('verborgen', t, value, cells, text), depth: path.length });
                });
            }));
        });
        return hints.sort((a, b) => a.depth - b.depth);
    }

    function describeViolation(board, edges) {
        for (let l = 0; l < LINES.length; l++) {
            const line = LINES[l];
            for (let k = 0; k + 2 < SIZE; k++) {
                const trio = [line[k], line[k + 1], line[k + 2]];
                const v = board[trio[0]];
                if (v && trio.every(i => board[i] === v)) {
                    return { text: `staan er 3 ${SYMBOL[v]} op een rij in ${lineName(l)}`, cells: trio };
                }
            }
            for (const v of [EGG, BONE]) {
                const xs = line.filter(i => board[i] === v);
                if (xs.length > HALF) return { text: `staan er meer dan 3 ${SYMBOL[v]} in ${lineName(l)}`, cells: xs };
            }
        }
        for (const e of edges) {
            if (board[e.a] && board[e.b] && (board[e.a] === board[e.b]) !== e.same) {
                return { text: `klopt de ${markerSign(e)} tussen ${cellName(e.a)} en ${cellName(e.b)} niet meer`, cells: [e.a, e.b] };
            }
        }
        return null;
    }

    function unique(cells, without) {
        return [...new Set(cells)].filter(c => c !== without);
    }

    function neededSteps(steps, ending) {
        const needed = new Set(ending.cells);
        const kept = [];
        for (let k = steps.length - 1; k >= 0; k--) {
            if (!needed.has(steps[k].index)) continue;
            kept.unshift(steps[k]);
            steps[k].cells.forEach(c => needed.add(c));
        }
        return kept;
    }

    function chainToContradiction(board, edges, i, v) {
        const trial = [...board];
        trial[i] = v;
        const steps = [];
        for (;;) {
            const violation = describeViolation(trial, edges);
            if (violation) return { steps: neededSteps(steps, violation), ending: { conflict: false, ...violation } };
            const hints = simpleHints(trial, edges);
            for (const a of hints) {
                const b = hints.find(h => h.index === a.index && h.value !== a.value);
                if (b) {
                    const ending = {
                        conflict: true,
                        text: `moet ${cellName(a.index)} een ${SYMBOL[a.value]} worden (${a.because}), maar ook een ${SYMBOL[b.value]} (${b.because})`,
                        cells: [a.index, ...a.cells, ...b.cells]
                    };
                    return { steps: neededSteps(steps, ending), ending };
                }
            }
            if (!hints.length) return null;
            trial[hints[0].index] = hints[0].value;
            steps.push(hints[0]);
        }
    }

    function lookaheadHint(board, edges) {
        let best = null;
        for (let i = 0; i < board.length; i++) {
            if (board[i] !== EMPTY) continue;
            for (const v of [EGG, BONE]) {
                const chain = chainToContradiction(board, edges, i, v);
                if (chain && (!best || chain.steps.length < best.chain.steps.length)) best = { i, v, chain };
            }
        }
        if (!best) return null;

        const { i, v, chain: { steps, ending } } = best;
        const value = opposite(v);
        const shown = steps.length <= 3 ? steps : steps.slice(0, 2);
        const stepTexts = shown.map(h => `wordt ${cellName(h.index)} een ${SYMBOL[h.value]} (${h.because})`);
        const more = steps.length > shown.length ? `, en zo nog ${steps.length - shown.length} stappen verder` : '';
        const middle = steps.length ? ` Dan ${stepTexts.join(', daarna ')}${more}.` : '';
        const conclusion = ending.conflict
            ? `${steps.length ? 'Maar dan' : 'Dan'} ${ending.text}.`
            : `Maar dan ${ending.text}.`;
        const text = `Stel dat hier een ${SYMBOL[v]} komt.${middle} ${conclusion} Dat kan niet, dus hier moet een ${SYMBOL[value]}.`;
        const rule = steps.length <= 1 ? 'lookahead-short' : 'lookahead';
        return { ...makeHint(rule, i, value, unique([...shown.map(h => h.index), ...ending.cells], i), text), depth: steps.length };
    }

    function mistakeHint(puzzle, board) {
        const result = validate(board, puzzle.edges);
        const editable = i => puzzle.givens[i] === EMPTY && board[i] !== EMPTY;
        const pickWrong = cells => cells.filter(editable).find(i => board[i] !== puzzle.solution[i]) ?? cells.find(editable);
        const candidates = [];

        if (result.badCells.length) {
            candidates.push([result.badCells, i => `Hier staan 3 ${SYMBOL[board[i]]} op een rij. Er mogen er maximaal 2 naast of onder elkaar staan.`]);
        }
        result.badRows.forEach(r => candidates.push([ROWS[r], () => 'In deze rij staan meer dan 3 van hetzelfde. Het moeten er precies 3 en 3 zijn.']));
        result.badCols.forEach(c => candidates.push([COLS[c], () => 'In deze kolom staan meer dan 3 van hetzelfde. Het moeten er precies 3 en 3 zijn.']));
        result.badEdges.forEach(index => {
            const e = puzzle.edges[index];
            candidates.push([[e.a, e.b], () => e.same
                ? 'Tussen deze twee vakjes staat een =, maar ze zijn niet hetzelfde.'
                : 'Tussen deze twee vakjes staat een ×, maar ze zijn hetzelfde.']);
        });

        for (const [cells, explain] of candidates) {
            const wrong = pickWrong(cells);
            if (wrong === undefined) continue;
            const text = `Dit vakje klopt niet: ${explain(wrong)} Haal het weg of verander het.`;
            return makeHint('mistake', wrong, EMPTY, cells.filter(i => i !== wrong && board[i] !== EMPTY), text);
        }

        const wrong = board.findIndex((v, i) => editable(i) && v !== puzzle.solution[i]);
        if (wrong === -1) return null;
        return makeHint('mistake', wrong, EMPTY, [], 'Dit vakje klopt niet met de oplossing. Haal het weg en probeer opnieuw.');
    }

    function findHint(puzzle, board) {
        return mistakeHint(puzzle, board)
            || simpleHints(board, puzzle.edges)[0]
            || hiddenRelationHints(board, puzzle.edges)[0]
            || lookaheadHint(board, puzzle.edges)
            || null;
    }

    function nextValue(v) {
        return (v + 1) % 3;
    }

    app.puzzleLogic = {
        SIZE, EMPTY, EGG, BONE, DIFFICULTIES, HINT_GUIDE,
        generateSolution, generatePuzzle, solveLogically, countSolutions, validate, findHint, simpleHints, nextValue
    };
})();
