const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('volcanic planet builds a fractured high-resolution crust over animated magma', () => {
    class Vector3 {
        constructor(x = 0, y = 0, z = 0) { Object.assign(this, { x, y, z }); }
        normalize() { const n = Math.hypot(this.x, this.y, this.z); return this.multiplyScalar(1 / n); }
        multiplyScalar(n) { this.x *= n; this.y *= n; this.z *= n; return this; }
        dot(v) { return this.x * v.x + this.y * v.y + this.z * v.z; }
        fromBufferAttribute(a, i) { [this.x, this.y, this.z] = a.values[i]; return this; }
        copy(v) { return Object.assign(this, v); }
    }
    class Attribute {
        constructor(values) { this.values = values; this.count = values.length; }
        setXYZ(i, x, y, z) { this.values[i] = [x, y, z]; }
    }
    class Geometry {
        constructor(radius, width, height) {
            this.parameters = { radius, width, height };
            const values = [];
            for (let y = 0; y <= height; y++) {
                for (let x = 0; x <= width; x++) {
                    const theta = Math.PI * y / height, phi = 2 * Math.PI * x / width;
                    values.push([radius * Math.sin(theta) * Math.cos(phi), radius * Math.cos(theta), radius * Math.sin(theta) * Math.sin(phi)]);
                }
            }
            this.attributes = { position: new Attribute(values) };
        }
        computeVertexNormals() { this.normalsComputed = true; }
        setAttribute(name, value) { this.attributes ||= {}; this.attributes[name] = value; }
    }
    class Object3D {
        constructor(geometry, material) {
            this.geometry = geometry; this.material = material; this.children = [];
            this.position = new Vector3(); this.rotation = {}; this.quaternion = { setFromUnitVectors() {} };
            this.userData = {};
        }
        add(...children) { this.children.push(...children); }
    }
    class Material { constructor(options) { Object.assign(this, options); } }
    const THREE = {
        Vector3, Group: Object3D, Mesh: Object3D, Points: Object3D, PointLight: Object3D,
        SphereGeometry: Geometry, CircleGeometry: class {}, BufferGeometry: class {
            constructor() { this.attributes = {}; }
            setAttribute(name, value) { this.attributes[name] = value; }
        },
        Float32BufferAttribute: class { constructor(values) { this.values = values; this.count = values.length / 3; } },
        ShaderMaterial: Material, MeshStandardMaterial: Material, PointsMaterial: Material,
        CanvasTexture: class { constructor(canvas) { this.image = canvas; } }, sRGBEncoding: 3001
    };
    const document = { createElement() {
        return { getContext() { return {
            createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }),
            putImageData: (image) => { this.imageData = image; }
        }; } };
    } };
    const context = { window: {}, THREE, document };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../static/js/space/volcanic_planet.js'), 'utf8'), context);
    const planet = context.window.VolcanicPlanet.create(2);
    const [core, , crust, ...rest] = planet.children;
    assert.equal(core.geometry.parameters.radius, 1.92);
    assert.equal(crust.geometry.parameters.width, 96);
    assert.equal(crust.geometry.parameters.height, 96);
    assert.equal(crust.material.roughness, 0.9);
    assert.ok(crust.geometry.normalsComputed);
    assert.ok(Math.max(...crust.geometry.attributes.position.values.map((p) => Math.hypot(...p))) > 2.5);
    assert.equal(rest.filter((child) => child.geometry instanceof THREE.CircleGeometry).length, 3);
    assert.equal(crust.material.map.image.width, 1024);
    assert.equal(crust.material.map.image.height, 512);
    assert.equal(crust.material.alphaTest, 0.5);
    assert.ok(crust.material.bumpMap);
    const pixels = crust.material.map.image.imageData.data;
    let cracks = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] === 0) cracks++;
    assert.ok(cracks > 1000 && cracks < pixels.length / 4 * 0.5);
    assert.equal(core.material.uniforms.time, planet.userData.volcanic.time);
    assert.match(core.material.fragmentShader, /uniform float time/);
});

test('volcanic glow and rising particles respect reduced motion', () => {
    const source = fs.readFileSync(path.join(__dirname, '../static/js/space/volcanic_planet.js'), 'utf8');
    const context = { window: {} };
    vm.runInNewContext(source, context);
    function particles() {
        return {
            rotation: { y: 0 },
            geometry: { attributes: { position: {
                count: 2, values: [], setY(index, value) { this.values[index] = value; }
            } } }
        };
    }
    const ember = particles();
    const smoke = particles();
    const group = { userData: { volcanic: {
        time: {}, particles: [ember, smoke], size: 2
    } } };
    context.window.VolcanicPlanet.animate(group, 1000, false);
    const firstHeight = ember.geometry.attributes.position.values[0];
    assert.equal(group.userData.volcanic.time.value, 1);
    context.window.VolcanicPlanet.animate(group, 2000, false);
    assert.notEqual(ember.geometry.attributes.position.values[0], firstHeight);
    context.window.VolcanicPlanet.animate(group, 2000, true);
    assert.equal(group.userData.volcanic.time.value, 0);
    assert.equal(ember.rotation.y, 0);
    const reducedHeights = [...ember.geometry.attributes.position.values];
    context.window.VolcanicPlanet.animate(group, 4000, true);
    assert.deepEqual(ember.geometry.attributes.position.values, reducedHeights);
});
