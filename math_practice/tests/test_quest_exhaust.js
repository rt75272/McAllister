const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const createSpaceVisuals = require('../static/js/space/space_visuals.js');
const { orbit } = require('../static/js/space/comet.js');

test('engine flame follows forward thrust and ship size', () => {
    const update = createSpaceVisuals({}).updateExhaust;
    const exhaust = {
        visible: false,
        position: { z: 0 },
        scale: { set(x, y, z) { Object.assign(this, { x, y, z }); } }
    };

    update(exhaust, 1.4, true, 0, true);
    assert.equal(exhaust.visible, true);
    assert.equal(exhaust.position.z, 0.8 * 1.4);
    assert.deepEqual(exhaust.scale, { set: exhaust.scale.set, x: 1.4, y: 1.4, z: 1.4 });
    update(exhaust, 1, true, 0, false);
    assert.ok(exhaust.scale.z < exhaust.scale.x);
    update(exhaust, 1, false, 0, false);
    assert.equal(exhaust.visible, false);
});

test('sunlight reaches outer planets from the center with only dim ambient fill', () => {
    class Light {
        constructor(color, intensity, distance) {
            Object.assign(this, { color, intensity, distance, position: { x: 0, y: 0, z: 0 } });
        }
    }
    const [ambient, sun] = createSpaceVisuals({ AmbientLight: Light, PointLight: Light }).sunlight();
    assert.deepEqual(sun.position, { x: 0, y: 0, z: 0 });
    assert.equal(sun.distance, 0);
    assert.ok(sun.intensity > ambient.intensity);
});

test('larger suns leave the closest planets and comet orbit clear', () => {
    const quest = fs.readFileSync(path.join(__dirname, '../templates/quest_map.html'), 'utf8');
    const questData = quest.slice(quest.indexOf('const allPlanetsData = ['), quest.indexOf('const spaceJunkData = ['))
        .replace("{{ url_for('semester_one_planet_six') }}", '/semester-1/planet-6');
    const planets = vm.runInNewContext(`${questData}\nallPlanetsData`);
    const sun = planets.find(planet => planet.isSun);
    const nearest = planets.find(planet => planet.id === 1);
    assert.ok(sun.size > 3.5 && sun.size < nearest.radius - nearest.size);
    assert.ok(sun.size + 2.5 < 14, 'the ship starts outside the landing zone');

    const solar = fs.readFileSync(path.join(__dirname, '../templates/solar_flight.html'), 'utf8');
    const bodies = vm.runInNewContext(solar.slice(solar.indexOf('const bodies=['), solar.indexOf('const scene =')) + '\nbodies');
    assert.ok(bodies[0][6] > 4.4 && bodies[0][6] < bodies[1][5] - bodies[1][6]);
    assert.ok(Math.max(sun.size, bodies[0][6]) < orbit(0).distance);
});

test('background stars twinkle independently and become steady with reduced motion', () => {
    class BufferAttribute {
        constructor(array, itemSize) { Object.assign(this, { array, itemSize, needsUpdate: false }); }
        setUsage(usage) { this.usage = usage; return this; }
        setXYZ(index, x, y, z) { this.array.set([x, y, z], index * 3); }
    }
    class BufferGeometry {
        constructor() { this.attributes = {}; }
        setAttribute(name, attribute) { this.attributes[name] = attribute; }
    }
    class Points {
        constructor(geometry, material) { Object.assign(this, { geometry, material }); }
    }
    class PointsMaterial { constructor(options) { Object.assign(this, options); } }
    const THREE = { BufferAttribute, BufferGeometry, Points, PointsMaterial, DynamicDrawUsage: 1 };
    const stars = createSpaceVisuals(THREE).starfield();
    const positions = stars.points.geometry.attributes.position.array.slice();
    const brightness = stars.points.geometry.attributes.color;

    stars.update(0, true);
    assert.equal(brightness.needsUpdate, false);
    assert.ok(brightness.array.every(value => value === 1));
    stars.update(0, false);
    const initial = brightness.array.slice();
    stars.update(1000, false);
    assert.ok(brightness.array[0] - initial[0] > 0.3);
    assert.notEqual(brightness.array[0], brightness.array[3]);
    assert.ok(brightness.array.every(value => value >= 0.15 - 1e-6 && value <= 1));
    assert.deepEqual(stars.points.geometry.attributes.position.array, positions);
    assert.equal(stars.points.material.vertexColors, true);
    assert.equal(stars.points.material.fog, false);

    stars.update(Math.PI * 1.5 / 0.0012, false);
    assert.ok(brightness.array[0] < 0.16);

    stars.update(2000, true);
    assert.ok(brightness.array.every(value => value === 1));
    brightness.needsUpdate = false;
    stars.update(3000, true);
    assert.equal(brightness.needsUpdate, false);
    stars.update(4000, false);
    assert.ok(brightness.array.some(value => value < 1));
});
