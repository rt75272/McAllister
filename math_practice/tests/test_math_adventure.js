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

function createGame(randomValue, speechEnabled = true) {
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
    const speech = {
        last: null,
        speak(utterance) { this.last = utterance; },
        cancel() {},
    };
    class Utterance { constructor(text) { this.text = text; } }
    const window = { addEventListener() {} };
    if (speechEnabled) {
        window.speechSynthesis = speech;
        window.SpeechSynthesisUtterance = Utterance;
    }
    const math = Object.create(Math);
    math.random = () => randomValue;
    const source = fs.readFileSync(path.join(__dirname, '../static/js/math_adventure.js'), 'utf8');
    vm.runInNewContext(source, {
        document, window, SpeechSynthesisUtterance: Utterance, Math: math,
        setTimeout: callback => callback(),
    });
    ready();
    get('difficulty-start').value = 'easy';
    get('character-start').value = 'knight';
    get('start-game-btn').click();
    return { get, speech };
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

test('incorrect answers do not advance and read-aloud is optional', () => {
    const { get, speech } = createGame(0);
    get('read-story-btn').click();
    assert.match(speech.last.text, /Neighborhood Center/);
    assert.equal(get('read-story-btn').attributes['aria-pressed'], 'true');
    get('read-story-btn').click();
    assert.equal(get('read-story-btn').attributes['aria-pressed'], 'false');

    get('start-challenge-btn').click();
    get('read-problem-btn').click();
    assert.equal(speech.last.text, get('problem-text').textContent);
    get('answer-input').value = '-100';
    get('submit-answer-btn').click();
    assert.match(get('feedback').textContent, /try again/i);
    assert.equal(get('location-name').textContent, 'Neighborhood Center');
    assert.equal(get('problem-modal').classList.contains('hidden'), false);

    const unsupported = createGame(0, false);
    assert.equal(unsupported.get('read-story-btn').disabled, true);
    assert.match(unsupported.get('reading-status').textContent, /not supported/i);
    unsupported.get('start-challenge-btn').click();
    unsupported.get('answer-input').value = String(solve(unsupported.get('problem-text').textContent));
    unsupported.get('submit-answer-btn').click();
    assert.equal(unsupported.get('path-modal').classList.contains('hidden'), false);
});
