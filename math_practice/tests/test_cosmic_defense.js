const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../templates/cosmic-defense.html'), 'utf8');
const bank = source.slice(source.indexOf('const QUESTION_BANK ='), source.indexOf('const BOSS_LOCKS ='));
const bossBank = source.slice(source.indexOf('const BOSS_LOCKS ='), source.indexOf('const COINS_STORAGE_KEY ='));
const engine = source.slice(source.indexOf('const INVERSE_GUIDANCE ='), source.indexOf('function readCurrentProblemAloud()'));
const bossEngine = source.slice(source.indexOf('function triggerBossShieldLock('), source.indexOf('function readBossProblemAloud()'));

function setup(prompt) {
    const elements = {};
    function element() {
        const classes = new Set();
        return {
            textContent: '', value: '', disabled: false, children: [],
            classList: {
                add: (...names) => names.forEach(name => classes.add(name)),
                remove: (...names) => names.forEach(name => classes.delete(name)),
                contains: name => classes.has(name),
                toggle: name => classes.has(name) ? classes.delete(name) : classes.add(name)
            },
            appendChild(child) { this.children.push(child); },
            querySelector() { return this.children[0]; },
            focus() { this.focused = true; },
            set innerHTML(value) { this.children = []; }
        };
    }
    for (const id of [
        'q-guide', 'q-guide-prompt', 'q-answer-fields', 'q-hint-box',
        'q-feedback-text', 'q-skill-tag', 'q-prompt-text', 'q-choices-container',
        'q-short-answer-row', 'short-answer-input', 'topic-selector', 'boss-guide',
        'boss-guide-prompt', 'boss-answer-fields', 'boss-hint-box', 'boss-feedback',
        'boss-question-text', 'boss-choices-grid', 'boss-modal'
    ]) elements[id] = element();
    elements['q-guide'].classList.add('hidden');
    elements['q-guide'].children.push(element());
    elements['boss-guide'].classList.add('hidden');
    elements['boss-guide'].children.push(element());
    elements['topic-selector'].value = 'all';
    const context = {
        document: {
            getElementById: id => elements[id],
            createElement: element,
            querySelector: selector => elements[selector.startsWith('#boss') ? 'boss-choices-grid' : 'q-choices-container'].children.find(child => !child.disabled)
        },
        state: { attemptCount: 0, solvedCount: 0, energy: 0, coins: 0, streak: 2 },
        currentQuestion: null, activeBossLock: null, guideShown: false, bossGuideShown: false, usedQuestionIndices: new Set(),
        saveCoinsToHub() {}, recordAccountReward() {}, syncHud() {}, playTone() {},
        triggerPetCheer() {}, showToast() {}, spawnFloatingText() {}, setTimeout() {}, Math
    };
    vm.runInNewContext(`${bank}\n${bossBank}\n${engine}\n${bossEngine}\ncurrentQuestion = QUESTION_BANK.find(q => q.prompt.includes(${JSON.stringify(prompt)}));`, context);
    assert.ok(context.currentQuestion);
    return { context, elements };
}

for (const [prompt, wrongChoice, expected, phrase] of [
    ['x + 9 = 23', 'divide', 'subtract', 'Subtract'],
    ['x - 14 = 19', 'divide', 'add', 'Add'],
    ['6x = 54', 'multiply', 'divide', 'Divide'],
    ['x / 7 = 8', 'divide', 'multiply', 'Multiply'],
    ['(1/2)x = 6', 'multiply', 'divide', 'reciprocal']
]) {
    test(`guides an incorrect answer for ${prompt} without solving it`, () => {
        const { context: c, elements: e } = setup(prompt);
        c.checkMathAnswer('wrong', null);
        assert.equal(c.state.attemptCount, 1);
        assert.equal(c.state.streak, 0);
        assert.equal(c.state.coins, 0);
        assert.equal(e['q-answer-fields'].disabled, true);
        assert.equal(e['q-guide'].classList.contains('hidden'), false);
        assert.ok(!e['q-hint-box'].textContent.includes(c.currentQuestion.answers[0]));
        c.answerGuide(wrongChoice);
        assert.equal(e['q-answer-fields'].disabled, false);
        assert.equal(e['q-guide'].classList.contains('hidden'), true);
        assert.match(e['q-feedback-text'].textContent, new RegExp(`opposite is ${expected}`));
        assert.ok(e['q-hint-box'].textContent.includes(phrase));
        assert.ok(!e['q-hint-box'].textContent.includes(c.currentQuestion.answers[0]));
        c.checkMathAnswer('wrong', null);
        assert.equal(e['q-guide'].classList.contains('hidden'), true);
        c.checkMathAnswer(c.currentQuestion.answers[0], null);
        assert.equal(c.state.solvedCount, 1);
        assert.equal(c.state.coins, 5);
        assert.equal(c.state.energy, 40);
        assert.equal(c.state.attemptCount, 3);
    });
}

test('a correct guide answer returns to the equation, and skipping resets guidance', () => {
    const { context: c, elements: e } = setup('x / 7 = 8');
    c.checkMathAnswer('wrong', null);
    c.answerGuide('multiply');
    assert.match(e['q-feedback-text'].textContent, /That's right/);
    c.checkMathAnswer('wrong', null);
    c.loadNextQuestion();
    assert.equal(e['q-guide'].classList.contains('hidden'), true);
    assert.equal(e['q-answer-fields'].disabled, false);
    assert.equal(e['q-hint-box'].classList.contains('hidden'), true);
    c.checkMathAnswer('wrong', null);
    assert.equal(e['q-guide'].classList.contains('hidden'), false);
});

test('the optional full hint remains available after automatic guidance', () => {
    const { context: c, elements: e } = setup('x / 7 = 8');
    c.checkMathAnswer('wrong', null);
    c.toggleStudyHint();
    assert.equal(e['q-hint-box'].classList.contains('hidden'), false);
    assert.match(e['q-hint-box'].textContent, /8 \* 7 = 56/);
    c.toggleStudyHint();
    assert.equal(e['q-hint-box'].classList.contains('hidden'), true);
});

test('a boss lock guides the learner before retrying the same equation', () => {
    const { context: c, elements: e } = setup('x / 7 = 8');
    const boss = { hp: 300, x: 0, y: 0 };
    c.triggerBossShieldLock(boss);
    const question = c.activeBossLock;
    e['boss-choices-grid'].children.find(button => button.textContent !== question.answer).onclick();
    assert.equal(e['boss-answer-fields'].disabled, true);
    assert.equal(e['boss-guide'].classList.contains('hidden'), false);
    assert.ok(!e['boss-hint-box'].textContent.includes(question.answer));
    const inverse = { add: 'subtract', subtract: 'add', fraction_multiply: 'divide' }[question.operation];
    c.answerGuide(inverse === 'add' ? 'multiply' : 'add', 'boss');
    assert.match(e['boss-feedback'].textContent, new RegExp(`opposite is ${inverse}`));
    assert.equal(e['boss-answer-fields'].disabled, false);
    assert.equal(boss.shieldActive, true);
    e['boss-choices-grid'].children.find(button => button.textContent === question.answer).onclick();
    assert.equal(boss.shieldActive, false);
    assert.equal(boss.hp, 160);
    assert.equal(c.state.coins, 25);
});
