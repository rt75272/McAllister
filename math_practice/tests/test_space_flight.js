const test = require('node:test');
const assert = require('node:assert/strict');
const createSpaceFlight = require('../static/js/space/flight_physics.js');

class Vector3 {
    constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
    clone() { return new Vector3(this.x, this.y, this.z); }
    applyAxisAngle(axis, angle) {
        const x = this.x * Math.cos(angle) + this.z * Math.sin(angle);
        this.z = -this.x * Math.sin(angle) + this.z * Math.cos(angle);
        this.x = x;
        return this;
    }
    addScaledVector(other, scale) {
        this.x += other.x * scale;
        this.y += other.y * scale;
        this.z += other.z * scale;
        return this;
    }
    multiplyScalar(scale) {
        this.x *= scale;
        this.y *= scale;
        this.z *= scale;
        return this;
    }
}

const controls = { left: false, right: false, forward: false, back: false, rise: false, descend: false };

test('flight applies thrust, vertical movement, and coasting drag', () => {
    const flight = createSpaceFlight({ Vector3 });
    const velocity = new Vector3();
    flight.manual(velocity, 0, { ...controls, forward: true, rise: true }, 1);
    assert.ok(Math.abs(velocity.z + 0.018 * 0.98) < 1e-12);
    assert.ok(Math.abs(velocity.y - 0.018 * 0.98) < 1e-12);
    const previous = velocity.z;
    flight.manual(velocity, 0, controls, 2);
    assert.ok(Math.abs(velocity.z - previous * 0.94 ** 2) < 1e-12);
});

test('steering turns existing momentum and reverse thrust follows the new heading', () => {
    const flight = createSpaceFlight({ Vector3 });
    const velocity = new Vector3(0, 0, -0.3);
    const yaw = flight.manual(velocity, 0, { ...controls, left: true }, 1);
    assert.equal(yaw, flight.rotationSpeed);
    assert.ok(velocity.x < 0);
    const reverse = new Vector3();
    flight.manual(reverse, Math.PI / 2, { ...controls, back: true }, 1);
    assert.ok(reverse.x > 0);
    assert.ok(Math.abs(reverse.x - 0.009 * 0.98) < 1e-12);
});
