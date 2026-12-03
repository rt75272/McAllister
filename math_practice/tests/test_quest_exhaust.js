const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('engine flame follows forward thrust and ship size', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/quest_map.html'), 'utf8');
    const start = template.indexOf('function updateShipExhaust(');
    const end = template.indexOf('function advanceDisplacedAsteroid(', start);
    assert.ok(start >= 0 && end > start);
    const update = vm.runInNewContext(`(${template.slice(start, end).trim()})`);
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
