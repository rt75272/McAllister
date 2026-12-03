const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class Element {
    constructor(id) {
        this.id = id;
        this.textContent = '';
        this.value = '';
        this.style = {};
        this.disabled = false;
        this.listeners = {};
        this.children = [];
        this.attributes = {};
        const values = new Set(['problem-modal', 'path-modal', 'victory-modal', 'game-container'].includes(id) ? ['hidden'] : []);
        this.classList = {
            add: value => values.add(value),
            remove: value => values.delete(value),
            contains: value => values.has(value),
        };
    }
    addEventListener(event, callback) { this.listeners[event] = callback; }
    click() { if (!this.disabled) this.listeners.click?.({}); }
    focus() {}
    setAttribute(name, value) { this.attributes[name] = value; }
    appendChild(child) { this.children.push(child); }
    querySelectorAll() { return this.children; }
    set innerHTML(value) { this.children = []; }
    get clientWidth() { return 800; }
    get clientHeight() { return 450; }
    getContext() {
        return { clearRect() {}, setLineDash() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, arc() {}, fill() {}, fillText() {} };
    }
}

function createGame(randomValue) {
    const elements = new Map();
    const get = id => {
        if (!elements.has(id)) elements.set(id, new Element(id));
        return elements.get(id);
    };
    let ready;
    const document = {
        getElementById: get,
        createElement: tag => new Element(tag),
        addEventListener(event, callback) { if (event === 'DOMContentLoaded') ready = callback; },
    };
    const window = { addEventListener() {} };
    const math = Object.create(Math);
    math.random = () => randomValue;
    const source = fs.readFileSync(path.join(__dirname, '../static/js/math_adventure.js'), 'utf8');
    vm.runInNewContext(source, {
        document, window, Math: math,
        setTimeout: callback => callback(),
    });
    ready();
    get('difficulty-start').value = 'easy';
    get('character-start').value = 'knight';
    get('start-game-btn').click();
    return { get };
}

function solve(prompt) {
    let match;
    if ((match = prompt.match(/expects (\d+) neighbors/))) return Number(match[1]) * 2;
    if ((match = prompt.match(/charges \$(\d+) for each bag.*needs (\d+) bags/))) return Number(match[1]) * Number(match[2]);
    if ((match = prompt.match(/has (\d+) planter beds.*needs (\d+) boards/))) return Number(match[1]) * Number(match[2]);
    if ((match = prompt.match(/uses (\d+) cups.*make (\d+) trays/))) return Number(match[1]) * Number(match[2]);
    if ((match = prompt.match(/carry (\d+) neighbors per trip.*If (\d+) neighbors/))) return Math.ceil(Number(match[2]) / Number(match[1]));
    if ((match = prompt.match(/have (\d+) rows with (\d+) chairs/))) return Number(match[1]) * Number(match[2]);
    if ((match = prompt.match(/raised \$(\d+).*costs \$(\d+) and food costs \$(\d+)/))) return Number(match[1]) - Number(match[2]) - Number(match[3]);
    throw new Error(`Unknown story problem: ${prompt}`);
}

test('all route templates and both choices reach the final budget challenge', () => {
    for (const random of [0, 0.4, 0.8]) {
        for (const choice of [0, 1]) {
            const { get } = createGame(random);
            let steps = 0;
            while (get('location-name').textContent !== 'Neighborhood Block Party' && steps < 8) {
                get('start-challenge-btn').click();
                const prompt = get('problem-text').textContent;
                get('answer-input').value = String(solve(prompt));
                get('submit-answer-btn').click();
                if (!get('path-modal').classList.contains('hidden')) {
                    const buttons = get('path-options').children;
                    buttons[Math.min(choice, buttons.length - 1)].click();
                }
                steps += 1;
            }
            assert.equal(get('location-name').textContent, 'Neighborhood Block Party');
            assert.equal(get('victory-modal').classList.contains('hidden'), true);
            get('start-challenge-btn').click();
            get('answer-input').value = String(solve(get('problem-text').textContent));
            get('submit-answer-btn').click();
            assert.equal(get('victory-modal').classList.contains('hidden'), false);
        }
    }
});

test('incorrect answers do not advance', () => {
    const { get } = createGame(0);
    get('start-challenge-btn').click();
    get('answer-input').value = '-100';
    get('submit-answer-btn').click();
    assert.match(get('feedback').textContent, /try again/i);
    assert.equal(get('location-name').textContent, 'Neighborhood Center');
    assert.equal(get('problem-modal').classList.contains('hidden'), false);

    get('answer-input').value = String(solve(get('problem-text').textContent));
    get('submit-answer-btn').click();
    assert.equal(get('path-modal').classList.contains('hidden'), false);
});
