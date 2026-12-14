(function () {
    'use strict';

    const key = '6th_grade_quest_state';
    const el = (id) => document.getElementById(id);
    const feedback = el('bridge-feedback');
    let game;
    let hintCount = 0;
    let questionKey = '';

    function readState() {
        const raw = localStorage.getItem(key);
        const state = raw ? JSON.parse(raw) : {};
        if (!state || typeof state !== 'object' || Array.isArray(state) ||
            (state.coins !== undefined && (!Number.isFinite(state.coins) || state.coins < 0))) {
            throw new Error('The saved Planet Hub state is invalid.');
        }
        return state;
    }

    function reportError(error) {
        console.error('Star-Bridge could not save progress:', error);
        feedback.textContent = 'Could not save your progress or coins. Check browser storage and try again.';
    }

    function change(action, reward = 0) {
        const before = game.save();
        try {
            const state = readState();
            if (state.starBridgeProgress && JSON.stringify(state.starBridgeProgress) !== JSON.stringify(before)) {
                game = StarBridge.createGame(state.starBridgeProgress);
                render();
                feedback.textContent = 'Progress changed in another tab. The latest progress is shown.';
                return false;
            }
            if (!action()) return false;
            state.coins = (state.coins === undefined ? 15 : state.coins) + reward;
            state.starBridgeProgress = game.save();
            localStorage.setItem(key, JSON.stringify(state));
            render();
            return true;
        } catch (error) {
            game = StarBridge.createGame(before);
            reportError(error);
            return false;
        }
    }

    function move(target) {
        if (change(() => game.move(target))) {
            feedback.textContent = '';
            const state = game.snapshot();
            if (state.atExit && state.level === 2 && window.reportBossCompletion) window.reportBossCompletion('star-bridge');
        }
    }

    function coordinates(index) {
        const row = Math.floor(index / 4);
        const column = row % 2 === 0 ? index % 4 : 3 - index % 4;
        return { x: 62 + column * 124, y: 58 + row * 116 };
    }

    function render() {
        const state = game.snapshot();
        const stateKey = `${state.level}:${state.placed}:${state.question ? 'question' : 'other'}`;
        if (stateKey !== questionKey) {
            hintCount = 0;
            questionKey = stateKey;
            el('bridge-hints').textContent = '';
            el('bridge-answer').value = '';
        }
        try {
            const stored = readState();
            el('bridge-coins').textContent = stored.coins === undefined ? 15 : stored.coins;
        } catch (error) {
            reportError(error);
        }
        el('bridge-progress').textContent = `Level ${state.level + 1} of 3: ${state.placed} of ${state.count} pieces placed.`;
        el('bridge-position').textContent = state.atExit ? 'At the exit portal.' : `On island ${state.position + 1}.`;
        el('bridge-back').disabled = state.position === 0;
        el('bridge-forward').disabled = state.position >= state.placed;

        const path = el('space-path');
        path.replaceChildren();
        const map = document.createElement('div');
        map.className = 'space-map';
        const height = Math.ceil((state.count + 1) / 4) * 116;
        map.style.height = `${height}px`;
        const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        lines.setAttribute('viewBox', `0 0 496 ${height}`);
        lines.setAttribute('aria-hidden', 'true');
        map.appendChild(lines);
        for (let index = 0; index <= state.count; index += 1) {
            const point = coordinates(index);
            if (index > 0) {
                const previous = coordinates(index - 1);
                const bridge = document.createElementNS('http://www.w3.org/2000/svg', 'line');
                bridge.setAttribute('class', `energy-bridge${index <= state.placed ? ' on' : ''}`);
                bridge.setAttribute('x1', previous.x);
                bridge.setAttribute('y1', previous.y);
                bridge.setAttribute('x2', point.x);
                bridge.setAttribute('y2', point.y);
                lines.appendChild(bridge);
            }
            const island = document.createElement('button');
            island.type = 'button';
            island.className = `island${state.position === index ? ' current' : ''}`;
            island.style.left = `${point.x}px`;
            island.style.top = `${point.y}px`;
            const name = index === state.count ? 'Exit portal' : `Island ${index + 1}`;
            island.textContent = `${state.position === index ? '🧑‍🚀 ' : ''}${name}`;
            island.setAttribute('aria-label', `${name}${state.position === index ? ', current position' : ''}`);
            if (index === state.position) island.setAttribute('aria-current', 'location');
            island.disabled = Math.abs(index - state.position) !== 1 || index > state.placed;
            island.addEventListener('click', () => move(index));
            map.appendChild(island);
        }
        path.appendChild(map);
        const currentIsland = path.querySelector('.current');
        const pathRect = path.getBoundingClientRect();
        const islandRect = currentIsland.getBoundingClientRect();
        path.scrollLeft += islandRect.left + islandRect.width / 2 - pathRect.left - pathRect.width / 2;

        const board = el('relic-board');
        board.style.setProperty('--columns', state.count === 4 ? 2 : 3);
        board.replaceChildren();
        for (let index = 0; index < state.count; index += 1) {
            const piece = document.createElement('button');
            piece.type = 'button';
            const placed = index < state.placed;
            const ready = index === state.placed && state.earned;
            piece.className = `relic-piece${placed ? ' placed' : ready ? ' ready' : ''}`;
            piece.disabled = !ready;
            const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            icon.setAttribute('viewBox', '0 0 80 80');
            icon.setAttribute('aria-hidden', 'true');
            const shape = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            shape.setAttribute('d', 'M8 8 H32 C32 -2 48 -2 48 8 H72 V32 C82 32 82 48 72 48 V72 H48 C48 62 32 62 32 72 H8 V48 C18 48 18 32 8 32 Z');
            icon.appendChild(shape);
            piece.append(icon, document.createTextNode(placed ? `Star ${index + 1}` : ready ? `Place ${index + 1}` : `Piece ${index + 1}`));
            piece.setAttribute('aria-label', placed ? `Piece ${index + 1}, placed` : ready ? `Place earned piece ${index + 1}` : `Piece ${index + 1}, locked`);
            piece.addEventListener('click', () => {
                if (change(() => game.place(index))) feedback.textContent = 'Piece placed! The next energy bridge is powered.';
            });
            board.appendChild(piece);
        }

        el('bridge-question').textContent = state.question ? state.question[0] :
            state.earned ? 'Place your glowing piece to power the bridge.' :
            state.atExit ? 'You reached the exit portal!' : 'Move forward to the next unanswered island.';
        el('bridge-form').hidden = !state.question;
        el('bridge-speak').disabled = !state.question;
        el('bridge-hint').disabled = !state.question || hintCount >= 2;
        el('bridge-next').hidden = !state.atExit || state.level === 2;
        el('bridge-finish').hidden = !state.atExit || state.level !== 2;
        el('bridge-restart').hidden = !state.atExit || state.level !== 2;
    }

    el('bridge-form').addEventListener('submit', (event) => {
        event.preventDefault();
        if (!game.matches(el('bridge-answer').value)) {
            feedback.textContent = 'Not quite. Try a hint and check your answer.';
            return;
        }
        if (change(() => game.earn(), 10)) {
            feedback.textContent = 'Correct! You earned 10 Hub coins and a relic piece. Place it on the board.';
            if (window.submitLeaderboardScore) window.submitLeaderboardScore(1, 'star-bridge');
        }
    });
    el('bridge-hint').addEventListener('click', () => {
        const question = game.snapshot().question;
        if (!question || hintCount >= 2) return;
        hintCount += 1;
        el('bridge-hints').textContent = question.slice(2, 2 + hintCount).map((hint, index) => `Step ${index + 1}: ${hint}`).join(' ');
        el('bridge-hint').disabled = hintCount >= 2;
    });
    el('bridge-speak').addEventListener('click', () => {
        const question = game.snapshot().question;
        if (!question) return;
        if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
            feedback.textContent = 'Read aloud is not available in this browser.';
            return;
        }
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(question[0]));
    });
    el('bridge-back').addEventListener('click', () => move(game.snapshot().position - 1));
    el('bridge-forward').addEventListener('click', () => move(game.snapshot().position + 1));
    el('bridge-next').addEventListener('click', () => {
        if (change(() => game.nextLevel())) feedback.textContent = 'New level started. Solve the first checkpoint.';
    });
    el('bridge-restart').addEventListener('click', () => {
        if (change(() => game.restart())) feedback.textContent = 'New run started. Solve the first checkpoint.';
    });
    document.addEventListener('keydown', (event) => {
        if (!game || event.altKey || event.ctrlKey || event.metaKey || event.target.isContentEditable ||
            /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
        const direction = {
            ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1],
            ArrowLeft: [-1, 0], a: [-1, 0], ArrowDown: [0, 1], s: [0, 1]
        }[event.key.length === 1 ? event.key.toLowerCase() : event.key];
        if (!direction) return;
        event.preventDefault();
        const position = game.snapshot().position;
        const current = coordinates(position);
        const target = [position - 1, position + 1].find((index) => {
            if (index < 0 || index > game.snapshot().count) return false;
            const point = coordinates(index);
            return Math.sign(point.x - current.x) === direction[0] && Math.sign(point.y - current.y) === direction[1];
        });
        if (target !== undefined) move(target);
    });

    try {
        const stored = readState();
        game = StarBridge.createGame(stored.starBridgeProgress);
        render();
    } catch (error) {
        reportError(error);
        el('bridge-form').hidden = true;
        el('bridge-speak').disabled = true;
        el('bridge-hint').disabled = true;
        el('bridge-back').disabled = true;
        el('bridge-forward').disabled = true;
    }
}());
