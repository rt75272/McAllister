const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../static/js/pet/pet_rewards.js'), 'utf8');
const tracker = fs.readFileSync(path.join(__dirname, '../static/js/leaderboard_tracking.js'), 'utf8');

function node(text = '') {
    return {
        textContent: text, dataset: {}, disabled: false, listeners: {},
        addEventListener(type, callback) { this.listeners[type] = callback; },
        click() { if (!this.disabled) return this.listeners.click?.(); },
    };
}

test('trick routine rewards only after the requested tricks are completed', async () => {
    const nodes = {
        'prize-ticket-balance': node(), 'prize-shop-status': node(),
        'trick-status': node(), 'trick-start': node(),
    };
    const tricks = ['dance', 'sleep', 'idle'].map(name => {
        const item = node();
        item.dataset.trick = name;
        item.disabled = true;
        return item;
    });

    const played = [];
    const rewards = [];
    const inventory = { coins: 25, prize_tickets: 1, owned: { gear: [] } };
    const context = {
        document: {
            getElementById: id => nodes[id],
            querySelectorAll: selector => selector === '[data-trick]' ? tricks : [],
            querySelector: selector => ({ click: () => played.push(selector) }),
        },
        window: {
            accountCoinContext: { csrfToken: 'token' },
            addEventListener() {},
            submitLeaderboardScore: (...args) => rewards.push(args),
        },
        fetch: async () => ({
            ok: true, headers: { get: () => 'application/json' },
            json: async () => inventory,
        }),
        Math: { random: () => 0, floor: Math.floor }, URLSearchParams, console,
    };
    vm.runInNewContext(source, context);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(nodes['prize-ticket-balance'].textContent, '1');
    nodes['trick-start'].click();
    tricks[1].click();
    assert.match(nodes['trick-status'].textContent, /Try again/);
    assert.equal(rewards.length, 0);
    tricks[0].click();
    tricks[0].click();
    assert.equal(rewards.length, 0);
    tricks[0].click();
    assert.deepEqual(rewards, [[1, 'pet-trick-training']]);
    assert.ok(tricks.every(item => item.disabled));
    assert.equal(played.length, 4);
});

test('hosted games require an explicit claim and submit the correct game', async () => {
    const children = [];
    const requests = [];
    const context = {
        document: {
            body: { appendChild: item => children.push(item) },
            createElement: () => ({ ...node(), style: {}, setAttribute() {}, remove() {} }),
            querySelectorAll: () => [],
            addEventListener() {},
        },
        window: {
            learningAccountContext: { gameKey: 'dino-arcade', csrfToken: 'token', rewardGames: ['dino-arcade'] },
            setTimeout() {}, addEventListener() {}, dispatchEvent() {},
        },
        fetch: async (url, options) => {
            requests.push({ url, options });
            return {
                ok: true, headers: { get: () => 'application/json' },
                json: async () => ({ coins_awarded: 5, tickets_awarded: 1 }),
            };
        },
        MutationObserver: class { observe() {} },
        CustomEvent: class {}, URLSearchParams, console,
    };
    vm.runInNewContext(tracker, context);
    assert.equal(requests.length, 0);
    assert.match(children[0].textContent, /I played/);
    await children[0].click();
    assert.equal(requests.length, 1);
    assert.equal(requests[0].options.body.get('game_key'), 'dino-arcade');
    assert.equal(requests[0].options.body.get('csrf_token'), 'token');
    assert.equal(children[0].disabled, true);
    assert.match(children[1].textContent, /5 coins and 1 prize ticket/);
});

test('completed stations report the objective and show save failures', async () => {
    const children = [];
    const requests = [];
    let succeeds = true;
    const context = {
        document: {
            body: { appendChild: item => children.push(item) },
            createElement: () => ({ ...node(), style: {}, setAttribute() {}, remove() {} }),
            querySelectorAll: () => [],
            addEventListener() {},
        },
        window: {
            learningAccountContext: { gameKey: 'planet-hub', csrfToken: 'token', rewardGames: ['planet-hub'] },
            setTimeout() {}, addEventListener() {}, dispatchEvent() {},
        },
        fetch: async (url, options) => {
            requests.push({ url, options });
            return { ok: succeeds };
        },
        MutationObserver: class { observe() {} },
        CustomEvent: class {}, URLSearchParams, console: { error() {} },
    };
    vm.runInNewContext(tracker, context);
    assert.equal(await context.window.reportBossCompletion('station-1-2'), true);
    assert.equal(requests[0].url, '/api/final-boss/completion');
    assert.equal(requests[0].options.body.get('game_key'), 'station-1-2');
    assert.equal(requests[0].options.body.get('action'), 'complete');
    assert.equal(requests[0].options.body.get('csrf_token'), 'token');
    succeeds = false;
    assert.equal(await context.window.reportBossCompletion('station-1-2'), false);
    assert.match(children[0].textContent, /Could not save your Final Boss progress/);
});

test('Math Race reports ten distinct correct answers, not repeated submissions', () => {
    const source = fs.readFileSync(path.join(__dirname, '../static/js/math_race.js'), 'utf8');
    const start = source.indexOf('function showNewQuestion()');
    const end = source.indexOf('// Update display elements', start);
    const reports = [];
    const context = {
        gameState: { isPlaying: true, difficulty: 'easy', correctAnswers: 0, totalQuestions: 0, streak: 0, maxStreak: 0, score: 0 },
        elements: { question: {}, answerInput: { value: '', focus() {} }, feedback: {} },
        generateProblem: () => ({ question: '1 + 1', answer: 2 }),
        updateDisplay() {},
        setTimeout() {},
        window: { reportBossCompletion: key => reports.push(key) }
    };
    vm.runInNewContext(source.slice(start, end), context);
    for (let i = 0; i < 10; i++) {
        context.showNewQuestion();
        context.elements.answerInput.value = '2';
        context.checkAnswer();
        context.checkAnswer();
    }
    assert.equal(context.gameState.correctAnswers, 10);
    assert.deepEqual(reports, ['math-race']);
});

test('Tetris reports crossing five lines even when multiple lines clear together', () => {
    const source = fs.readFileSync(path.join(__dirname, '../templates/tetris.html'), 'utf8');
    const start = source.indexOf('function clearLines()');
    const end = source.indexOf('function tryMove(', start);
    const reports = [];
    const context = {
        ROWS: 4, COLS: 2, board: [[null, null], [null, null], [1, 1], [1, 1]],
        lines: 4, score: 0, level: 1, dropMs: 700, syncHud() {},
        window: { reportBossCompletion: key => reports.push(key) },
    };
    vm.runInNewContext(source.slice(start, end), context);
    context.clearLines();
    assert.equal(context.lines, 6);
    assert.deepEqual(reports, ['tetris']);
    context.clearLines();
    assert.deepEqual(reports, ['tetris']);
});

test('orientation boss goal requires at least eight correct answers', () => {
    const source = fs.readFileSync(path.join(__dirname, '../templates/orientation_planet.html'), 'utf8');
    const start = source.indexOf('function showResults()');
    const end = source.indexOf('function saveOrientationProgress(', start);
    const reports = [];
    const context = {
        score: 7, quizQuestions: Array(10), quizContainer: { style: {} },
        resultsContainer: { style: {} }, document: { getElementById: () => ({}) },
        saveOrientationProgress() {},
        window: { reportBossCompletion: key => reports.push(key) },
    };
    vm.runInNewContext(source.slice(start, end), context);
    context.showResults();
    assert.deepEqual(reports, []);
    context.score = 8;
    context.showResults();
    assert.deepEqual(reports, ['orientation']);
});

test('Earth Science counts distinct checkpoint questions and reports only after the streak', () => {
    const source = fs.readFileSync(path.join(__dirname, '../templates/earth_science_planet.html'), 'utf8');
    const start = source.indexOf('function renderQuestion()');
    const end = source.indexOf('function openStation(', start);
    const reports = [];
    const station = { id: 'one', topic: 'Earth', title: 'Earth', summary: 'Earth' };
    const context = {
        activeStation: station, stations: [station], activeQuestion: null,
        activeAnswered: false, activeRunFinished: false, isReviewMode: false,
        activeRunSolved: 0, activeRunTarget: 2, completionState: {},
        pickQuestion: () => ({ prompt: 'Question', choices: ['Yes', 'No'], answer: 0 }),
        stationTopic: {}, stationTitle: {}, stationDescription: {}, questionText: {},
        feedback: { style: {} }, nextQuestionBtn: {},
        choiceGrid: { querySelectorAll: () => [] },
        updateStreakBox() {}, saveProgress() {}, drawStations() {},
        window: { reportBossCompletion: key => reports.push(key) },
    };
    vm.runInNewContext(source.slice(start, end), context);
    context.renderQuestion();
    context.checkAnswer(0);
    context.checkAnswer(0);
    assert.equal(context.activeRunSolved, 1);
    assert.deepEqual(reports, []);
    context.renderQuestion();
    context.checkAnswer(0);
    context.checkAnswer(0);
    assert.equal(context.activeRunSolved, 2);
    assert.deepEqual(reports, ['earth-science-1']);
    assert.equal(context.nextQuestionBtn.disabled, true);
});

test('linked station self-verification does not award boss progress', () => {
    const source = fs.readFileSync(path.join(__dirname, '../templates/planet_hub.html'), 'utf8');
    const start = source.indexOf('function loadCoordinateFlightEmbed(');
    const end = source.indexOf('function loadGamePortal(', start);
    const nodes = {};
    const awards = [];
    const context = {
        document: { getElementById: id => nodes[id] || (nodes[id] = { ...node(), style: {} }) },
        setTimeout: callback => callback(),
        awardStation: (...args) => awards.push(args),
        closeModal() {},
    };
    vm.runInNewContext(source.slice(start, end), context);
    const station = { id: 9 };
    for (const [loader, button] of [
        ['loadCoordinateFlightEmbed', 'coord-verify-btn'],
        ['loadRatioRiverEmbed', 'ratio-verify-btn'],
        ['loadVaultUnlockingEmbed', 'vault-verify-btn'],
        ['loadFractionMasterEmbed', 'fraction-verify-btn'],
    ]) {
        context[loader]({}, station, {});
        nodes[button].click();
    }
    assert.equal(awards.length, 4);
    assert.ok(awards.every(award => award[2] === false));
});

test('Math Memory waits for a mismatched pair to turn back before another move', () => {
    const source = fs.readFileSync(path.join(__dirname, '../static/js/math_memory.js'), 'utf8');
    const start = source.indexOf('function checkMatch()');
    const end = source.indexOf('// Update display elements', start);
    const first = { id: 'one', pairId: 1, isFlipped: true };
    const second = { id: 'two', pairId: 2, isFlipped: true };
    const timers = [];
    const context = {
        gameState: { flippedCards: [first, second], canFlip: false },
        document: { querySelector: () => ({ classList: { add() {}, remove() {} } }) },
        setTimeout: callback => timers.push(callback),
        updateDisplay() {},
        renderBoard() {}
    };
    vm.runInNewContext(source.slice(start, end), context);
    context.checkMatch();
    assert.equal(context.gameState.canFlip, false);
    timers[0]();
    assert.equal(context.gameState.canFlip, true);
    assert.equal(first.isFlipped, false);
    assert.equal(second.isFlipped, false);
});

test('level goals require every problem correct, not skipped', () => {
    const reports = [];
    const window = { reportBossCompletion: key => reports.push(key) };
    const fractionSource = fs.readFileSync(path.join(__dirname, '../static/js/fraction_master.js'), 'utf8');
    const FractionMaster = vm.runInNewContext(`${fractionSource}\nFractionMaster`, {
        document: { addEventListener() {} }, window
    });
    const fraction = Object.create(FractionMaster.prototype);
    Object.assign(fraction, {
        levelStats: { correct: 9, skips: 1, hints: 0 }, questionsPerLevel: 10,
        currentLevel: 1, maxLevel: 8, score: 0,
        elements: { levelStats: {}, levelCompleteModal: { style: {} } }
    });
    fraction.completeLevel();
    assert.deepEqual(reports, []);
    fraction.levelStats.correct = 10;
    fraction.completeLevel();
    assert.deepEqual(reports, ['fraction-master', 'station-2-9']);

    const areaSource = fs.readFileSync(path.join(__dirname, '../static/js/area_explorer.js'), 'utf8');
    const areaNodes = { 'level-complete-stats': {}, 'level-complete-modal': { classList: { add() {} } } };
    const AreaExplorer = vm.runInNewContext(`${areaSource}\nAreaExplorer`, {
        document: { getElementById: id => areaNodes[id] }, window
    });
    const area = Object.create(AreaExplorer.prototype);
    Object.assign(area, {
        levelStats: { correct: 7, incorrect: 0, hints: 0, skips: 1 },
        questionsPerLevel: 8, currentLevel: 1, totalLevels: 8
    });
    area.completeLevel();
    assert.deepEqual(reports, ['fraction-master', 'station-2-9']);
    area.levelStats.correct = 8;
    area.completeLevel();
    assert.deepEqual(reports, ['fraction-master', 'station-2-9', 'area-explorer']);
});

test('D20 quiz rewards only a completed quiz', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/d20.html'), 'utf8');
    const source = template.slice(template.indexOf('    function showQuizResult()'), template.indexOf('    function resetQuiz()'));
    const rewards = [];
    let counts = { A: 7 };
    const context = {
        getQuizSelectionCounts: () => counts,
        computeTopLetter: () => ({ topLetter: 'A', tied: ['A'] }),
        characterFor: () => ({ name: 'Sage', desc: 'Explorer' }),
        quizResult: {}, quizResultTitle: {}, quizResultBody: {},
        window: { submitLeaderboardScore: (...args) => rewards.push(args) },
    };
    vm.runInNewContext(source, context);
    context.showQuizResult();
    assert.equal(rewards.length, 0);
    counts = { A: 8 };
    context.showQuizResult();
    assert.deepEqual(rewards, [[1, 'd20']]);
});

test('plot points rewards a distance calculation only after both points are placed', () => {
    const source = fs.readFileSync(path.join(__dirname, '../static/js/plot_points.js'), 'utf8');
    const nodes = Object.fromEntries(['inputAx', 'inputAy', 'inputBx', 'inputBy', 'plotABtn', 'plotBBtn',
        'placeModeA', 'placeModeB', 'computeDist', 'genTargets2', 'distanceDisplay'].map(id => [id, node()]));
    const drawing = new Proxy({}, { get: () => () => {} });
    const canvas = node();
    Object.assign(canvas, { width: 640, height: 640, getContext: () => drawing });
    nodes.plotCanvas = canvas;
    nodes.inputAx.value = '1'; nodes.inputAy.value = '2';
    nodes.inputBx.value = '4'; nodes.inputBy.value = '6';
    const rewards = [];
    const context = {
        document: { getElementById: id => nodes[id], addEventListener: (event, fn) => fn() },
        window: { addEventListener() {}, submitLeaderboardScore: (...args) => rewards.push(args) },
        Math,
    };
    vm.runInNewContext(source, context);
    nodes.computeDist.click();
    assert.equal(rewards.length, 0);
    nodes.plotABtn.click(); nodes.plotBBtn.click(); nodes.computeDist.click();
    assert.equal(nodes.distanceDisplay.textContent, 'Distance = 5.000 units');
    assert.deepEqual(rewards, [[1, 'plot-points']]);
});

test('town planner rewards placing three stickers, not fewer', () => {
    const source = fs.readFileSync(path.join(__dirname, '../static/js/town_planner.js'), 'utf8');
    const part = source.slice(source.indexOf('    function addItem('), source.indexOf('    function removeItem('));
    const rewards = [];
    const context = {
        items: [], settings: { nextItemId: 1 }, paletteButtons: [], status: {},
        selectItem() {}, window: { submitLeaderboardScore: (...args) => rewards.push(args) },
    };
    vm.runInNewContext(part, context);
    context.addItem('House', 'H', 0, 0);
    context.addItem('Tree', 'T', 1, 0);
    assert.equal(rewards.length, 0);
    context.addItem('School', 'S', 2, 0);
    assert.deepEqual(rewards, [[1, 'town-planner']]);
});

test('live chess rewards a finished game once on state change', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/chess_planet.html'), 'utf8');
    const part = template.slice(template.indexOf('    function applyLiveState('), template.indexOf('    async function refreshLive()'));
    const rewards = [];
    const reports = [];
    const nodes = {};
    class Chess {
        constructor() { this.moves = []; }
        move(move) { this.moves.push(move); return true; }
        history() { return this.moves; }
        game_over() { return this.moves.length >= 4; }
        in_checkmate() { return this.moves.length >= 4; }
        turn() { return 'w'; }
    }
    const context = {
        Chess, game: new Chess(), liveColor: 'w', liveId: 'game', liveJoined: true,
        clearSuggestion() {}, render() {}, location: { href: 'http://example.test/chess-planet' }, URL,
        $: id => nodes[id] || (nodes[id] = {}),
        window: {
            submitLeaderboardScore: (...args) => rewards.push(args),
            reportBossCompletion: key => reports.push(key)
        },
    };
    vm.runInNewContext(part, context);
    const state = { id: 'game', color: 'w', joined: true, moves: ['f2f3', 'e7e5', 'g2g4'] };
    context.applyLiveState(state);
    assert.equal(rewards.length, 0);
    state.moves.push('d8h4');
    context.applyLiveState(state);
    context.applyLiveState(state);
    assert.deepEqual(rewards, [[1, 'chess-planet']]);
    assert.deepEqual(reports, []);
    context.applyLiveState({ ...state, id: 'other-game', color: 'b' });
    assert.deepEqual(reports, ['chess-planet']);
});
