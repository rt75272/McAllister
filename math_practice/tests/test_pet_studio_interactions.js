const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../static/js/pet/pet_studio.js'), 'utf8');

test('Pet Planet opens the meadow for signed-in visitors and the welcome for guests', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/pet_planet.html'), 'utf8');
    const start = template.indexOf('        const views = document.querySelectorAll');
    const end = template.indexOf('\n    })();', start);
    assert.ok(start >= 0 && end > start);
    function setup(signedIn, search = '') {
        const views = (signedIn ? ['wardrobe', 'meadow', 'shop'] : ['shop'])
            .map(name => ({ id: `studio-view-${name}`, hidden: true }));
        const buttons = (signedIn ? ['meadow', 'wardrobe', 'shop', 'wardrobe'] : [])
            .map(name => ({
                dataset: { studioView: name },
                addEventListener(event, callback) { this.click = callback; },
                setAttribute(name, value) { this[name] = value; }
            }));
        const context = {
            document: {
                querySelectorAll: selector => selector === '.studio-view' ? views : buttons,
                getElementById: id => views.find(view => view.id === id) || null
            },
            location: { search }, URLSearchParams,
            window: { dispatchEvent() {} },
            CustomEvent: class {}, Event: class {}
        };
        const script = template.slice(start, end)
            .replace("{{ ('meadow' if current_account_name else 'welcome')|tojson }}", JSON.stringify(signedIn ? 'meadow' : 'welcome'));
        vm.runInNewContext(script, context);
        return { views, buttons };
    }
    const guest = setup(false);
    assert.ok(guest.views.every(view => view.hidden));
    assert.equal(setup(false, '?view=shop').views[0].hidden, false);
    const visitor = setup(true);
    assert.equal(visitor.views.find(view => view.id === 'studio-view-meadow').hidden, false);
    visitor.buttons[3].click();
    assert.equal(visitor.views.find(view => view.id === 'studio-view-wardrobe').hidden, false);
    assert.equal(visitor.views.find(view => view.id === 'studio-view-meadow').hidden, true);
    assert.equal(setup(true, '?view=shop').views.find(view => view.id === 'studio-view-shop').hidden, false);
});

function extract(start, end) {
    const first = source.indexOf(`function ${start}(`);
    const last = source.indexOf(`function ${end}(`, first);
    assert.ok(first >= 0 && last > first);
    return source.slice(first, last).trim();
}

test('graphics quality adjusts resolution and shadows', () => {
    let ratio;
    let resized = 0;
    const context = {
        window: { devicePixelRatio: 3 },
        meadowQuality: { value: 'low' },
        meadowRenderer: { setPixelRatio(value) { ratio = value; }, shadowMap: {} },
        resize() { resized++; }
    };
    vm.runInNewContext(`${extract('applyMeadowQuality', 'render')}\napplyMeadowQuality();`, context);
    assert.equal(ratio, 1);
    assert.equal(context.meadowRenderer.shadowMap.enabled, false);
    context.meadowQuality.value = 'high';
    vm.runInNewContext('applyMeadowQuality()', context);
    assert.equal(ratio, 2);
    assert.equal(context.meadowRenderer.shadowMap.enabled, true);
    assert.equal(resized, 2);
});

test('nearby wave chooses the closest companion or gives guidance', () => {
    const entries = [
        { model: { position: { x: 3, z: 0 } } },
        { model: { position: { x: 1, z: 0 } } }
    ];
    let waved;
    const context = {
        explorer: { position: { x: 0, z: 0 } },
        meadowPets: entries,
        meadowBot: null,
        meadowStatus: {},
        wave(entry) { waved = entry; }
    };
    vm.runInNewContext(`${extract('waveNearby', 'refreshMeadow').replace(/\s*async$/, '')}\nwaveNearby();`, context);
    assert.equal(waved, entries[1]);
    context.meadowBot = { model: { position: { x: 0.5, z: 0 } } };
    vm.runInNewContext('waveNearby()', context);
    assert.equal(waved, context.meadowBot);
    context.explorer.position.x = 20;
    waved = null;
    vm.runInNewContext('waveNearby()', context);
    assert.equal(waved, null);
    assert.match(context.meadowStatus.textContent, /closer/);
});

test('walking accelerates smoothly and stops when the meadow is hidden', () => {
    const part = () => ({ rotation: {}, position: {} });
    const position = {
        copy(value) { Object.assign(this, value); },
        lerp(value, blend) {
            for (const axis of ['x', 'y', 'z']) this[axis] += (value[axis] - this[axis]) * blend;
        }
    };
    const context = {
        requestAnimationFrame() {},
        pet: { rotation: { set() {} }, userData: { bodyGroup: part(), headGroup: part(), tailGroup: part() } },
        pitch: 0, yaw: 0, zoom: 5.6, animation: 'idle',
        camera: { position: { set() {} }, lookAt() {} },
        viewport: { clientWidth: 0, clientHeight: 0 },
        renderer: { render() {} },
        meadowRenderer: { render() {} },
        meadowViewport: { clientWidth: 500, clientHeight: 300 },
        meadowLastFrame: 0,
        meadowKeys: new Set(['forward']),
        meadowPointerMoves: new Map(),
        meadowVelocity: { x: 0, z: 0 },
        meadowYaw: 0, meadowPitch: 0, meadowCameraReady: false,
        meadowSpeed: { value: '5' }, meadowDistance: { value: '7' }, meadowCameraView: { value: 'behind' },
        meadowReducedMotion: { checked: false },
        explorer: {
            position: { x: 0, y: 0, z: 10 }, rotation: {},
            userData: { leftLeg: part(), rightLeg: part(), leftArm: part(), rightArm: part() }
        },
        meadowHeight: () => 0,
        THREE: { MathUtils: { clamp: (v, min, max) => Math.max(min, Math.min(max, v)) } },
        meadowCameraTarget: { set(x, y, z) { Object.assign(this, { x, y, z }); } },
        meadowCamera: { position, lookAt() {} },
        meadowPets: [], meadowGems: [], meadowScene: {}, scene: {},
        updateLivePlayers() {}, updateMeadowGame() {}, updateMeadowBot() {}
    };
    vm.runInNewContext(extract('render', 'request').replace(/\s*async$/, ''), context);
    vm.runInNewContext('render(1000); render(1016)', context);
    assert.ok(context.explorer.position.z < 10);
    assert.ok(context.meadowVelocity.z > -5 && context.meadowVelocity.z < 0);
    context.meadowViewport.clientWidth = 0;
    vm.runInNewContext('render(1032)', context);
    assert.equal(context.meadowVelocity.z, 0);
    assert.equal(context.meadowKeys.size, 0);
    assert.equal(context.meadowCameraReady, false);
});

test('bot follows without crowding and can explore independently', () => {
    const part = () => ({ position: {}, rotation: {} });
    const bot = {
        behavior: 'follow', waveUntil: 2000, effect: { rotation: {} },
        model: {
            position: { x: 0, y: 0, z: 0 }, rotation: {},
            userData: { bodyGroup: part(), headGroup: part(), tailGroup: part() }
        }
    };
    const context = {
        meadowBot: bot, explorer: { position: { x: 10, z: 0 } },
        meadowHeight: () => 1, meadowReducedMotion: { checked: false }
    };
    vm.runInNewContext(extract('updateMeadowBot', 'wave'), context);
    vm.runInNewContext('updateMeadowBot(1, 1, 1000)', context);
    assert.equal(bot.model.position.x, 3);
    assert.equal(bot.model.position.y, 1);
    assert.equal(bot.effect.visible, true);
    vm.runInNewContext('updateMeadowBot(1, 10, 3000)', context);
    assert.equal(bot.model.position.x, 7.5);
    assert.equal(bot.effect.visible, false);
    bot.behavior = 'roam';
    context.meadowReducedMotion.checked = true;
    vm.runInNewContext('updateMeadowBot(0, 1, 3000)', context);
    assert.equal(bot.model.position.x, 8);
    assert.equal(bot.model.userData.tailGroup.rotation.y, 0);
});

test('in-game bot dialog shares settings and returns them when closed', () => {
    const nodes = {};
    for (const id of ['meadow-bot-dialog', 'meadow-bot-settings', 'meadow-open-bot', 'meadow-bot-create', 'meadow-bot-remove',
        'meadow-bot-dialog-content', 'meadow-bot-home', 'meadow-bot-go-to-game', 'meadow-help-dialog', 'meadow-open-help']) {
        nodes[id] = {
            listeners: {},
            addEventListener(type, callback) { this.listeners[type] = callback; },
            appendChild(child) { child.parent = id; }
        };
    }
    const dialog = nodes['meadow-bot-dialog'];
    dialog.showModal = () => { dialog.open = true; };
    dialog.close = () => { dialog.open = false; dialog.listeners.close(); };
    const context = {
        document: { getElementById: id => nodes[id] },
        meadowKeys: new Set(['forward']), meadowPointerMoves: new Map([[1, 'forward']]),
        meadowVelocity: { x: 2, z: 2 }, meadowStatus: {},
        createMeadowBot: () => true, removeMeadowBot() {}
    };
    const start = source.indexOf("    const botDialog = document.getElementById('meadow-bot-dialog');");
    const end = source.indexOf("    document.getElementById('meadow-game-stars')", start);
    assert.ok(start >= 0 && end > start);
    vm.runInNewContext(source.slice(start, end), context);
    nodes['meadow-open-bot'].listeners.click();
    assert.equal(nodes['meadow-bot-settings'].parent, 'meadow-bot-dialog-content');
    assert.equal(dialog.open, true);
    assert.equal(context.meadowKeys.size, 0);
    assert.equal(context.meadowPointerMoves.size, 0);
    assert.equal(context.meadowVelocity.x, 0);
    nodes['meadow-bot-create'].listeners.click();
    assert.equal(dialog.open, false);
    assert.equal(nodes['meadow-bot-settings'].parent, 'meadow-bot-home');
    nodes['meadow-open-bot'].listeners.click();
    context.createMeadowBot = () => false;
    nodes['meadow-bot-create'].listeners.click();
    assert.equal(dialog.open, true);
    let prevented = false;
    nodes['meadow-bot-go-to-game'].listeners.click({ preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(nodes['meadow-bot-settings'].parent, 'meadow-bot-home');
    nodes['meadow-open-bot'].listeners.click();
    dialog.listeners.keydown({ key: 'Escape', preventDefault() {} });
    assert.equal(dialog.open, false);
    assert.equal(nodes['meadow-bot-settings'].parent, 'meadow-bot-home');
    dialog.showModal = undefined;
    nodes['meadow-open-bot'].listeners.click();
    assert.match(context.meadowStatus.textContent, /above the meadow/);
});

test('meadow games require checkpoints in order and end when time runs out', () => {
    const rewards = [];
    const nodes = {
        'meadow-game-clock': {}, 'meadow-game-status': {}, 'meadow-game-stop': {}, 'meadow-fullscreen-stop': {}
    };
    class Mesh {
        constructor() { this.position = { set(x, y, z) { Object.assign(this, { x, y, z }); } }; this.rotation = {}; this.visible = true; }
    }
    const context = {
        window: { submitLeaderboardScore(score, key) { rewards.push([score, key]); } },
        document: { getElementById: id => nodes[id] },
        meadowScene: { add() {}, remove() {} },
        explorer: { position: { x: 9, z: -7 } },
        meadowHeight: () => 0,
        meadowReducedMotion: { checked: false },
        meadowGame: null,
        performance: { now: () => 1000 },
        THREE: { Mesh, OctahedronGeometry: class {}, MeshBasicMaterial: class {} },
        dispose() {}
    };
    vm.runInNewContext(extract('stopMeadowGame', 'wave'), context);
    vm.runInNewContext("startMeadowGame('dash'); updateMeadowGame(2000)", context);
    assert.equal(context.meadowGame.found, 0);
    assert.equal(nodes['meadow-fullscreen-stop'].disabled, false);
    context.explorer.position = { x: -6, z: 0 };
    vm.runInNewContext('updateMeadowGame(3000)', context);
    assert.equal(context.meadowGame.found, 1);
    context.explorer.position = { x: 9, z: -7 };
    vm.runInNewContext('updateMeadowGame(4000)', context);
    context.explorer.position = { x: 0, z: -16 };
    vm.runInNewContext('updateMeadowGame(5000)', context);
    assert.equal(context.meadowGame, null);
    assert.equal(nodes['meadow-fullscreen-stop'].disabled, true);
    assert.match(nodes['meadow-game-status'].textContent, /finished/);
    assert.deepEqual(rewards, [[1, 'pet-meadow-dash']]);
    vm.runInNewContext("startMeadowGame('stars'); updateMeadowGame(61000)", context);
    assert.equal(context.meadowGame, null);
    assert.match(nodes['meadow-game-status'].textContent, /Time is up/);
    assert.equal(rewards.length, 1);
});
