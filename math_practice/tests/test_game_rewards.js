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
    const nodes = {};
    class Chess {
        constructor() { this.moves = []; }
        move(move) { this.moves.push(move); return true; }
        history() { return this.moves; }
        game_over() { return this.moves.length >= 4; }
    }
    const context = {
        Chess, game: new Chess(), liveColor: 'w', liveId: 'game', liveJoined: true,
        clearSuggestion() {}, render() {}, location: { href: 'http://example.test/chess-planet' }, URL,
        $: id => nodes[id] || (nodes[id] = {}),
        window: { submitLeaderboardScore: (...args) => rewards.push(args) },
    };
    vm.runInNewContext(part, context);
    const state = { id: 'game', color: 'w', joined: true, moves: ['f2f3', 'e7e5', 'g2g4'] };
    context.applyLiveState(state);
    assert.equal(rewards.length, 0);
    state.moves.push('d8h4');
    context.applyLiveState(state);
    context.applyLiveState(state);
    assert.deepEqual(rewards, [[1, 'chess-planet']]);
});
