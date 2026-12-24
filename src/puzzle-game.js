(function () {
    const app = window.MousePracticeApp = window.MousePracticeApp || {};

    const SYMBOLS = ['', '🥚', '🦴'];
    const SYMBOL_NAMES = ['leeg', 'eitje', 'botje'];

    function formatTime(seconds) {
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}:${String(s).padStart(2, '0')}`;
    }

    function createPuzzleGame(elements, progress, saveProgress) {
        const logic = app.puzzleLogic;
        const size = logic.SIZE;
        let puzzle = null;
        let board = [];
        let history = [];
        let focusIndex = 0;
        let startTime = null;
        let timerId = null;
        let solved = false;
        let hintsUsed = 0;

        function difficulty() {
            return logic.DIFFICULTIES.find(d => d.id === progress.difficulty) || logic.DIFFICULTIES[0];
        }

        function elapsedSeconds() {
            return startTime === null ? 0 : Math.floor((Date.now() - startTime) / 1000);
        }

        function renderTime() {
            elements.time.textContent = formatTime(elapsedSeconds());
        }

        function stopTimer() {
            clearInterval(timerId);
            timerId = null;
        }

        function startTimer() {
            if (startTime !== null) return;
            startTime = Date.now();
            timerId = setInterval(renderTime, 1000);
        }

        function markerHtml(edge, index) {
            const r = Math.floor(edge.a / size);
            const c = edge.a % size;
            const horizontal = edge.b === edge.a + 1;
            const left = (horizontal ? c + 1 : c + 0.5) / size * 100;
            const top = (horizontal ? r + 0.5 : r + 1) / size * 100;
            const label = edge.same ? 'hetzelfde' : 'verschillend';
            return `<span class="pz-marker" data-edge="${index}" style="left:${left}%;top:${top}%" title="${label}" aria-label="${label}">${edge.same ? '=' : '×'}</span>`;
        }

        function renderBoard() {
            const cells = board.map((_, i) => {
                const given = puzzle.givens[i] !== logic.EMPTY;
                const wave = Math.floor(i / size) + i % size;
                return `<button type="button" class="pz-cell${given ? ' pz-given' : ''}" data-index="${i}" style="--pz-delay:${wave * 50}"${given ? ' aria-disabled="true"' : ''}></button>`;
            }).join('');
            elements.board.innerHTML = cells + puzzle.edges.map(markerHtml).join('');
        }

        function violationMessage(result) {
            if (result.badCells.length) return 'Oeps, 3 dezelfde op een rij! Er mogen er maximaal 2 naast of onder elkaar.';
            if (result.badRows.length || result.badCols.length) return 'Te veel van hetzelfde in een rij of kolom: het moeten er precies 3 en 3 zijn.';
            if (result.badEdges.length) return 'Kijk goed naar de tekentjes: = is hetzelfde, × is verschillend.';
            return '';
        }

        function updateBoard() {
            const result = logic.validate(board, puzzle.edges);
            const badCells = new Set(result.badCells);
            elements.board.querySelectorAll('.pz-cell').forEach(cell => {
                const i = Number(cell.dataset.index);
                const r = Math.floor(i / size);
                const c = i % size;
                cell.textContent = SYMBOLS[board[i]];
                cell.setAttribute('aria-label', `Rij ${r + 1}, kolom ${c + 1}: ${SYMBOL_NAMES[board[i]]}`);
                cell.tabIndex = i === focusIndex ? 0 : -1;
                cell.classList.toggle('pz-cell-bad', badCells.has(i));
                cell.classList.toggle('pz-line-bad', result.badRows.includes(r) || result.badCols.includes(c));
            });
            elements.board.querySelectorAll('.pz-marker').forEach(marker => {
                marker.classList.toggle('pz-marker-bad', result.badEdges.includes(Number(marker.dataset.edge)));
            });
            elements.undo.disabled = solved || history.length === 0;
            elements.hint.disabled = solved;
            elements.clear.disabled = solved || history.length === 0;
            return result;
        }

        function showMessage(text, kind, guideAnchor) {
            elements.message.textContent = text;
            elements.message.className = text ? `message ${kind}` : 'message';
            if (!guideAnchor) return;
            const link = document.createElement('a');
            link.href = `eitjes-uitleg.html#${guideAnchor}`;
            link.target = '_blank';
            link.rel = 'noopener';
            link.className = 'pz-guide-link';
            link.textContent = 'Meer uitleg';
            elements.message.append(' ', link);
        }

        function finish() {
            solved = true;
            stopTimer();
            const seconds = Math.max(1, elapsedSeconds());
            elements.time.textContent = formatTime(seconds);
            const id = difficulty().id;
            const previousBest = progress.bestTimes[id];
            const isRecord = hintsUsed === 0 && (!previousBest || seconds < previousBest);
            if (isRecord) progress.bestTimes[id] = seconds;
            progress.solved[id] = (progress.solved[id] || 0) + 1;
            saveProgress();
            elements.board.classList.add('pz-solved');
            const hintText = hintsUsed ? ` met ${hintsUsed} ${hintsUsed === 1 ? 'hint' : 'hints'}` : '';
            showMessage(`🎉 Opgelost in ${formatTime(seconds)}${hintText}!${isRecord ? ' Nieuw record! 🏆' : ''}`, 'success');
            app.sound.play(isRecord ? 'record' : 'complete');
            renderRecords();
        }

        function clearHintHighlight() {
            elements.board.querySelectorAll('.pz-hint-target, .pz-hint-related').forEach(cell => {
                cell.classList.remove('pz-hint-target', 'pz-hint-related');
            });
        }

        function showHint() {
            if (solved) return;
            const hint = logic.findHint(puzzle, board);
            if (!hint) return;
            hintsUsed++;
            clearHintHighlight();
            const cellAt = i => elements.board.querySelector(`.pz-cell[data-index="${i}"]`);
            hint.cells.forEach(i => cellAt(i).classList.add('pz-hint-related'));
            cellAt(hint.index).classList.add('pz-hint-target');
            const guide = logic.HINT_GUIDE[hint.rule];
            showMessage(`💡 ${guide.label}: ${hint.text}`, hint.rule === 'mistake' ? 'pz-warning' : 'pz-hint-message', guide.anchor);
            app.sound.play('streak');
        }

        function afterChange() {
            clearHintHighlight();
            const result = updateBoard();
            if (result.solved) {
                finish();
                return;
            }
            showMessage(violationMessage(result), 'pz-warning');
        }

        function setCell(i, value) {
            if (solved || puzzle.givens[i] !== logic.EMPTY) return;
            startTimer();
            history.push({ index: i, value: board[i] });
            board[i] = value;
            app.sound.play('tap');
            afterChange();
        }

        function undo() {
            const last = history.pop();
            if (!last || solved) return;
            board[last.index] = last.value;
            focusIndex = last.index;
            afterChange();
        }

        function clearBoard() {
            if (solved) return;
            board = [...puzzle.givens];
            history = [];
            afterChange();
        }

        function focusCell(i) {
            focusIndex = i;
            elements.board.querySelectorAll('.pz-cell').forEach(cell => {
                cell.tabIndex = Number(cell.dataset.index) === i ? 0 : -1;
            });
            elements.board.querySelector(`.pz-cell[data-index="${i}"]`).focus();
        }

        function handleBoardKeydown(event) {
            const moves = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] };
            const move = moves[event.key];
            const cell = event.target.closest('.pz-cell');
            if (!move || !cell) return;
            event.preventDefault();
            focusIndex = Number(cell.dataset.index);
            const r = Math.min(size - 1, Math.max(0, Math.floor(focusIndex / size) + move[0]));
            const c = Math.min(size - 1, Math.max(0, focusIndex % size + move[1]));
            focusCell(r * size + c);
        }

        function newPuzzle() {
            stopTimer();
            puzzle = logic.generatePuzzle(difficulty().id);
            board = [...puzzle.givens];
            history = [];
            startTime = null;
            solved = false;
            hintsUsed = 0;
            focusIndex = board.indexOf(logic.EMPTY);
            elements.board.classList.remove('pz-solved');
            renderBoard();
            updateBoard();
            renderTime();
            renderDifficulty();
            showMessage('', '');
        }

        function renderDifficulty() {
            elements.difficulty.innerHTML = logic.DIFFICULTIES.map(d =>
                `<button type="button" class="pz-difficulty-button${d.id === difficulty().id ? ' active' : ''}" data-difficulty="${d.id}">${d.label}</button>`
            ).join('');
            elements.levelName.textContent = `Eitjes & Botjes · ${difficulty().label}`;
            const best = progress.bestTimes[difficulty().id];
            elements.best.textContent = best ? formatTime(best) : '—';
        }

        function renderRecords() {
            renderDifficulty();
            const rows = logic.DIFFICULTIES.map(d => {
                const best = progress.bestTimes[d.id];
                return `<tr><td>${d.label}</td><td>${best ? formatTime(best) : '—'}</td><td>${progress.solved[d.id] || 0}</td></tr>`;
            }).join('');
            elements.records.innerHTML = `<table class="pz-records">
                <thead><tr><th>Moeilijkheid</th><th>Beste tijd</th><th>Opgelost</th></tr></thead>
                <tbody>${rows}</tbody>
            </table>`;
        }

        function init() {
            elements.board.addEventListener('click', event => {
                const cell = event.target.closest('.pz-cell');
                if (!cell) return;
                focusIndex = Number(cell.dataset.index);
                setCell(focusIndex, logic.nextValue(board[focusIndex]));
            });
            elements.board.addEventListener('contextmenu', event => {
                event.preventDefault();
                const cell = event.target.closest('.pz-cell');
                if (!cell) return;
                focusIndex = Number(cell.dataset.index);
                setCell(focusIndex, board[focusIndex] === logic.BONE ? logic.EMPTY : logic.BONE);
            });
            elements.board.addEventListener('focusin', event => {
                const cell = event.target.closest('.pz-cell');
                if (cell) focusIndex = Number(cell.dataset.index);
            });
            elements.board.addEventListener('keydown', handleBoardKeydown);
            elements.difficulty.addEventListener('click', event => {
                const button = event.target.closest('[data-difficulty]');
                if (!button) return;
                progress.difficulty = button.dataset.difficulty;
                saveProgress();
                newPuzzle();
            });
            elements.undo.addEventListener('click', undo);
            elements.clear.addEventListener('click', clearBoard);
            elements.newPuzzle.addEventListener('click', newPuzzle);
            elements.hint.addEventListener('click', showHint);
            newPuzzle();
            renderRecords();
        }

        return { init };
    }

    app.puzzleGame = { createPuzzleGame };
})();
