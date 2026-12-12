const test = require('node:test');
const assert = require('node:assert/strict');
const createSpaceVisuals = require('../static/js/space/space_visuals.js');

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
