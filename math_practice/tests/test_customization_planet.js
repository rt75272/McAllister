const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../static/js/customization_planet.js'), 'utf8');
const catalog = [
    { type: 'character', slot: 'character', id: 'nova-cadet', name: 'Nova Cadet', cost: 0 },
    { type: 'character', slot: 'character', id: 'rover-scout', name: 'Rover Scout', cost: 0 },
    { type: 'character', slot: 'character', id: 'alien-explorer', name: 'Alien Explorer', cost: 0 },
    { type: 'gear', slot: 'character:face', id: 'explorer-face-deep', name: 'Deep Face Color', cost: 0 },
    { type: 'gear', slot: 'character:hair', id: 'explorer-hair-curly', name: 'Curly Hair', cost: 0 },
    { type: 'gear', slot: 'character:eyes', id: 'explorer-eyes-starry', name: 'Starry Eyes', cost: 0 },
    { type: 'gear', slot: 'character:color', id: 'explorer-suit-rose', name: 'Rose Suit', cost: 0 },
    { type: 'gear', slot: 'character:color', id: 'aurora-color', name: 'Aurora Suit', cost: 5 },
    { type: 'gear', slot: 'character:hat', id: 'sun-spex', name: 'Sun Spex', cost: 2 }
];

function setup(signedIn) {
    class Element {
        constructor() { this.style = {}; this.listeners = {}; this.dataset = {}; this.children = []; this.textContent = ''; this.value = ''; }
        addEventListener(name, callback) { this.listeners[name] = callback; }
        replaceChildren(...children) { this.children = children; }
        setAttribute(name, value) { this[name] = value; }
        fire(name) { return this.listeners[name](); }
    }
    class Option { constructor(text, value) { this.text = text; this.value = value; } }
    const nodes = {};
    for (const id of ['hangar-ship', 'ship-preview-status', 'hangar-coins', 'hangar-status', 'wardrobe-status',
        'wardrobe-character', 'wardrobe-face', 'wardrobe-hair', 'wardrobe-eyes', 'wardrobe-color', 'wardrobe-skin', 'wardrobe-hat', 'explorer-description',
        'explorer-suit', 'explorer-crystal', 'explorer-face', 'explorer-insignia', 'hat-spex', 'hat-helmet', 'hat-crown',
        'hair-short', 'hair-curly', 'hair-ponytail', 'eyes-default', 'eyes-happy', 'eyes-starry']) {
        nodes[id] = new Element();
    }
    nodes['wardrobe-catalog'] = { textContent: JSON.stringify(catalog) };
    const cards = catalog.map(item => {
        const card = new Element();
        card.dataset = { id: item.id, type: item.type, slot: item.slot, cost: String(item.cost) };
        const title = { textContent: item.name };
        const button = new Element();
        const progress = new Element();
        card.querySelector = selector => ({ strong: title, button, '.item-progress': progress })[selector];
        return card;
    });
    if (signedIn) nodes['hangar-shop'] = { querySelectorAll: () => cards };
    let data = {
        coins: 25,
        owned: { character: ['nova-cadet', 'rover-scout', 'alien-explorer'], gear: ['sun-spex'] },
        equipped: { character: 'nova-cadet', gear: {} }
    };
    let fail = false;
    const requests = [];
    const fetch = async (url, options) => {
        if (options?.method === 'POST') {
            const body = options.body;
            requests.push({ item: body.get('item_key'), action: body.get('action') });
            if (fail) return { ok: false, headers: { get: () => 'application/json' }, json: async () => ({ error: 'Could not save.' }) };
            const item = catalog.find(entry => entry.id === body.get('item_key'));
            if (body.get('action') === 'buy') {
                data.coins -= item.cost;
                data.owned[item.type].push(item.id);
            }
            if (item.type === 'character') data.equipped.character = item.id;
            else if (body.get('action') === 'unequip') delete data.equipped.gear[item.slot];
            else data.equipped.gear[item.slot] = item.id;
        }
        return { ok: true, headers: { get: () => 'application/json' }, json: async () => structuredClone(data) };
    };
    const context = {
        document: { getElementById: id => nodes[id] || null },
        window: { accountCoinContext: signedIn ? { csrfToken: 'token' } : null, dispatchEvent() {} },
        THREE: { Scene: class { constructor() { throw new Error('No WebGL'); } } },
        Option, URLSearchParams, fetch, CustomEvent: class {}, console: { error() {} }
    };
    vm.runInNewContext(source, context);
    return { nodes, cards, requests, fail: value => { fail = value; } };
}

const settled = () => new Promise(resolve => setImmediate(resolve));

test('guests can change starter explorers without an account', () => {
    const { nodes, requests } = setup(false);
    const choice = nodes['wardrobe-character'];
    assert.equal(choice.disabled, false);
    choice.value = 'alien-explorer';
    choice.fire('change');
    assert.equal(nodes['explorer-face'].fill, '#86efac');
    assert.equal(nodes['explorer-insignia'].textContent, 'AE');
    assert.match(nodes['wardrobe-status'].textContent, /this visit/);
    nodes['wardrobe-hat'].value = 'sun-spex';
    nodes['wardrobe-hat'].fire('change');
    assert.equal(nodes['hat-spex'].style.display, '');
    nodes['wardrobe-hat'].value = '';
    nodes['wardrobe-hat'].fire('change');
    assert.equal(nodes['hat-spex'].style.display, 'none');
    nodes['wardrobe-hair'].value = 'explorer-hair-curly';
    nodes['wardrobe-hair'].fire('change');
    assert.equal(nodes['hair-curly'].style.display, '');
    assert.equal(requests.length, 0);
});

test('wardrobe equips owned items, reflects purchases, and restores the selection after failure', async () => {
    const { nodes, cards, requests, fail } = setup(true);
    await settled();
    const character = nodes['wardrobe-character'];
    character.value = 'rover-scout';
    character.fire('change');
    await settled();
    assert.equal(nodes['explorer-face'].fill, '#c08457');
    assert.deepEqual(requests[0], { item: 'rover-scout', action: 'equip' });
    nodes['wardrobe-face'].value = 'explorer-face-deep';
    nodes['wardrobe-face'].fire('change');
    await settled();
    assert.equal(nodes['explorer-face'].fill, '#925636');
    assert.equal(nodes['hangar-coins'].textContent, 25);
    assert.deepEqual(requests.at(-1), { item: 'explorer-face-deep', action: 'buy' });
    nodes['wardrobe-eyes'].value = 'explorer-eyes-starry';
    nodes['wardrobe-eyes'].fire('change');
    await settled();
    assert.equal(nodes['eyes-starry'].style.display, '');
    assert.equal(nodes['eyes-default'].style.display, 'none');

    nodes['wardrobe-hat'].value = 'sun-spex';
    nodes['wardrobe-hat'].fire('change');
    await settled();
    assert.equal(nodes['hat-spex'].style.display, '');
    assert.equal(nodes['hangar-coins'].textContent, 25);

    await cards.find(card => card.dataset.id === 'aurora-color').querySelector('button').fire('click');
    assert.equal(nodes['wardrobe-color'].value, 'aurora-color');
    assert.equal(nodes['explorer-suit'].fill, '#34d399');
    assert.equal(nodes['hangar-coins'].textContent, 20);
    nodes['wardrobe-color'].value = '';
    nodes['wardrobe-color'].fire('change');
    await settled();
    assert.equal(nodes['explorer-suit'].fill, '#cbd5e1');
    assert.deepEqual(requests.at(-1), { item: 'aurora-color', action: 'unequip' });

    fail(true);
    character.value = 'alien-explorer';
    character.fire('change');
    await settled();
    assert.equal(character.value, 'rover-scout');
    assert.match(nodes['wardrobe-status'].textContent, /Could not save/);
    assert.equal(character.disabled, false);
});
