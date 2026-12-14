const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('semester planets stay on the correct side of the belt and keep their destinations', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/quest_map.html'), 'utf8');
    const start = template.indexOf('const allPlanetsData = [');
    const end = template.indexOf('const spaceJunkData = [', start);
    assert.ok(start >= 0 && end > start);
    const script = template.slice(start, end)
        .replace("{{ url_for('semester_one_planet_six') }}", '/semester-1/planet-6');
    const planets = vm.runInNewContext(`${script}\nallPlanetsData`);
    const byId = (id) => planets.find((planet) => planet.id === id);
    const newPlanet = byId(26);

    assert.equal(newPlanet.specialRoute, '/semester-1/planet-6');
    assert.match(newPlanet.unitLabel, /Semester 1 - Planet 6: Unit 6/);
    assert.ok(byId(5).radius + byId(5).size < newPlanet.radius - 1.21);
    assert.ok(newPlanet.radius + 1.21 < 28 - 0.8 - 0.24 * 1.55);
    for (let id = 6; id <= 10; id++) {
        const planet = byId(id);
        assert.equal(planet.unitLabel, `Semester 2 - Planet ${id - 5}: Unit ${id - 5}`);
        assert.equal(planet.specialRoute, undefined);
        assert.ok(planet.radius - planet.size > 28 + 0.8 + 0.24 * 1.55);
    }
    assert.equal(byId(23).specialRoute, '/planet-polus');
    assert.equal(byId(23).radius, 202);
    assert.equal(byId(27).specialRoute, '/dnd-planet');
    assert.equal(byId(27).volcanic, true);
});

test('final boss has a reachable map destination', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/quest_map.html'), 'utf8');
    const start = template.indexOf('const allPlanetsData = [');
    const end = template.indexOf('const spaceJunkData = [', start);
    const script = template.slice(start, end).replace("{{ url_for('semester_one_planet_six') }}", '/semester-1/planet-6');
    const planets = vm.runInNewContext(`${script}\nallPlanetsData`);
    const boss = planets.find((planet) => planet.id === 29);
    assert.equal(boss.specialRoute, '/final-boss-planet');
    assert.ok(boss.radius > planets.find((planet) => planet.id === 28).radius);
});

test('Fable Quest is no longer a planet and other orbit slots stay unchanged', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/quest_map.html'), 'utf8');
    const start = template.indexOf('const allPlanetsData = [');
    const end = template.indexOf('const spaceJunkData = [', start);
    const script = template.slice(start, end).replace("{{ url_for('semester_one_planet_six') }}", '/semester-1/planet-6');
    const planets = vm.runInNewContext(`${script}\nallPlanetsData`);
    assert.equal(planets.some((planet) => planet.id === 25 || planet.specialRoute === '/fable-quest'), false);
    assert.match(template, /const originalOrbitCount = 25;/);
    assert.deepEqual(Array.from(planets.filter((planet) => planet.specialRoute === '/pet-planet-meadow-builder.html'), (planet) => planet.id), [11]);
    assert.equal(planets.some((planet) => planet.id === 22), false);
    for (const [index, planet] of planets.entries()) {
        if (planet.volcanic) continue;
        const oldSlot = planet.id === 20 ? 24 : planet.id === 26 ? 25 : planet.id === 23 ? 21 : planet.id === 24 ? 22 : index;
        assert.equal(planet.orbitSlot ?? index, oldSlot);
    }
});

test('arrow flight works from buttons but leaves editing and dialogs alone', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/quest_map.html'), 'utf8');
    const start = template.indexOf('function handleFlightArrowKey(');
    const end = template.indexOf('function touchFlightActive(', start);
    assert.ok(start >= 0 && end > start);
    class Element {
        constructor(editable = false, input = false) { this.isContentEditable = editable; this.input = input; }
        closest() { return this.input ? this : null; }
    }
    const keys = {};
    const state = { dialog: false, quiz: null };
    const context = {
        Element, keys, flightArrowKeys: new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']),
        document: { querySelector: () => state.dialog },
        get activeJunkQuiz() { return state.quiz; }
    };
    const handle = vm.runInNewContext(`${template.slice(start, end)}; handleFlightArrowKey`, context);
    const press = (key, target, modifiers = {}) => {
        const event = { key, target, ...modifiers, prevented: false, preventDefault() { this.prevented = true; } };
        handle(event);
        return event.prevented;
    };
    assert.equal(press('ArrowUp', new Element()), true);
    assert.equal(keys.arrowup, true);
    assert.equal(press('ArrowLeft', new Element(false, true)), false);
    assert.equal(press('ArrowRight', new Element(true)), false);
    assert.equal(press('ArrowDown', new Element(), { altKey: true }), false);
    state.dialog = true;
    assert.equal(press('ArrowLeft', new Element()), false);
    state.dialog = false;
    state.quiz = {};
    assert.equal(press('ArrowLeft', new Element()), false);
    assert.equal(keys.arrowleft, undefined);
});

test('volcanic destination hover shows and hides its description', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/quest_map.html'), 'utf8');
    const start = template.indexOf('function updateVolcanicHover()');
    const end = template.indexOf('function onWindowResize()', start);
    assert.ok(start >= 0 && end > start);
    const canvas = {};
    const preview = { hidden: true, style: {}, getBoundingClientRect: () => ({ width: 300, height: 100 }) };
    const sphere = { center: { copy() {} } };
    const planet = { data: { volcanic: true, name: 'D&D Planet', description: 'Fantasy adventures', size: 2 }, position: {} };
    let hit = true;
    const context = {
        planets: [planet], volcanicPointer: { x: 790, y: 590 }, renderer: { domElement: canvas },
        document: { getElementById: () => preview, elementFromPoint: () => canvas },
        window: { innerWidth: 800, innerHeight: 600 }, mouse: { set() {} }, camera: {},
        raycaster: { setFromCamera() {}, ray: { intersectSphere: () => hit } },
        planetRaySphere: sphere, planetRayHit: {}
    };
    const update = vm.runInNewContext(`${template.slice(start, end)}; updateVolcanicHover`, context);
    update();
    assert.equal(preview.hidden, false);
    assert.match(preview.textContent, /D&D Planet: Fantasy adventures/);
    assert.equal(preview.style.left, '488px');
    assert.equal(preview.style.top, '488px');
    hit = false;
    update();
    assert.equal(preview.hidden, true);
});

test('visible planet titles do not require a scan and include partially visible planets', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/quest_map.html'), 'utf8');
    const start = template.indexOf('function positionPlanetLabel(');
    const end = template.indexOf('function setupPlanetDirectory()', start);
    assert.ok(start >= 0 && end > start);
    const makePlanet = (id, x, y) => ({
        data: { id, size: 1 }, position: { x, y, z: 0 },
        label: { hidden: true, style: {} }, labelWidth: 100, labelHeight: 40
    });
    const planets = [makePlanet(1, -4, 0), makePlanet(2, 5, 9), makePlanet(3, 20, 0), makePlanet(4, 10, 0)];
    const projection = {
        copy(position) { Object.assign(this, position); return this; },
        project() { this.x /= 10; this.y /= 10; return this; }
    };
    const sphere = { center: { copy(position) { Object.assign(this, position); } } };
    const { updatePlanetLabels: update, positionPlanetLabel } = vm.runInNewContext(
        `${template.slice(start, end)}; ({ updatePlanetLabels, positionPlanetLabel })`, {
        planets, trackedPlanetId: null, labelProjection: projection, labelSphere: sphere, planetScanRange: 15,
        ship: { position: { distanceToSquared: (position) => position.x ** 2 + position.y ** 2 + position.z ** 2 } },
        labelFrustum: { intersectsSphere: (value) => value.center.x !== 10 }, labelObstacles: [],
        camera: {}, window: { innerWidth: 1000, innerHeight: 800 }
    });
    update();
    assert.equal(planets[0].label.hidden, false);
    assert.equal(planets[1].label.hidden, false);
    assert.equal(planets[1].label.style.top, '40px');
    assert.equal(planets[2].label.hidden, true);
    assert.equal(planets[3].label.hidden, true);
    const box = positionPlanetLabel(500, 40, 100, 40, [{ left: 480, top: 0, right: 600, bottom: 50 }], 1000, 800);
    assert.ok(box.right <= 480 || box.top >= 50);
});

test('destination search and flight directions use semester labels and ship heading', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/quest_map.html'), 'utf8');
    const dataStart = template.indexOf('const allPlanetsData = [');
    const dataEnd = template.indexOf('const spaceJunkData = [', dataStart);
    const helperStart = template.indexOf('function destinationGroup(');
    const helperEnd = template.indexOf('function updateFlightGuide(', helperStart);
    assert.ok(dataStart >= 0 && dataEnd > dataStart && helperStart >= 0 && helperEnd > helperStart);
    const data = template.slice(dataStart, dataEnd).replace("{{ url_for('semester_one_planet_six') }}", '/semester-1/planet-6');
    const { planets, destinationGroup, destinationMatches, parseDestinationQuery, flightBearing, flightGuidance, scanNearbyPlanets, autopilotCommand } = vm.runInNewContext(
        `${data}\n${template.slice(helperStart, helperEnd)}\n({ planets: allPlanetsData, destinationGroup, destinationMatches, parseDestinationQuery, flightBearing, flightGuidance, scanNearbyPlanets, autopilotCommand })`
    );
    const matches = (planet, query) => destinationMatches(planet, parseDestinationQuery(query));
    const equations = planets.find((planet) => planet.id === 26);
    assert.equal(destinationGroup(equations), 'Semester 1');
    assert.equal(matches(equations, 'semester 1 inequalities'), true);
    assert.equal(matches(equations, 'semester 2 inequalities'), false);
    assert.equal(matches(planets.find((planet) => planet.id === 23), 'polus'), true);
    assert.deepEqual(Array.from(planets.filter((planet) => matches(planet, 'd&d')), (planet) => planet.id), [27]);
    assert.deepEqual(Array.from(planets.filter((planet) => matches(planet, 'fable quest')), (planet) => planet.id), [27]);
    assert.equal(matches(planets.find((planet) => planet.id === 27), 'dnd'), true);
    assert.equal(matches(planets.find((planet) => planet.id === 27), 'dungeons dragons'), true);
    assert.ok(planets.every((planet) => typeof planet.description === 'string' && planet.description.trim().length > 0));
    assert.equal(matches(equations, 'song studio'), true);
    assert.equal(matches(planets.find((planet) => planet.id === 12), 'recipes'), true);
    assert.equal(matches(planets.find((planet) => planet.id === 15), 'beetle'), true);
    assert.equal(matches(equations, 'songs for inequalities in semester 1'), true);
    assert.equal(matches(equations, '"song studio" -fractions'), true);
    assert.equal(matches(equations, '"studio song"'), false);
    assert.equal(matches(equations, 'fractions OR "song studio"'), true);
    assert.equal(matches(equations, 'fractions OR "song studio" -inequality'), false);
    assert.equal(matches(equations, 'sóng'), true);
    assert.match(parseDestinationQuery('fractions OR').error, /both sides/);
    assert.match(parseDestinationQuery('"song studio').error, /quotation/);
    const ship = { x: 0, y: 0, z: 0 };
    assert.match(flightGuidance(ship, 0, { x: 0, y: 0, z: -10 }, 3), /straight ahead/);
    assert.match(flightGuidance(ship, 0, { x: -10, y: 0, z: 0 }, 3), /Turn left/);
    assert.match(flightGuidance(ship, 0, { x: 10, y: 0, z: 0 }, 3), /Turn right/);
    assert.match(flightGuidance(ship, 0, { x: 0, y: -8, z: 0 }, 3), /Descend/);
    assert.match(flightGuidance(ship, 0, { x: 0, y: 0, z: -2 }, 3), /In range/);
    assert.ok(flightBearing(ship, 0, { x: -10, z: 0 }) > 0);
    assert.ok(flightBearing(ship, 0, { x: 10, z: 0 }) < 0);
    assert.ok(Math.abs(flightBearing(ship, Math.PI / 2, { x: -10, z: 0 })) < 0.001);
    assert.match(flightGuidance(ship, 0, { x: -10, y: 0, z: 0 }, 3), /A \/ Left/);
    const scanRangeMatch = template.match(/const planetScanRange = (\d+);/);
    assert.ok(scanRangeMatch);
    const scanRange = Number(scanRangeMatch[1]);
    assert.equal(scanRange, 15);
    const scanTargets = [
        { data: { id: 'outside' }, position: { x: 0, y: 0, z: 15.1 } },
        { data: { id: 'boundary' }, position: { x: 9, y: 12, z: 0 } },
        { data: { id: 'close' }, position: { x: 3, y: 4, z: 0 } }
    ];
    const scan = scanNearbyPlanets(ship, scanTargets, scanRange);
    assert.deepEqual(Array.from(scan, (result) => [result.data.id, result.distance]), [['close', 5], ['boundary', 15]]);
    assert.equal(scanNearbyPlanets({ x: 1000, y: 0, z: 0 }, scanTargets, scanRange).length, 0);
    scanTargets[0].position.z = 1;
    assert.equal(scanNearbyPlanets(ship, scanTargets, scanRange)[0].data.id, 'outside');
    const position = { x: 0, y: 10, z: 14 };
    const velocity = { x: 0, y: 0, z: 0 };
    let arrived = false;
    for (let frame = 0; frame < 1000; frame++) {
        const target = { x: 22 * Math.cos(frame * 0.0007), y: 0, z: 22 * Math.sin(frame * 0.0007) };
        const command = autopilotCommand(position, 0, target, 3.7, 0.6);
        assert.ok(Math.hypot(command.x, command.y, command.z) <= 0.600001);
        for (const axis of ['x', 'y', 'z']) {
            velocity[axis] += (command[axis] - velocity[axis]) * 0.2;
            position[axis] += velocity[axis];
        }
        if (command.arrived) arrived = true;
        if (frame > 500) assert.ok(Math.hypot(position.x - target.x, position.y - target.y, position.z - target.z) < 3.7);
    }
    assert.equal(arrived, true);
});
