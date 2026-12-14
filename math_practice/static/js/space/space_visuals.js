(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory;
    else root.createSpaceVisuals = factory;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE) {
    function portal(size, imageUrl) {
        const core = new THREE.Mesh(
            new THREE.SphereGeometry(size, 28, 20),
            new THREE.MeshStandardMaterial({ color: 0x010208, flatShading: true, roughness: 1, metalness: 0 })
        );
        new THREE.ImageLoader().load(imageUrl, (image) => {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = 512;
            const context = canvas.getContext('2d');
            if (!context) {
                console.error('Unable to render the black hole portal texture.');
                return;
            }
            context.drawImage(image, 0, 0, canvas.width, canvas.height);
            const texture = new THREE.CanvasTexture(canvas);
            texture.encoding = THREE.sRGBEncoding;
            const halo = new THREE.Sprite(new THREE.SpriteMaterial({
                map: texture, transparent: true, depthWrite: false, opacity: 0.96
            }));
            halo.scale.set(size * 4.7, size * 4.7, 1);
            core.add(halo);
        }, undefined, (error) => console.error('Unable to load the black hole portal texture.', error));
        core.add(new THREE.PointLight(0x60a5fa, 1.35, 12));
        return core;
    }

    function planetTexture() {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 256;
        const context = canvas.getContext('2d');
        const surface = context.createImageData(canvas.width, canvas.height);
        for (let y = 0; y < canvas.height; y += 1) {
            const latitude = (y / (canvas.height - 1) - 0.5) * Math.PI;
            for (let x = 0; x < canvas.width; x += 1) {
                const longitude = x / canvas.width * Math.PI * 2;
                const terrain = Math.sin(longitude * 3 + Math.sin(latitude * 5)) * Math.cos(latitude * 4)
                    + 0.45 * Math.sin(longitude * 7 - latitude * 8)
                    + 0.2 * Math.cos(longitude * 15 + latitude * 13);
                const ice = Math.max(0, (Math.abs(latitude) - 1.15) * 1.6);
                const shade = Math.min(255, 115 + Math.max(0, terrain) * 55 + ice * 75);
                const offset = (y * canvas.width + x) * 4;
                surface.data[offset] = shade;
                surface.data[offset + 1] = Math.min(255, shade * 1.05);
                surface.data[offset + 2] = Math.min(255, shade * 1.12);
                surface.data[offset + 3] = 255;
            }
        }
        context.putImageData(surface, 0, 0);
        const texture = new THREE.CanvasTexture(canvas);
        texture.encoding = THREE.sRGBEncoding;
        return texture;
    }

    function sunGlow() {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 128;
        const context = canvas.getContext('2d');
        const gradient = context.createRadialGradient(64, 64, 8, 64, 64, 64);
        gradient.addColorStop(0, 'rgba(255, 239, 177, .95)');
        gradient.addColorStop(.45, 'rgba(255, 180, 75, .38)');
        gradient.addColorStop(1, 'rgba(255, 170, 72, 0)');
        context.fillStyle = gradient;
        context.fillRect(0, 0, 128, 128);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false, fog: false
        }));
        glow.scale.set(12, 12, 1);
        return glow;
    }

    function sunlight() {
        // The flight maps are illustrative: keep sunlight reaching even the outermost planets.
        return [
            new THREE.AmbientLight(0x333344, 1.2),
            new THREE.PointLight(0xfff2d9, 2.4, 0)
        ];
    }

    function starfield() {
        const count = 1000;
        const positions = new Float32Array(count * 3);
        const colors = new Float32Array(count * 3).fill(1);
        for (let i = 0; i < positions.length; i += 1) {
            positions[i] = (Math.random() - 0.5) * 300;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const brightness = new THREE.BufferAttribute(colors, 3);
        brightness.setUsage(THREE.DynamicDrawUsage);
        geometry.setAttribute('color', brightness);
        const points = new THREE.Points(geometry, new THREE.PointsMaterial({
            color: 0xffffff, size: 0.5, sizeAttenuation: true, vertexColors: true, fog: false
        }));
        let isSteady = true;

        function update(now, reducedMotion) {
            if (reducedMotion && isSteady) return;
            for (let i = 0; i < count; i += 1) {
                // Offset each star's phase and rate so the sky does not pulse in unison.
                const value = reducedMotion ? 1 :
                    0.575 + 0.425 * Math.sin(now * (0.0012 + (i % 5) * 0.00015) + i * 2.4);
                brightness.setXYZ(i, value, value, value);
            }
            brightness.needsUpdate = true;
            isSteady = reducedMotion;
        }

        return { points, update };
    }

    function exhaust() {
        const flame = new THREE.Group();
        const outer = new THREE.Mesh(
            new THREE.ConeGeometry(0.3, 1.25, 12),
            new THREE.MeshBasicMaterial({ color: 0xff6b1a })
        );
        outer.rotation.x = Math.PI / 2;
        outer.position.z = 0.625;
        const core = new THREE.Mesh(
            new THREE.ConeGeometry(0.16, 0.9, 12),
            new THREE.MeshBasicMaterial({ color: 0xffe26b })
        );
        core.rotation.x = Math.PI / 2;
        core.position.z = 0.45;
        flame.add(outer, core);
        flame.visible = false;
        return flame;
    }

    function updateExhaust(flame, modelScale, accelerating, now, reducedMotion) {
        flame.visible = accelerating;
        if (!accelerating) return;
        const flicker = reducedMotion ? 1 : 0.9 + 0.1 * Math.sin(now * 0.025);
        flame.position.z = 0.8 * modelScale;
        flame.scale.set(modelScale, modelScale, modelScale * flicker);
    }

    return { portal, planetTexture, sunGlow, sunlight, starfield, exhaust, updateExhaust };
});
