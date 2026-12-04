(function () {
    function hash(x, y, z) {
        const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
        return n - Math.floor(n);
    }

    function noise(x, y, z) {
        const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
        const smooth = (v) => v * v * (3 - 2 * v);
        const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
        const mix = (a, b, t) => a + (b - a) * t;
        const layer = (dz) => mix(
            mix(hash(ix, iy, iz + dz), hash(ix + 1, iy, iz + dz), fx),
            mix(hash(ix, iy + 1, iz + dz), hash(ix + 1, iy + 1, iz + dz), fx), fy
        );
        return mix(layer(0), layer(1), fz);
    }

    function createCrustTextures() {
        const width = 1024, height = 512;
        const colorCanvas = document.createElement('canvas');
        const bumpCanvas = document.createElement('canvas');
        colorCanvas.width = bumpCanvas.width = width;
        colorCanvas.height = bumpCanvas.height = height;
        const colorContext = colorCanvas.getContext('2d');
        const bumpContext = bumpCanvas.getContext('2d');
        const color = colorContext.createImageData(width, height);
        const bump = bumpContext.createImageData(width, height);
        const cells = new Float32Array(17 * 17 * 17 * 3);
        const cellIndex = (x, y, z) => (((x + 8) * 17 + y + 8) * 17 + z + 8) * 3;
        for (let x = -8; x <= 8; x++) {
            for (let y = -8; y <= 8; y++) {
                for (let z = -8; z <= 8; z++) {
                    const index = cellIndex(x, y, z);
                    cells[index] = x + hash(x, y, z);
                    cells[index + 1] = y + hash(x + 19, y + 37, z + 11);
                    cells[index + 2] = z + hash(x + 53, y + 7, z + 29);
                }
            }
        }
        for (let y = 0; y < height; y++) {
            const theta = Math.PI * y / (height - 1);
            const ring = Math.sin(theta), py = Math.cos(theta);
            for (let x = 0; x < width; x++) {
                const phi = 2 * Math.PI * x / (width - 1);
                const px = -Math.cos(phi) * ring, pz = Math.sin(phi) * ring;
                const wx = px * 5.5 + 0.55 * Math.sin(py * 9 + Math.cos(pz * 7));
                const wy = py * 5.5 + 0.55 * Math.sin(pz * 9 + Math.cos(px * 7));
                const wz = pz * 5.5 + 0.55 * Math.sin(px * 9 + Math.cos(py * 7));
                const ix = Math.floor(wx), iy = Math.floor(wy), iz = Math.floor(wz);
                let first = Infinity, second = Infinity;
                for (let dx = -1; dx <= 1; dx++) {
                    for (let dy = -1; dy <= 1; dy++) {
                        for (let dz = -1; dz <= 1; dz++) {
                            const index = cellIndex(ix + dx, iy + dy, iz + dz);
                            const a = cells[index] - wx, b = cells[index + 1] - wy, c = cells[index + 2] - wz;
                            const distance = a * a + b * b + c * c;
                            if (distance < first) { second = first; first = distance; }
                            else if (distance < second) second = distance;
                        }
                    }
                }
                const fault = Math.sqrt(second) - Math.sqrt(first);
                const bevel = Math.min(1, Math.max(0, (fault - 0.065) / 0.125));
                const grain = 0.6 * noise(px * 34, py * 34, pz * 34)
                    + 0.3 * noise(px * 76, py * 76, pz * 76)
                    + 0.1 * noise(px * 150, py * 150, pz * 150);
                const shade = Math.min(1, Math.max(0, (grain - 0.2) / 0.6));
                const edgeShade = 0.48 + 0.52 * bevel;
                const index = (y * width + x) * 4;
                color.data[index] = (28 + 40 * shade) * edgeShade;
                color.data[index + 1] = (25 + 39 * shade) * edgeShade;
                color.data[index + 2] = (23 + 37 * shade) * edgeShade;
                color.data[index + 3] = fault < 0.065 ? 0 : 255;
                const relief = (0.65 * grain + 0.35 * bevel) * 255;
                bump.data[index] = bump.data[index + 1] = bump.data[index + 2] = relief;
                bump.data[index + 3] = 255;
            }
        }
        colorContext.putImageData(color, 0, 0);
        bumpContext.putImageData(bump, 0, 0);
        const map = new THREE.CanvasTexture(colorCanvas);
        map.encoding = THREE.sRGBEncoding;
        return { map, bumpMap: new THREE.CanvasTexture(bumpCanvas) };
    }

    function createVolcanicPlanet(size) {
        const group = new THREE.Group();
        const peaks = [
            [0.2, 0.75, 0.63],
            [-0.74, 0.25, 0.63],
            [0.7, -0.3, -0.55]
        ].map((values) => new THREE.Vector3(...values).normalize());
        const time = { value: 0 };
        const magma = new THREE.ShaderMaterial({
            uniforms: { time },
            vertexShader: `
                varying vec3 vMagmaPosition;
                void main() {
                    vMagmaPosition = normalize(position);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float time;
                varying vec3 vMagmaPosition;
                void main() {
                    vec3 p = normalize(vMagmaPosition);
                    float flow = sin(p.x * 17.0 + sin(p.y * 12.0 + time * 0.32) * 2.0 + time * 0.23)
                        * cos(p.z * 14.0 - p.y * 9.0 + time * 0.19);
                    float vein = pow(1.0 - abs(flow), 7.0);
                    vec3 color = mix(vec3(0.498, 0.114, 0.114), vec3(0.918, 0.345, 0.047), smoothstep(-0.7, 0.8, flow));
                    color = mix(color, vec3(0.98, 0.8, 0.082), vein * 0.85);
                    color *= 0.9 + 0.1 * sin(time * 0.65);
                    gl_FragColor = vec4(color, 1.0);
                    #include <tonemapping_fragment>
                    #include <encodings_fragment>
                }
            `
        });
        const craterLava = new THREE.ShaderMaterial({
            uniforms: { time, craterRadius: { value: size * 0.105 } },
            vertexShader: `
                uniform float craterRadius;
                varying vec2 vCraterPosition;
                void main() {
                    vCraterPosition = position.xy / craterRadius;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float time;
                varying vec2 vCraterPosition;
                void main() {
                    vec2 p = vCraterPosition;
                    float edge = length(p);
                    if (edge > 0.91 + 0.05 * sin(atan(p.y, p.x) * 7.0)) discard;
                    float flow = sin(p.x * 8.0 + sin(p.y * 7.0 + time * 0.3) * 2.0 + time * 0.2);
                    float vein = pow(1.0 - abs(flow), 5.0);
                    vec3 color = mix(vec3(0.498, 0.114, 0.114), vec3(0.918, 0.345, 0.047), 0.5 + 0.5 * flow);
                    color = mix(color, vec3(0.98, 0.8, 0.082), vein * 0.7);
                    color *= (0.85 + 0.15 * sin(time * 0.65)) * (1.0 - 0.45 * smoothstep(0.7, 1.0, edge));
                    gl_FragColor = vec4(color, 1.0);
                    #include <tonemapping_fragment>
                    #include <encodings_fragment>
                }
            `
        });
        const crustTextures = createCrustTextures();
        const rock = new THREE.MeshStandardMaterial({
            color: 0xffffff, map: crustTextures.map, bumpMap: crustTextures.bumpMap,
            bumpScale: size * 0.08, alphaTest: 0.5, roughness: 0.9,
            emissive: 0x777777, emissiveMap: crustTextures.map, emissiveIntensity: 0.6
        });

        group.add(new THREE.Mesh(new THREE.SphereGeometry(size * 0.96, 96, 96), magma));
        group.add(new THREE.PointLight(0xff6a20, 0.65, size * 4));
        const geometry = new THREE.SphereGeometry(size, 96, 96);
        const positions = geometry.attributes.position;
        const direction = new THREE.Vector3();
        for (let i = 0; i < positions.count; i += 1) {
            direction.fromBufferAttribute(positions, i).normalize();
            const x = direction.x, y = direction.y, z = direction.z;
            let relief = 0.025 + 0.055 * (noise(x * 9, y * 9, z * 9) - 0.5)
                + 0.025 * (noise(x * 22, y * 22, z * 22) - 0.5);
            peaks.forEach((peak) => {
                const distance = Math.sqrt(Math.max(0, 2 - 2 * direction.dot(peak)));
                relief += 0.36 * Math.exp(-Math.pow(distance / 0.25, 2))
                    - 0.23 * Math.exp(-Math.pow(distance / 0.105, 4));
            });
            direction.multiplyScalar(size * (1 + relief));
            positions.setXYZ(i, direction.x, direction.y, direction.z);
        }
        geometry.computeVertexNormals();
        group.add(new THREE.Mesh(geometry, rock));

        peaks.forEach((peak) => {
            const crater = new THREE.Mesh(new THREE.CircleGeometry(size * 0.105, 48), craterLava);
            crater.position.copy(peak).multiplyScalar(size * 1.19);
            crater.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), peak);
            group.add(crater);
        });

        function makeParticles(count, color, pointSize, opacity) {
            const positions = [];
            for (let i = 0; i < count; i += 1) {
                const angle = i * 2.399963;
                const radius = size * (1.25 + 0.35 * ((i % 5) / 4));
                positions.push(Math.cos(angle) * radius, size * (-0.7 + 1.4 * i / count), Math.sin(angle) * radius);
            }
            const geometry = new THREE.BufferGeometry();
            geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
            return new THREE.Points(geometry, new THREE.PointsMaterial({
                color, size: size * pointSize, transparent: true, opacity, depthWrite: false
            }));
        }
        const embers = makeParticles(36, 0xffae00, 0.055, 0.8);
        const smoke = makeParticles(18, 0x9a8d85, 0.1, 0.35);
        group.add(embers, smoke);
        group.userData.volcanic = { time, particles: [embers, smoke], size };
        return group;
    }

    function animateVolcanicPlanet(group, time, reducedMotion) {
        const volcano = group.userData.volcanic;
        volcano.time.value = reducedMotion ? 0 : time * 0.001;
        volcano.particles.forEach((particles) => {
            particles.rotation.y = reducedMotion ? 0 : time * 0.00012;
            const positions = particles.geometry.attributes.position;
            for (let i = 0; i < positions.count; i += 1) {
                const phase = reducedMotion ? i / positions.count : (i / positions.count + time * 0.00008) % 1;
                positions.setY(i, volcano.size * (phase * 1.4 - 0.7));
            }
            positions.needsUpdate = true;
        });
    }

    window.VolcanicPlanet = { create: createVolcanicPlanet, animate: animateVolcanicPlanet };
}());
