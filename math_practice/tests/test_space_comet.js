const test = require('node:test');
const assert = require('node:assert/strict');
const { orbit, create } = require('../static/js/space/comet.js');

function separation(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

test('comet follows a closed eccentric orbit centered on the Sun as a focus', () => {
    const near = orbit(0);
    const far = orbit(Math.PI);
    assert.ok(Math.abs(near.distance - 32 * (1 - 0.78)) < 1e-10);
    assert.ok(Math.abs(far.distance - 32 * (1 + 0.78)) < 1e-10);
    assert.ok(separation(orbit(0.7), orbit(0.7 + 2 * Math.PI)) < 1e-10);
    assert.ok(separation(orbit(-0.2), orbit(2 * Math.PI - 0.2)) < 1e-10);
});

test('comet travels faster near the Sun than at the far end of its orbit', () => {
    const step = 0.01;
    const nearTravel = separation(orbit(-step), orbit(step));
    const farTravel = separation(orbit(Math.PI - step), orbit(Math.PI + step));
    assert.ok(nearTravel > farTravel * 5);
});

test('comet starts beyond the outer planets, approaches the Sun, and grows soft tails', () => {
    class Vector3 {
        constructor(x = 0, y = 0, z = 0) { this.set(x, y, z); }
        set(x, y, z) { Object.assign(this, { x, y, z }); return this; }
        normalize() {
            const length = Math.hypot(this.x, this.y, this.z);
            return this.set(this.x / length, this.y / length, this.z / length);
        }
        negate() { return this.set(-this.x, -this.y, -this.z); }
    }
    class Object3D {
        constructor() {
            this.children = [];
            this.position = new Vector3();
            this.scale = { setScalar(value) { this.value = value; } };
        }
        add(child) { this.children.push(child); }
    }
    class BufferAttribute {
        constructor(array, itemSize) { Object.assign(this, { array, itemSize, count: array.length / itemSize }); }
        setXYZ(i, x, y, z) { this.array.set([x, y, z], i * 3); }
    }
    class BufferGeometry {
        constructor() { this.attributes = {}; }
        setAttribute(name, attribute) { this.attributes[name] = attribute; }
    }
    class Points extends Object3D {
        constructor(geometry, material) { super(); Object.assign(this, { geometry, material }); }
    }
    class Material { constructor(options) { Object.assign(this, options); } }
    const THREE = {
        Group: Object3D, Mesh: Object3D, Sprite: Object3D, Points, Vector3, BufferGeometry, BufferAttribute,
        SphereGeometry: class {}, MeshStandardMaterial: Material, SpriteMaterial: Material,
        PointsMaterial: Material, CanvasTexture: class {}, AdditiveBlending: 1
    };
    const originalDocument = global.document;
    global.document = {
        createElement() {
            return { getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) };
        }
    };
    try {
        const scene = new Object3D();
        const comet = create(THREE, scene);
        const group = scene.children[0];
        const tails = group.children.filter(child => child instanceof Points);
        const distance = () => Math.hypot(group.position.x, group.position.y, group.position.z);
        const start = distance();
        const farOpacity = tails[0].material.opacity;
        const farSize = Math.hypot(...tails[0].geometry.attributes.position.array.slice(-3));
        assert.ok(start > 43, `initial distance ${start} should exceed Neptune's orbit`);
        comet.update(10);
        assert.ok(distance() < start);
        comet.update(25);
        assert.ok(distance() < 8);
        for (const tail of tails) {
            const positions = tail.geometry.attributes.position.array;
            const colors = tail.geometry.attributes.color.array;
            const end = positions.slice(-3);
            const outwardDot = end[0] * group.position.x + end[1] * group.position.y + end[2] * group.position.z;
            assert.ok(tail.material.map, 'tail particles use a soft texture');
            assert.ok(tail.material.opacity > farOpacity);
            assert.ok(Math.hypot(...end) > farSize * 2);
            assert.ok(outwardDot > 0, 'tail points away from the Sun');
            assert.ok(colors[0] > colors.at(-1), 'tail fades at its tip');
        }
        let previousDistance = distance();
        let previousLengths = tails.map(tail => {
            const end = tail.geometry.attributes.position.array.slice(-3);
            return (end[0] * group.position.x + end[1] * group.position.y + end[2] * group.position.z) / distance();
        });
        for (let step = 0; step < 150; step += 1) {
            comet.update(1);
            const currentDistance = distance();
            tails.forEach((tail, index) => {
                const positions = tail.geometry.attributes.position.array;
                for (let i = 3; i < positions.length; i += 3) {
                    const dot = positions[i] * group.position.x + positions[i + 1] * group.position.y + positions[i + 2] * group.position.z;
                    assert.ok(dot > 0, 'every tail particle points away from the Sun throughout the orbit');
                }
                const end = positions.slice(-3);
                const length = (end[0] * group.position.x + end[1] * group.position.y + end[2] * group.position.z) / currentDistance;
                if (Math.abs(currentDistance - previousDistance) > 1e-5) {
                    assert.ok((length - previousLengths[index]) * (currentDistance - previousDistance) < 0,
                        'tail length increases as distance decreases and vice versa');
                }
                previousLengths[index] = length;
            });
            previousDistance = currentDistance;
        }
    } finally {
        global.document = originalDocument;
    }
});
