const test = require('node:test');
const assert = require('node:assert/strict');
const createSpaceTraffic = require('../static/js/space/space_traffic.js');

class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
    set(x, y, z) { Object.assign(this, { x, y, z }); return this; }
    clone() { return new Vector3(this.x, this.y, this.z); }
    copy(v) { return this.set(v.x, v.y, v.z); }
    add(v) { return this.set(this.x + v.x, this.y + v.y, this.z + v.z); }
    sub(v) { return this.set(this.x - v.x, this.y - v.y, this.z - v.z); }
    length() { return Math.hypot(this.x, this.y, this.z); }
    multiplyScalar(value) { return this.set(this.x * value, this.y * value, this.z * value); }
    addScaledVector(v, scale) { return this.add(new Vector3(v.x * scale, v.y * scale, v.z * scale)); }
    applyAxisAngle(axis, angle) {
        return this.set(this.x * Math.cos(angle) + this.z * Math.sin(angle), this.y,
            -this.x * Math.sin(angle) + this.z * Math.cos(angle));
    }
}
class Object3D {
    constructor() {
        this.position = new Vector3();
        this.rotation = { x: 0, y: 0 };
        this.scale = { set() {} };
        this.children = [];
        this.userData = {};
    }
    add(...children) { this.children.push(...children); }
}
class Element {
    constructor() { this.children = []; this.listeners = {}; this.textContent = ''; this.value = ''; this.hidden = false; }
    appendChild(child) { this.children.push(child); }
    replaceChildren() { this.children = []; }
    addEventListener(type, handler) { this.listeners[type] = handler; }
    click() { if (!this.disabled) this.listeners.click(); }
    querySelectorAll() { return this.children; }
}
const THREE = {
    Vector3, Group: Object3D, Mesh: Object3D,
    MeshStandardMaterial: class {}, MeshBasicMaterial: class {},
    ConeGeometry: class {}, BoxGeometry: class {}, SphereGeometry: class {}
};

function setup() {
    const elements = Object.fromEntries([
        'pilots', 'message', 'follow', 'flyby', 'escort', 'discoveries', 'quiz', 'answers', 'close', 'signal', 'challenge', 'question'
    ].map(name => [`#space-radio-${name}`, new Element()]));
    const dialog = {
        open: false,
        listeners: {},
        addEventListener(type, handler) { this.listeners[type] = handler; },
        querySelector(selector) { return elements[selector]; },
        showModal() { this.open = true; },
        close() { this.open = false; }
    };
    const scene = new Object3D();
    const player = new Object3D();
    let opened = 0;
    const traffic = createSpaceTraffic(THREE, scene, player, dialog, () => { opened += 1; });
    return { traffic, scene, player, elements, dialog, opened: () => opened };
}

test('friendly pilots patrol, respond to radio, and can escort or return to patrol', () => {
    const previousDocument = global.document;
    global.document = { createElement: () => new Element() };
    try {
        const { traffic, scene, player, elements, dialog, opened } = setup();
        assert.equal(scene.children.length, 10);
        const ship = scene.children[0];
        const initial = ship.position.clone();
        const movements = [];
        traffic.update(1, 0, (index, start, end, velocity) => {
            movements.push({ index, start: start.clone(), end: end.clone(), velocity: velocity.clone() });
        });
        assert.equal(movements.length, scene.children.length);
        assert.ok(movements[0].velocity.length() > 0);
        assert.ok(ship.position.clone().sub(initial).length() > 0);
        traffic.open(0);
        assert.equal(dialog.open, true);
        assert.equal(opened(), 1);
        elements['#space-radio-signal'].click();
        assert.match(elements['#space-radio-message'].textContent, /Navigator Nova:/);
        elements['#space-radio-follow'].click();
        assert.match(elements['#space-radio-escort'].textContent, /Navigator Nova is escorting/);
        const before = ship.position.clone().sub(player.position).length();
        traffic.update(1, 0);
        assert.ok(ship.position.clone().sub(player.position).length() < before);
        elements['#space-radio-follow'].click();
        assert.equal(elements['#space-radio-escort'].textContent, 'No escort active.');
        const scout = elements['#space-radio-pilots'].children[1].children[0];
        scout.checked = true;
        scout.listeners.change();
        assert.match(elements['#space-radio-message'].textContent, /Scout Vega is listening/);
        const last = ship.position.clone();
        traffic.update(0.1, 0);
        assert.ok(ship.position.clone().sub(last).length() <= 1.8 + 1e-10);
        const hit = traffic.hit({ intersectObjects: objects => [{ object: objects[3], distance: 4 }] });
        assert.deepEqual(hit, { index: 1, distance: 4 });
        dialog.listeners.keydown({ key: 'Escape', preventDefault() {} });
        assert.equal(dialog.open, false);
    } finally {
        global.document = previousDocument;
    }
});

test('space challenges allow retries and explain the correct answer', () => {
    const previousDocument = global.document;
    global.document = { createElement: () => new Element() };
    try {
        const { traffic, elements } = setup();
        traffic.open();
        elements['#space-radio-challenge'].click();
        const answers = elements['#space-radio-answers'].children;
        assert.equal(elements['#space-radio-quiz'].hidden, false);
        answers[1].click();
        assert.match(elements['#space-radio-message'].textContent, /Try another/);
        assert.match(elements['#space-radio-discoveries'].textContent, /0 \/ 10/);
        answers[0].click();
        assert.match(elements['#space-radio-message'].textContent, /Correct!.*Sun/);
        assert.match(elements['#space-radio-discoveries'].textContent, /1 \/ 10/);
        assert.ok(answers.every(answer => answer.disabled));
        elements['#space-radio-challenge'].click();
        assert.match(elements['#space-radio-question'].textContent, /rings/);
        elements['#space-radio-answers'].children[1].click();
        assert.match(elements['#space-radio-discoveries'].textContent, /1 \/ 10/);
        const scout = elements['#space-radio-pilots'].children[1].children[0];
        scout.checked = true;
        scout.listeners.change();
        elements['#space-radio-challenge'].click();
        elements['#space-radio-answers'].children[1].click();
        assert.match(elements['#space-radio-discoveries'].textContent, /2 \/ 10/);
    } finally {
        global.document = previousDocument;
    }
});

test('a requested flyby approaches, circles, and returns to patrol; it can also be cancelled', () => {
    const previousDocument = global.document;
    global.document = { createElement: () => new Element() };
    try {
        const { traffic, scene, elements, dialog } = setup();
        traffic.open(0);
        elements['#space-radio-follow'].click();
        elements['#space-radio-flyby'].click();
        assert.match(elements['#space-radio-escort'].textContent, /performing a flyby/);
        assert.equal(elements['#space-radio-follow'].textContent, 'Invite to escort');
        const waiting = scene.children[0].position.clone();
        traffic.update(20, 0);
        assert.equal(scene.children[0].position.clone().sub(waiting).length(), 0);
        dialog.close();
        for (let i = 0; i < 160; i++) traffic.update(.1, 0);
        assert.equal(elements['#space-radio-escort'].textContent, 'No escort active.');
        const position = scene.children[0].position.clone();
        traffic.update(.1, 0);
        assert.ok(scene.children[0].position.clone().sub(position).length() > 0);
        elements['#space-radio-flyby'].click();
        elements['#space-radio-flyby'].click();
        assert.equal(elements['#space-radio-escort'].textContent, 'No escort active.');
    } finally {
        global.document = previousDocument;
    }
});
