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
