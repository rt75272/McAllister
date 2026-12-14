const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const fullscreenSource = fs.readFileSync(path.join(__dirname, '../static/js/immersive_fullscreen.js'), 'utf8');
const standaloneFullscreenSource = fs.readFileSync(path.join(__dirname, '../static/js/standalone_fullscreen.js'), 'utf8');
const template = fs.readFileSync(path.join(__dirname, '../templates/planet_hub.html'), 'utf8');

test('fullscreen control enters, exits, reports failures, and handles unsupported browsers', async () => {
    const listeners = {};
    const document = {
        fullscreenEnabled: true,
        fullscreenElement: null,
        addEventListener(name, callback) { listeners[name] = callback; },
        async exitFullscreen() { this.fullscreenElement = null; listeners.fullscreenchange(); }
    };
    const button = {
        hidden: false,
        setAttribute(name, value) { this[name] = value; },
        addEventListener(name, callback) { this[name] = callback; }
    };
    const status = { textContent: '' };
    const target = { async requestFullscreen() { document.fullscreenElement = this; listeners.fullscreenchange(); } };
    const errors = [];
    const window = {};
    vm.runInNewContext(fullscreenSource, { window, document, console: { error: (...args) => errors.push(args) } });
    const control = window.setupImmersiveFullscreen(target, button, status);
    await button.click();
    assert.equal(document.fullscreenElement, target);
    assert.equal(button.textContent, 'Exit fullscreen');
    await control.exit();
    assert.equal(document.fullscreenElement, null);
    assert.equal(button['aria-pressed'], 'false');
    target.requestFullscreen = async () => { throw new Error('denied'); };
    await button.click();
    assert.match(status.textContent, /unavailable/);
    assert.equal(errors.length, 1);
    document.fullscreenEnabled = false;
    const unsupported = { hidden: false };
    window.setupImmersiveFullscreen(target, unsupported, status);
    assert.equal(unsupported.hidden, true);
});

test('standalone fullscreen control is available only in supported browsers', () => {
    const button = { hidden: true };
    const status = {};
    const root = { requestFullscreen() {} };
    const control = {
        querySelector(selector) {
            return selector === '.standalone-fullscreen-button' ? button : status;
        }
    };
    const document = { documentElement: root, fullscreenEnabled: true, querySelector: () => control };
    const calls = [];
    const window = { setupImmersiveFullscreen: (...args) => calls.push(args) };
    vm.runInNewContext(standaloneFullscreenSource, { window, document });
    assert.equal(button.hidden, false);
    assert.deepEqual(calls[0], [root, button, status]);
    document.fullscreenEnabled = false;
    vm.runInNewContext(standaloneFullscreenSource, { window, document });
    assert.equal(button.hidden, true);
});

test('Exponent World starts and keeps answer feedback visible until the next problem', () => {
    const source = fs.readFileSync(path.join(__dirname, '../static/js/exponent_world.js'), 'utf8');
    const context = {
        document: { addEventListener() {} },
        setTimeout() {},
        console
    };
    const Game = vm.runInNewContext(`${source}\nExponentWorldGame`, context);
    const game = Object.create(Game.prototype);
    Object.assign(game, {
        selectedCategory: 'growth',
        problemBank: { growth: [{ answer: 4, calculation: '2²' }] },
        answerInput: { value: '', focus() {} },
        submitBtn: {}, skipBtn: {}, categorySelect: {},
        feedback: {},
        displayProblem() {},
        checkForAchievements() {},
        score: 0,
        streak: 0,
        totalSolved: 0,
        totalAttempted: 0,
        categoryCounts: { growth: 0 },
        scoreElement: {}, streakElement: {}, accuracyElement: {}, totalSolvedElement: {},
        growthCount: {}, technologyCount: {}, constructionCount: {}, scienceCount: {}, funCount: {}
    });
    const reports = [];
    context.window = { reportBossCompletion: key => reports.push(key) };
    game.generateNewProblem();
    game.answerInput.value = '4';
    game.submitAnswer();
    game.submitAnswer();
    assert.equal(game.totalSolved, 1);
    assert.match(game.feedback.textContent, /2² = 4/);
    assert.equal(game.feedback.className, 'feedback correct');
    game.generateNewProblem();
    assert.equal(game.feedback.textContent, '');
    for (let i = 1; i < 10; i++) {
        game.answerInput.value = '4';
        game.submitAnswer();
        if (i < 9) game.generateNewProblem();
    }
    assert.deepEqual(reports, ['exponent-world']);
});

test('ingredient and block stations accept selections without dragging and blocks can be cleared', () => {
    const start = template.indexOf('function renderIngredientSequencing(');
    const end = template.indexOf('function renderWireSorting(', start);
    assert.ok(start >= 0 && end > start);
    let nodes;
    function element() {
        return {
            children: [], textContent: '', style: {}, listeners: {},
            addEventListener(name, callback) { this.listeners[name] = callback; },
            appendChild(child) { this.children.push(child); },
            click() { this.listeners.click(); }
        };
    }
    const container = {
        set innerHTML(value) {
            nodes = {};
            for (const match of value.matchAll(/id="([^"]+)"/g)) nodes[match[1]] = element();
        }
    };
    let correct = 0;
    const context = {
        document: { getElementById: (id) => nodes[id], createElement: element },
        progressBanner: () => '',
        resolveCorrectAttempt: () => { correct += 1; },
        loadMechanicGame: () => {}
    };
    vm.runInNewContext(template.slice(start, end), context);
    context.renderIngredientSequencing(container, {}, {}, { scenario: '', task: '', options: ['3', '4'], answer: '4' });
    nodes['ingredient-pool'].children[1].click();
    assert.equal(nodes['ingredient-drop'].textContent, '4');
    nodes['ingredient-check'].click();
    assert.equal(correct, 1);

    context.renderDragBlocks(container, {}, {}, { scenario: '', task: '', answer: '3 + 4' });
    nodes['block-pool'].children[2].click();
    nodes['block-clear'].click();
    nodes['block-pool'].children[0].click();
    nodes['block-pool'].children[1].click();
    nodes['block-submit'].click();
    assert.equal(correct, 2);
});

test('leaving a station cancels delayed game transitions and runs existing cleanup', () => {
    const start = template.indexOf('function scheduleModalAction(');
    const end = template.indexOf('function bindEnterSubmit(', start);
    assert.ok(start >= 0 && end > start);
    const timers = new Map();
    let nextId = 0;
    let cleaned = 0;
    let nextRound = 0;
    const context = {
        activeModalCleanup: () => { cleaned += 1; },
        activeModalTimer: null,
        activeStationRun: { solved: 0, required: 2 },
        setTimeout(callback) { const id = ++nextId; timers.set(id, callback); return id; },
        clearTimeout(id) { timers.delete(id); },
        awardStation: () => { throw new Error('incomplete station was awarded'); }
    };
    vm.runInNewContext(template.slice(start, end), context);
    context.resolveCorrectAttempt({}, {}, {}, 100, { style: {} }, 'Correct!', () => { nextRound += 1; });
    assert.equal(cleaned, 1);
    assert.equal(timers.size, 1);
    context.cancelModalAction();
    assert.equal(timers.size, 0);
    assert.equal(nextRound, 0);
});
