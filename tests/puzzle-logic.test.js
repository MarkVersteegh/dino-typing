const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { createEnv, ROOT } = require('./helpers');

const env = createEnv();
const logic = env.window.MousePracticeApp.puzzleLogic;
const { SIZE, EMPTY, EGG, BONE } = logic;

function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 2 ** 32;
    };
}

function lines(board) {
    const rows = [];
    const cols = [];
    for (let i = 0; i < SIZE; i++) {
        rows.push(board.slice(i * SIZE, (i + 1) * SIZE));
        cols.push(Array.from({ length: SIZE }, (_, r) => board[r * SIZE + i]));
    }
    return [...rows, ...cols];
}

function assertFollowsRules(board) {
    for (const line of lines(board)) {
        assert.strictEqual(line.filter(v => v === EGG).length, SIZE / 2);
        assert.strictEqual(line.filter(v => v === BONE).length, SIZE / 2);
        for (let k = 0; k + 2 < SIZE; k++) {
            assert.ok(!(line[k] === line[k + 1] && line[k + 1] === line[k + 2]), 'three in a row');
        }
    }
}

// Alternating rows: every line has 3 + 3 and never two equal neighbours.
const SOLVED = [
    1, 2, 1, 2, 1, 2,
    2, 1, 2, 1, 2, 1,
    1, 2, 1, 2, 1, 2,
    2, 1, 2, 1, 2, 1,
    1, 2, 1, 2, 1, 2,
    2, 1, 2, 1, 2, 1
];

describe('puzzle logic', () => {
    describe('generateSolution', () => {
        it('fills every cell and follows all rules', () => {
            for (let seed = 1; seed <= 30; seed++) {
                const board = logic.generateSolution(seededRandom(seed));
                assert.strictEqual(board.length, SIZE * SIZE);
                assert.ok(!board.includes(EMPTY));
                assertFollowsRules(board);
            }
        });

        it('is deterministic for the same random function', () => {
            assert.deepStrictEqual(logic.generateSolution(seededRandom(7)), logic.generateSolution(seededRandom(7)));
        });
    });

    describe('generatePuzzle', () => {
        for (const difficulty of logic.DIFFICULTIES) {
            it(`${difficulty.label}: every puzzle has exactly one solution, reachable by logic`, () => {
                for (let seed = 1; seed <= 15; seed++) {
                    const puzzle = logic.generatePuzzle(difficulty.id, seededRandom(seed));
                    assertFollowsRules(puzzle.solution);
                    assert.strictEqual(logic.countSolutions(puzzle.givens, puzzle.edges), 1);
                    assert.deepStrictEqual(logic.solveLogically(puzzle.givens, puzzle.edges, true), puzzle.solution);
                    puzzle.givens.forEach((v, i) => {
                        if (v !== EMPTY) assert.strictEqual(v, puzzle.solution[i]);
                    });
                    puzzle.edges.forEach(e => {
                        assert.ok(e.b === e.a + 1 || e.b === e.a + SIZE);
                        if (e.b === e.a + 1) assert.notStrictEqual(e.a % SIZE, SIZE - 1);
                        assert.strictEqual(e.same, puzzle.solution[e.a] === puzzle.solution[e.b]);
                    });
                    assert.ok(puzzle.givens.includes(EMPTY));
                }
            });
        }

        it('easier puzzles give more clues on average', () => {
            const average = id => {
                let total = 0;
                for (let seed = 1; seed <= 10; seed++) {
                    total += logic.generatePuzzle(id, seededRandom(seed)).givens.filter(v => v !== EMPTY).length;
                }
                return total / 10;
            };
            assert.ok(average('easy') > average('normal'));
        });

        it('makkelijk and normaal need no guessing or look-ahead', () => {
            for (const id of ['easy', 'normal']) {
                const puzzle = logic.generatePuzzle(id, seededRandom(3));
                assert.ok(logic.solveLogically(puzzle.givens, puzzle.edges, false));
            }
        });
    });

    describe('countSolutions', () => {
        it('finds more than one solution for an empty board', () => {
            assert.strictEqual(logic.countSolutions(new Array(SIZE * SIZE).fill(EMPTY), []), 2);
        });
    });

    describe('validate', () => {
        it('reports a correct full board as solved', () => {
            const result = logic.validate(SOLVED, [{ a: 0, b: 1, same: false }, { a: 0, b: 6, same: false }]);
            assert.deepStrictEqual(result, { badCells: [], badRows: [], badCols: [], badEdges: [], solved: true });
        });

        it('does not report an incomplete board as solved', () => {
            const board = [...SOLVED];
            board[35] = EMPTY;
            const result = logic.validate(board, []);
            assert.strictEqual(result.solved, false);
            assert.deepStrictEqual(result.badCells, []);
        });

        it('detects three of the same horizontally', () => {
            const board = new Array(SIZE * SIZE).fill(EMPTY);
            board[1] = board[2] = board[3] = EGG;
            const result = logic.validate(board, []);
            assert.deepStrictEqual(result.badCells, [1, 2, 3]);
            assert.strictEqual(result.solved, false);
        });

        it('detects three of the same vertically', () => {
            const board = new Array(SIZE * SIZE).fill(EMPTY);
            board[2] = board[8] = board[14] = BONE;
            assert.deepStrictEqual(logic.validate(board, []).badCells, [2, 8, 14]);
        });

        it('detects too many of one symbol in a row', () => {
            const board = new Array(SIZE * SIZE).fill(EMPTY);
            [6, 7, 9, 10].forEach(i => { board[i] = EGG; });
            const result = logic.validate(board, []);
            assert.deepStrictEqual(result.badRows, [1]);
            assert.deepStrictEqual(result.badCols, []);
            assert.deepStrictEqual(result.badCells, []);
        });

        it('detects too many of one symbol in a column', () => {
            const board = new Array(SIZE * SIZE).fill(EMPTY);
            [5, 11, 23, 29].forEach(i => { board[i] = BONE; });
            const result = logic.validate(board, []);
            assert.deepStrictEqual(result.badCols, [5]);
            assert.deepStrictEqual(result.badRows, []);
        });

        it('detects broken = and × markers, but ignores half-filled pairs', () => {
            const board = new Array(SIZE * SIZE).fill(EMPTY);
            board[0] = EGG;
            board[1] = BONE;
            board[6] = EGG;
            const edges = [
                { a: 0, b: 1, same: true },
                { a: 0, b: 6, same: false },
                { a: 1, b: 2, same: true },
                { a: 1, b: 7, same: false }
            ];
            assert.deepStrictEqual(logic.validate(board, edges).badEdges, [0, 1]);
        });

        it('a full board that breaks a marker is not solved', () => {
            const result = logic.validate(SOLVED, [{ a: 0, b: 1, same: true }]);
            assert.deepStrictEqual(result.badEdges, [0]);
            assert.strictEqual(result.solved, false);
        });
    });

    describe('findHint', () => {
        const emptyBoard = () => new Array(SIZE * SIZE).fill(EMPTY);
        const opposite = v => v === EGG ? BONE : EGG;
        const blankPuzzle = (solution, edges = []) => ({ solution, givens: emptyBoard(), edges });

        function solutionWhere(predicate) {
            for (let seed = 1; seed < 500; seed++) {
                const solution = logic.generateSolution(seededRandom(seed));
                const row = [0, 1, 2, 3, 4, 5].find(r => predicate(solution, r * SIZE));
                if (row !== undefined) return { solution, start: row * SIZE };
            }
            throw new Error('no matching solution');
        }

        it('marker: = or × next to a filled cell', () => {
            const solution = logic.generateSolution(seededRandom(11));
            const puzzle = blankPuzzle(solution, [{ a: 0, b: 1, same: solution[0] === solution[1] }]);
            const board = emptyBoard();
            board[0] = solution[0];
            const hint = logic.findHint(puzzle, board);
            assert.deepStrictEqual([hint.rule, hint.row, hint.col, hint.value], ['marker', 0, 1, solution[1]]);
            assert.deepStrictEqual(hint.cells, [0]);
            assert.match(hint.text, /Links staat een/);
        });

        it('pair: two the same side by side', () => {
            const { solution, start } = solutionWhere((s, i) => s[i] === s[i + 1]);
            const board = emptyBoard();
            board[start] = board[start + 1] = solution[start];
            const hint = logic.findHint(blankPuzzle(solution), board);
            assert.deepStrictEqual([hint.rule, hint.row, hint.col, hint.value], ['pair', start / SIZE, 2, opposite(solution[start])]);
            assert.strictEqual(hint.value, solution[start + 2]);
            assert.match(hint.text, /naast elkaar/);
        });

        it('gap: an empty cell between two the same', () => {
            const { solution, start } = solutionWhere((s, i) => s[i] === s[i + 2]);
            const board = emptyBoard();
            board[start] = board[start + 2] = solution[start];
            const hint = logic.findHint(blankPuzzle(solution), board);
            assert.deepStrictEqual([hint.rule, hint.row, hint.col, hint.value], ['gap', start / SIZE, 1, solution[start + 1]]);
        });

        it('count: a row that already has 3 of one symbol', () => {
            const board = emptyBoard();
            for (let i = 0; i < 5; i++) board[i] = SOLVED[i];
            const hint = logic.findHint(blankPuzzle(SOLVED), board);
            assert.deepStrictEqual([hint.rule, hint.row, hint.col, hint.value], ['count', 0, 5, BONE]);
            assert.deepStrictEqual(hint.cells, [0, 2, 4]);
            assert.match(hint.text, /In rij 1 staan al 3 🥚/);
        });

        const at = (r, c) => r * SIZE + c;

        it('prefers the easy = pair hint over look-ahead on a real player board', () => {
            const _ = EMPTY;
            const E = EGG;
            const B = BONE;
            const board = [
                _, _, _, _, E, _,
                _, _, E, B, B, E,
                _, _, _, _, B, _,
                _, _, _, _, E, B,
                _, _, _, _, _, _,
                _, E, _, _, _, _
            ];
            const edges = [
                { a: at(0, 1), b: at(0, 2), same: true },
                { a: at(1, 3), b: at(1, 4), same: true },
                { a: at(3, 2), b: at(3, 3), same: true },
                { a: at(1, 0), b: at(2, 0), same: false },
                { a: at(2, 0), b: at(3, 0), same: false }
            ];
            const solution = [
                1, 2, 2, 1, 1, 2,
                1, 2, 1, 2, 2, 1,
                2, 1, 2, 1, 2, 1,
                1, 1, 2, 2, 1, 2,
                2, 2, 1, 1, 2, 1,
                2, 1, 1, 2, 1, 2
            ];
            assert.strictEqual(logic.validate(solution, edges).solved, true);
            assert.strictEqual(logic.countSolutions(board, edges), 1);
            const hint = logic.findHint({ solution, givens: board, edges }, board);
            assert.strictEqual(hint.rule, 'eq-neighbour');
            assert.ok(hint.index === at(3, 2) || hint.index === at(3, 3));
            assert.strictEqual(hint.value, BONE);
            assert.match(hint.text, /moeten hetzelfde zijn \(=\).*3 🥚 op een rij/);
            assert.ok(hint.cells.includes(at(3, 4)));
        });

        it('eq-neighbour: an = pair next to a symbol, vertically', () => {
            for (let seed = 1; seed < 200; seed++) {
                const sol = logic.generateSolution(seededRandom(seed));
                const c = [0, 1, 2, 3, 4, 5].find(col => sol[at(1, col)] === sol[at(2, col)]);
                if (c === undefined) continue;
                const board = emptyBoard();
                board[at(0, c)] = sol[at(0, c)];
                const hint = logic.findHint(blankPuzzle(sol, [{ a: at(1, c), b: at(2, c), same: true }]), board);
                assert.deepStrictEqual([hint.rule, hint.index, hint.value], ['eq-neighbour', at(1, c), sol[at(1, c)]]);
                return;
            }
            assert.fail('no matching solution');
        });

        it('eq-count: an = pair in a line that already has 2 of one symbol', () => {
            const { solution, start } = solutionWhere((s, i) => s[i] === s[i + 1] && s[i + 2] !== s[i] &&
                s[i + 3] !== s[i] && s[i + 4] === s[i] && s[i + 5] !== s[i]);
            const board = emptyBoard();
            [3, 4, 5].forEach(k => { board[start + k] = solution[start + k]; });
            const hint = logic.findHint(blankPuzzle(solution, [{ a: start, b: start + 1, same: true }]), board);
            assert.deepStrictEqual([hint.rule, hint.index, hint.value], ['eq-count', start, solution[start]]);
            assert.match(hint.text, /staan al 2 .* zijn het er 4/);
        });

        it('x-count: a × pair holds one of each, so 2 more fill the line', () => {
            const { solution, start } = solutionWhere((s, i) =>
                s[i] === s[i + 3] && s[i + 1] !== s[i] && s[i + 2] !== s[i] && s[i + 4] !== s[i + 5]);
            const board = emptyBoard();
            board[start] = solution[start];
            board[start + 3] = solution[start + 3];
            const hint = logic.findHint(blankPuzzle(solution, [{ a: start + 4, b: start + 5, same: false }]), board);
            assert.deepStrictEqual([hint.rule, hint.index, hint.value], ['x-count', start + 1, solution[start + 1]]);
            assert.ok(hint.cells.includes(start + 4) && hint.cells.includes(start + 5));
        });

        function rowBoard(tokens) {
            const board = emptyBoard();
            tokens.split(' ').forEach((t, k) => { board[k] = t === 'E' ? EGG : t === 'B' ? BONE : EMPTY; });
            return board;
        }

        it('rand: an egg at both ends of a line', () => {
            const hint = logic.simpleHints(rowBoard('E _ _ _ _ E'), [])[0];
            assert.deepStrictEqual([hint.rule, hint.row, hint.col, hint.value], ['rand', 0, 1, BONE]);
            assert.match(hint.text, /Aan beide uiteinden van rij 1.*3 🦴 op een rij/);
            assert.ok(hint.cells.includes(0) && hint.cells.includes(5));
            assert.ok(hint.cells.every(c => c < SIZE), 'only cells of that line');
        });

        it('bijna-vol: the last egg cannot go everywhere', () => {
            const hint = logic.simpleHints(rowBoard('E _ _ _ E _'), [])[0];
            assert.deepStrictEqual([hint.rule, hint.row, hint.col, hint.value], ['bijna-vol', 0, 5, BONE]);
            assert.match(hint.text, /In rij 1 staan al 2 🥚, dus er moet er nog precies één bij\. Komt die hier/);
            assert.ok(hint.cells.every(c => c < SIZE));
        });

        it('paar-in-rij: an = inside a line uses up two of a kind', () => {
            const hint = logic.simpleHints(rowBoard('E _ _ _ _ _'), [{ a: 2, b: 3, same: true }])[0];
            assert.deepStrictEqual([hint.rule, hint.row, hint.col, hint.value], ['paar-in-rij', 0, 5, BONE]);
            assert.match(hint.text, /In rij 1 zit een =/);
        });

        it('rij-afmaken: generic text when no named pattern fits', () => {
            const hints = logic.simpleHints(rowBoard('E E _ E _ _'), []);
            const hint = hints.find(h => h.rule === 'rij-afmaken' && h.index === 2);
            assert.strictEqual(hint.value, BONE);
            assert.match(hint.text, /In rij 1 kan dit vakje alleen een 🦴 zijn/);
        });

        it('verborgen: chains a hidden × and an = into a forced cell (board from another solver)', () => {
            const _ = EMPTY;
            const E = EGG;
            const B = BONE;
            const board = [
                _, E, B, _, _, B,
                _, B, _, _, _, E,
                _, _, _, _, _, E,
                E, _, _, E, B, B,
                _, _, _, _, _, _,
                _, _, _, _, _, _
            ];
            const x = (a, b) => ({ a, b, same: false });
            const eq = (a, b) => ({ a, b, same: true });
            const edges = [
                x(at(0, 1), at(0, 2)), x(at(0, 4), at(1, 4)), x(at(1, 3), at(2, 3)), x(at(2, 2), at(2, 3)),
                x(at(2, 5), at(3, 5)), eq(at(3, 1), at(4, 1)), eq(at(4, 4), at(4, 5)), x(at(5, 2), at(5, 3))
            ];
            const solution = [...'112212221121221211112122112122221211'].map(Number);
            assert.strictEqual(logic.validate(solution, edges).solved, true);
            assert.strictEqual(logic.countSolutions(board, edges), 1);
            const hint = logic.findHint({ solution, givens: board, edges }, board);
            assert.deepStrictEqual([hint.rule, hint.row, hint.col, hint.value], ['verborgen', 1, 2, EGG]);
            assert.match(hint.text, /in rij 4 zijn alleen die twee nog leeg/);
            assert.match(hint.text, /Dus zijn rij 4, kolom 3 en rij 5, kolom 3 hetzelfde/);
            [at(3, 1), at(3, 2), at(4, 1), at(4, 2)].forEach(c => assert.ok(hint.cells.includes(c)));
        });

        it('mistake: a cell that breaks a rule is pointed out with the rule', () => {
            const board = emptyBoard();
            board[0] = board[1] = board[2] = EGG;
            const hint = logic.findHint(blankPuzzle(SOLVED), board);
            assert.deepStrictEqual([hint.rule, hint.index, hint.value], ['mistake', 1, EMPTY]);
            assert.match(hint.text, /Dit vakje klopt niet: Hier staan 3 🥚 op een rij/);
        });

        it('mistake: a wrong cell without a broken rule yet', () => {
            const puzzle = logic.generatePuzzle('normal', seededRandom(5));
            const board = [...puzzle.givens];
            const i = board.indexOf(EMPTY);
            board[i] = opposite(puzzle.solution[i]);
            const hint = logic.findHint(puzzle, board);
            assert.strictEqual(hint.rule, 'mistake');
            assert.strictEqual(hint.index, i);
        });

        it('never points at a given cell as a mistake', () => {
            const givens = emptyBoard();
            givens[0] = SOLVED[0];
            givens[1] = SOLVED[1];
            const board = [...givens];
            board[2] = board[3] = BONE;
            const hint = logic.findHint({ solution: SOLVED, givens, edges: [] }, board);
            assert.strictEqual(hint.rule, 'mistake');
            assert.strictEqual(hint.index, 2);
        });

        for (const difficulty of logic.DIFFICULTIES) {
            it(`${difficulty.label}: following hints solves the puzzle, each hint matches the solution`, () => {
                const rulesSeen = new Set();
                for (let seed = 1; seed <= 10; seed++) {
                    const puzzle = logic.generatePuzzle(difficulty.id, seededRandom(seed));
                    const board = [...puzzle.givens];
                    while (board.includes(EMPTY)) {
                        const hint = logic.findHint(puzzle, board);
                        assert.ok(hint, 'a hint is always available');
                        assert.notStrictEqual(hint.rule, 'mistake');
                        assert.strictEqual(board[hint.index], EMPTY);
                        assert.strictEqual(hint.value, puzzle.solution[hint.index]);
                        assert.ok(hint.text.length > 0);
                        assert.ok(logic.HINT_GUIDE[hint.rule], `no guide entry for ${hint.rule}`);
                        if (hint.rule.startsWith('lookahead')) {
                            assert.deepStrictEqual(logic.simpleHints(board, puzzle.edges), [], 'no look-ahead while a simple rule applies');
                            assert.match(hint.text, /^Stel dat hier een .+ (rij|kolom) \d/);
                            assert.ok(hint.cells.length > 0 && hint.cells.length <= 12);
                        }
                        rulesSeen.add(hint.rule);
                        board[hint.index] = hint.value;
                    }
                    assert.strictEqual(logic.validate(board, puzzle.edges).solved, true);
                    assert.strictEqual(logic.findHint(puzzle, board), null);
                }
                const lookaheads = [...rulesSeen].filter(r => r.startsWith('lookahead') || r === 'verborgen');
                if (difficulty.lookahead) assert.ok(lookaheads.length > 0, 'Moeilijk needs look-ahead hints');
                else assert.deepStrictEqual(lookaheads, []);
            });
        }
    });

    describe('nextValue', () => {
        it('cycles empty → egg → bone → empty', () => {
            assert.strictEqual(logic.nextValue(EMPTY), EGG);
            assert.strictEqual(logic.nextValue(EGG), BONE);
            assert.strictEqual(logic.nextValue(BONE), EMPTY);
        });
    });

    describe('explanation page', () => {
        const html = fs.readFileSync(path.join(ROOT, 'eitjes-uitleg.html'), 'utf8');
        const attr = (tag, name) => (tag.match(new RegExp(`data-${name}="([^"]*)"`)) || [])[1];

        it('has a section for every hint rule', () => {
            for (const [rule, guide] of Object.entries(logic.HINT_GUIDE)) {
                assert.ok(html.includes(`id="${guide.anchor}"`), `missing #${guide.anchor} for ${rule}`);
                assert.ok(guide.label.length > 0);
            }
        });

        it('every example is solved by the trick it explains', () => {
            const examples = [...html.matchAll(/<div class="pz-mini"[^>]*data-rule="[^"]*"[^>]*>/gs)].map(m => m[0]);
            assert.ok(examples.length >= 15);
            for (const tag of examples) {
                const rule = attr(tag, 'rule');
                const board = new Array(SIZE * SIZE).fill(EMPTY);
                attr(tag, 'rows').split('/').forEach((row, r) => row.trim().split(' ').forEach((t, c) => {
                    board[r * SIZE + c] = t === 'E' ? EGG : t === 'B' ? BONE : EMPTY;
                }));
                const edges = (attr(tag, 'markers') || '').split(' ').filter(Boolean).map(m => {
                    const [, dir, r, c, sign] = m.match(/^([hv])(\d),(\d)(.)$/);
                    const a = Number(r) * SIZE + Number(c);
                    return { a, b: a + (dir === 'h' ? 1 : SIZE), same: sign === '=' };
                });
                const [tr, tc] = attr(tag, 'target').split(',').map(Number);
                const index = tr * SIZE + tc;
                const value = attr(tag, 'answer') === 'E' ? EGG : BONE;
                if (rule === 'verborgen' || rule === 'lookahead') {
                    const solution = logic.solveLogically(board, edges, true);
                    const hint = logic.findHint({ solution, givens: board, edges }, board);
                    assert.deepStrictEqual([logic.HINT_GUIDE[hint.rule].anchor, hint.index, hint.value],
                        [logic.HINT_GUIDE[rule].anchor, index, value], tag);
                } else {
                    const hints = logic.simpleHints(board, edges);
                    assert.ok(hints.some(h => h.rule === rule && h.index === index && h.value === value), tag);
                }
            }
        });
    });
});
