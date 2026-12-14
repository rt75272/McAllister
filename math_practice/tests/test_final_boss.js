const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('the boss requires all mixed-subject answers and ends a run after three mistakes', () => {
    class Element {
        constructor() { this.children = []; this.textContent = ''; this.hidden = false; this.handlers = {}; }
        addEventListener(type, handler) { this.handlers[type] = handler; }
        appendChild(element) { this.children.push(element); }
        replaceChildren() { this.children = []; }
        click() { this.handlers.click(); }
        focus() {}
    }
    const ids = ['boss-shields', 'boss-shields-text', 'battle-lives', 'battle-heading', 'battle-progress',
        'battle-question', 'battle-options', 'battle-feedback', 'battle-start'];
    const elements = Object.fromEntries(ids.map((id) => [id, new Element()]));
    let rewards = 0;
    const document = { getElementById: (id) => elements[id], createElement: () => new Element() };
    const window = { submitLeaderboardScore(score, key) { assert.equal(score, 1); assert.equal(key, 'final-boss'); rewards += 1; } };
    const source = fs.readFileSync(path.join(__dirname, '../static/js/final_boss.js'), 'utf8');
    vm.runInNewContext(source, { document, window });
    const start = elements['battle-start'];
    const options = elements['battle-options'];
    start.click();
    for (let i = 0; i < 3; i++) options.children.find((button) => button.textContent === '4:3').click();
    assert.equal(elements['battle-heading'].textContent, 'Hull depleted');
    assert.equal(rewards, 0);
    start.click();
    const correct = [
        '3:4', '68 coins', '9', 'Mira expected possible danger.',
        'After the storm, the crew repaired the ship.', 'Weak',
        'Dark moths may leave more offspring, making dark color more common.', 'Condensation',
        'We see different portions of its sunlit half as it orbits Earth.',
        'Knight', 'A legal move that removes the check', '1/4',
        '120 cubic units', 'a ≤ 12', '4.65 liters'
    ];
    for (const answer of correct) {
        const button = options.children.find((choice) => choice.textContent === answer);
        assert.ok(button, `Missing choice: ${answer}`);
        button.click();
    }
    assert.equal(elements['battle-heading'].textContent, 'Victory!');
    assert.equal(elements['boss-shields'].value, 0);
    assert.equal(rewards, 1);
    assert.equal(options.children.length, 0);
});
