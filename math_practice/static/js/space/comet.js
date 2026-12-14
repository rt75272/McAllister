(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory;
    else root.SpaceComet = factory;
})(typeof globalThis !== 'undefined' ? globalThis : this, (function () {
    const semiMajor = 32;
    const eccentricity = 0.78;
    const minorFactor = Math.sqrt(1 - eccentricity * eccentricity);

    function orbit(meanAnomaly) {
        const mean = ((meanAnomaly % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        let eccentric = mean;
        for (let i = 0; i < 12; i += 1) {
            eccentric -= (eccentric - eccentricity * Math.sin(eccentric) - mean) /
                (1 - eccentricity * Math.cos(eccentric));
        }
        const x = semiMajor * (Math.cos(eccentric) - eccentricity);
        const z = semiMajor * minorFactor * Math.sin(eccentric);
        const dx = -semiMajor * Math.sin(eccentric);
        const dz = semiMajor * minorFactor * Math.cos(eccentric);
        return { x, y: z * .18, z, dx, dy: dz * .18, dz, distance: Math.hypot(x, z * .18, z) };
    }

    function create(THREE, scene) {
        const comet = new THREE.Group();
        const nucleus = new THREE.Mesh(
            new THREE.SphereGeometry(.24, 16, 12),
            new THREE.MeshStandardMaterial({ color: 0xb7bdba, roughness: 1 })
        );
        comet.add(nucleus);
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 128;
        const context = canvas.getContext('2d');
        const glow = context.createRadialGradient(64, 64, 1, 64, 64, 64);
        glow.addColorStop(0, 'rgba(255,255,255,.95)');
        glow.addColorStop(.18, 'rgba(183,238,255,.7)');
        glow.addColorStop(1, 'rgba(110,194,255,0)');
        context.fillStyle = glow;
        context.fillRect(0, 0, 128, 128);
        const coma = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false
        }));
        comet.add(coma);
        const particleCanvas = document.createElement('canvas');
        particleCanvas.width = particleCanvas.height = 64;
        const particleContext = particleCanvas.getContext('2d');
        const particleGlow = particleContext.createRadialGradient(32, 32, 0, 32, 32, 32);
        particleGlow.addColorStop(0, 'rgba(255,255,255,.9)');
        particleGlow.addColorStop(.3, 'rgba(255,255,255,.4)');
        particleGlow.addColorStop(1, 'rgba(255,255,255,0)');
        particleContext.fillStyle = particleGlow;
        particleContext.fillRect(0, 0, 64, 64);
        const particleTexture = new THREE.CanvasTexture(particleCanvas);
        const count = 720;
        function tail(color, size) {
            const geometry = new THREE.BufferGeometry();
            const positions = new Float32Array(count * 3);
            const colors = new Float32Array(count * 3);
            for (let i = 0; i < count; i += 1) {
                const t = i / (count - 1);
                const fade = Math.pow(1 - t, 1.3) * (.65 + .35 * Math.sin(i * 12.9898) ** 2);
                colors[i * 3] = colors[i * 3 + 1] = colors[i * 3 + 2] = fade;
            }
            geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
            geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            const material = new THREE.PointsMaterial({
                color, size, map: particleTexture, transparent: true, depthWrite: false,
                vertexColors: true, blending: THREE.AdditiveBlending, opacity: .16
            });
            const points = new THREE.Points(geometry, material);
            points.frustumCulled = false;
            comet.add(points);
            return points;
        }
        const ion = tail(0x91dcff, .7);
        const dust = tail(0xffdfb5, 1.05);
        scene.add(comet);
        let mean = 4.8;

        function update(delta) {
            mean += delta * Math.PI * 2 / 150;
            const state = orbit(mean);
            comet.position.set(state.x, state.y, state.z);
            const outward = new THREE.Vector3(state.x, state.y, state.z).normalize();
            const trailing = new THREE.Vector3(state.dx, state.dy, state.dz).normalize().negate();
            const cross = new THREE.Vector3(-outward.z, 0, outward.x).normalize();
            const up = new THREE.Vector3(
                -outward.y * cross.z,
                outward.x * cross.z - outward.z * cross.x,
                outward.y * cross.x
            );
            const sidewaysTrail = trailing.x * cross.x + trailing.y * cross.y + trailing.z * cross.z;
            const activity = Math.max(0, Math.min(1, (58 - state.distance) / 51));
            coma.scale.setScalar(1.1 + activity * 2.4);
            for (const [points, length, spread, curve] of [
                [ion, 1 + activity * 23, .65, .04],
                [dust, 1 + activity * 16, 2.5, .45]
            ]) {
                const positions = points.geometry.attributes.position;
                for (let i = 0; i < count; i += 1) {
                    const t = i / (count - 1);
                    const width = spread * (.15 + activity * .85);
                    const scatter = Math.sin(i * 19.19 + mean * 2) * width * t +
                        sidewaysTrail * length * curve * t * t;
                    const lift = Math.cos(i * 13.37 + mean * 2) * width * t * .6;
                    positions.setXYZ(i,
                        outward.x * length * t + cross.x * scatter + up.x * lift,
                        outward.y * length * t + cross.y * scatter + up.y * lift,
                        outward.z * length * t + cross.z * scatter + up.z * lift);
                }
                positions.needsUpdate = true;
                points.material.opacity = .03 + activity * .13;
            }
        }
        update(0);
        return { update };
    }

    return { orbit, create };
})());
