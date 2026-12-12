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
        gradient.addColorStop(0, 'rgba(255, 215, 130, .65)');
        gradient.addColorStop(.45, 'rgba(255, 170, 72, .24)');
        gradient.addColorStop(1, 'rgba(255, 170, 72, 0)');
        context.fillStyle = gradient;
        context.fillRect(0, 0, 128, 128);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false
        }));
        glow.scale.set(12, 12, 1);
        return glow;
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

    return { portal, planetTexture, sunGlow, exhaust, updateExhaust };
});
