const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class Vector {
    constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
    copy(v) { return this.set(v.x, v.y, v.z); }
    set(x, y, z) { Object.assign(this, { x, y, z }); return this; }
    subVectors(a, b) { return this.set(a.x - b.x, a.y - b.y, a.z - b.z); }
    addScaledVector(v, s) { return this.set(this.x + v.x * s, this.y + v.y * s, this.z + v.z * s); }
    multiplyScalar(s) { return this.set(this.x * s, this.y * s, this.z * s); }
    dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
    lengthSq() { return this.dot(this); }
    normalize() { return this.multiplyScalar(1 / Math.sqrt(this.lengthSq())); }
}

const source = fs.readFileSync(path.join(__dirname, '../templates/quest_map.html'), 'utf8');
const start = source.indexOf('function advanceDisplacedAsteroid(');
const end = source.indexOf('// Initialize points tally', start);
assert.ok(start >= 0 && end > start);
const { disruptAsteroid, advanceDisplacedAsteroid, updatePlanetAsteroids } = vm.runInNewContext(
    `${source.slice(start, end)}; ({ disruptAsteroid, advanceDisplacedAsteroid, updatePlanetAsteroids })`,
    {
        THREE: { MathUtils: { clamp: (n, min, max) => Math.max(min, Math.min(max, n)) } },
        collisionPath: new Vector(), collisionOffset: new Vector(), collisionNormal: new Vector(),
        asteroidTransform: {
            position: new Vector(), rotation: { set() {} }, scale: { setScalar() {} }, updateMatrix() {}
        }
    }
);

function asteroid(x, y, z) {
    return { position: new Vector(x, y, z), velocity: new Vector(), scale: 1, contacts: new Set(), displaced: false };
}

test('a moving ship sweeps into an asteroid and sends it forward only once per contact', () => {
    const rock = asteroid(0, 0, 0);
    const start = new Vector(-2, 0, 0);
    const end = new Vector(2, 0, 0);
    const velocity = new Vector(0.5, 0, 0);
    disruptAsteroid(rock, start, end, velocity, 0.8);
    assert.equal(rock.displaced, true);
    assert.ok(rock.velocity.x > 0.5);
    const initialSpeed = rock.velocity.x;
    disruptAsteroid(rock, start, end, velocity, 0.8);
    assert.equal(rock.velocity.x, initialSpeed);
    advanceDisplacedAsteroid(rock, 1);
    assert.ok(rock.position.x > 0);
    assert.ok(rock.velocity.x < initialSpeed);
    disruptAsteroid(rock, new Vector(5, 0, 0), new Vector(6, 0, 0), velocity, 0.8);
    assert.equal(rock.contacts.has('player'), false);
    disruptAsteroid(rock, start, end, velocity, 0.8);
    assert.ok(rock.velocity.x > initialSpeed);
});

test('a planet ring asteroid follows its planet until hit, then flies independently', () => {
    const rock = Object.assign(asteroid(0, 0, 0), {
        angle: 0, orbitRadius: 3, yOffset: 0, rotationX: 0, rotationY: 0, spinX: 0, spinY: 0
    });
    const field = { instanceMatrix: { needsUpdate: false }, setMatrixAt() {} };
    const planet = { asteroidField: field, asteroidMeshes: [rock] };
    updatePlanetAsteroids(planet, 10, 0, 1);
    assert.ok(rock.position.x > 12.9);
    assert.equal(field.instanceMatrix.needsUpdate, true);
    const original = new Vector().copy(rock.position);
    disruptAsteroid(rock, new Vector(original.x - 2, 0, original.z), new Vector(original.x + 2, 0, original.z), new Vector(0.5, 0, 0), 0.8);
    assert.equal(rock.displaced, true);
    updatePlanetAsteroids(planet, 100, 0, 1);
    assert.ok(rock.position.x > original.x && rock.position.x < 15);
});

test('near misses and stationary ships do not displace asteroids', () => {
    const rock = asteroid(0, 2, 0);
    disruptAsteroid(rock, new Vector(-2, 0, 0), new Vector(2, 0, 0), new Vector(0.5, 0, 0), 0.8);
    assert.equal(rock.displaced, false);
    rock.position.set(0, 0, 0);
    disruptAsteroid(rock, new Vector(), new Vector(), new Vector(), 0.8);
    assert.equal(rock.displaced, false);
});

test('computer ships move asteroids without resetting other ships’ collision contacts', () => {
    const rock = asteroid(0, 0, 0);
    const start = new Vector(-2, 0, 0);
    const end = new Vector(2, 0, 0);
    const velocity = new Vector(0.01, 0, 0);
    disruptAsteroid(rock, start, end, velocity, 1.1, 0, 0.002);
    assert.equal(rock.displaced, true);
    const firstImpact = rock.velocity.x;
    disruptAsteroid(rock, new Vector(5, 0, 0), new Vector(6, 0, 0), velocity, 1.1, 1, 0.002);
    disruptAsteroid(rock, start, end, velocity, 1.1, 0, 0.002);
    assert.equal(rock.velocity.x, firstImpact);
    disruptAsteroid(rock, start, end, velocity, 1.1, 1, 0.002);
    assert.ok(rock.velocity.x > firstImpact);
});
