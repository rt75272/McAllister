(() => {
    const profileStorageKey = 'pet_planet_guest_profile_v1';
    const gridStorageKey = 'pet_planet_guest_meadow_v1';
    const speciesOptions = ['cat', 'dog', 'lizard', 'rabbit', 'axolotl'];
    const decorTypes = new Set(['bed', 'bowls', 'flowers', 'stones', 'hoop', 'lantern', 'tree']);
    const controls = {
        species: document.getElementById('guest-species'),
        color: document.getElementById('guest-color'),
        eyeStyle: document.getElementById('guest-eyes'),
        noseStyle: document.getElementById('guest-nose'),
        mouthStyle: document.getElementById('guest-mouth')
    };
    const morphControls = {
        headScale: document.getElementById('guest-head'),
        bodyChonk: document.getElementById('guest-body'),
        earScale: document.getElementById('guest-ears'),
        tailScale: document.getElementById('guest-tail'),
        eyeScale: document.getElementById('guest-eye-scale')
    };
    const previewViewport = document.getElementById('guest-pet-viewport');
    const meadowViewport = document.getElementById('guest-meadow-viewport');
    const status = document.getElementById('guest-studio-status');
    const meadowStatus = document.getElementById('guest-meadow-status');
    const gridElement = document.getElementById('guest-meadow-grid');
    let profile = null;
    let meadowGrid = {};
    let rotation = 0;
    let previewScene;
    let previewCamera;
    let previewRenderer;
    let previewPet;
    let meadowScene;
    let meadowCamera;
    let meadowRenderer;
    let meadowPet;
    let decorGroup;
    let yaw = 0;
    let cameraYaw = 0;
    let pitch = 0;
    let pointer = null;
    let keys = new Set();
    let lastFrame = 0;
    const velocity = { x: 0, z: 0 };
    const clock = new THREE.Clock();

    function defaultProfile() {
        return {
            species: 'cat',
            color: '#f97316',
            eyeStyle: 'button',
            noseStyle: 'triangle',
            mouthStyle: 'smile',
            morph: { headScale: 1, bodyChonk: 1, earScale: 1, tailScale: 1, eyeScale: 1 }
        };
    }

    function dispose(object) {
        object.traverse(node => {
            node.geometry?.dispose();
            if (node.material) {
                const materials = Array.isArray(node.material) ? node.material : [node.material];
                materials.forEach(material => material.dispose());
            }
        });
    }

    function loadLocalState() {
        try {
            const savedProfile = JSON.parse(localStorage.getItem(profileStorageKey) || 'null');
            if (savedProfile && speciesOptions.includes(savedProfile.species) &&
                /^#[0-9a-f]{6}$/i.test(savedProfile.color || '') &&
                Object.keys(controls).every(key => {
                    const input = controls[key];
                    return Array.from(input.options).some(option => option.value === savedProfile[key]);
                }) &&
                Object.keys(morphControls).every(key => {
                    const value = Number(savedProfile.morph?.[key]);
                    return Number.isFinite(value) && value >= Number(morphControls[key].min) &&
                        value <= Number(morphControls[key].max);
                })) {
                profile = savedProfile;
            }
            const savedGrid = JSON.parse(localStorage.getItem(gridStorageKey) || '{}');
            if (savedGrid && typeof savedGrid === 'object' && !Array.isArray(savedGrid) &&
                Object.keys(savedGrid).length <= 64 &&
                Object.entries(savedGrid).every(([cell, entry]) =>
                    /^[0-7]_[0-7]$/.test(cell) && entry && decorTypes.has(entry.type) &&
                    Number.isInteger(entry.rotation) && entry.rotation >= 0 && entry.rotation <= 3)) {
                meadowGrid = savedGrid;
            }
        } catch (error) {
            console.warn('Could not load the guest companion from this device:', error);
        }
        profile ||= defaultProfile();
        Object.entries(controls).forEach(([key, input]) => { input.value = profile[key]; });
        Object.entries(morphControls).forEach(([key, input]) => { input.value = profile.morph[key]; });
    }

    function currentProfile() {
        return {
            ...Object.fromEntries(Object.entries(controls).map(([key, input]) => [key, input.value])),
            morph: Object.fromEntries(Object.entries(morphControls).map(([key, input]) => [key, Number(input.value)])),
            gear: { hat: null, eyes: null, body: null, mutation: null }
        };
    }

    function saveLocalState() {
        try {
            profile = currentProfile();
            localStorage.setItem(profileStorageKey, JSON.stringify(profile));
            localStorage.setItem(gridStorageKey, JSON.stringify(meadowGrid));
            status.textContent = 'Animal and meadow saved on this device only.';
            meadowStatus.textContent = 'Meadow saved on this device.';
        } catch (error) {
            console.error('Could not save guest companion locally:', error);
            status.textContent = 'This browser could not save local data. Check its storage settings.';
            meadowStatus.textContent = 'This browser could not save your meadow.';
        }
    }

    function buildAnimal() {
        profile = currentProfile();
        const model = window.PetStudioModels.createPet(profile);
        return model;
    }

    function replacePreviewPet() {
        if (!previewScene) return;
        if (previewPet) {
            previewScene.remove(previewPet);
            dispose(previewPet);
        }
        previewPet = buildAnimal();
        previewScene.add(previewPet);
    }

    function replaceMeadowPet() {
        if (!meadowScene) return;
        if (meadowPet) {
            meadowScene.remove(meadowPet);
            dispose(meadowPet);
        }
        meadowPet = buildAnimal();
        meadowPet.position.set(0, 0, 0);
        meadowPet.scale.setScalar(0.8);
        meadowScene.add(meadowPet);
    }

    function makeMaterial(color, roughness = 0.8) {
        return new THREE.MeshStandardMaterial({ color, roughness });
    }

    function addDecorShape(group, geometry, material, position, scale = [1, 1, 1]) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(...position);
        mesh.scale.set(...scale);
        mesh.castShadow = true;
        group.add(mesh);
        return mesh;
    }

    function makeDecor(type) {
        const group = new THREE.Group();
        const wood = makeMaterial('#946447');
        const fabric = makeMaterial('#e6a8bb');
        const green = makeMaterial('#45935e');
        const flower = makeMaterial('#f7cf69');
        const stone = makeMaterial('#91a1a0');
        const metal = makeMaterial('#657879');
        const lamp = new THREE.MeshStandardMaterial({ color: '#f6d681', emissive: '#d48b26', emissiveIntensity: 0.35 });
        if (type === 'bed') {
            addDecorShape(group, new THREE.BoxGeometry(1.05, 0.18, 0.8), wood, [0, 0.15, 0]);
            addDecorShape(group, new THREE.BoxGeometry(0.9, 0.14, 0.64), fabric, [0, 0.28, 0]);
        } else if (type === 'bowls') {
            addDecorShape(group, new THREE.BoxGeometry(0.8, 0.15, 0.35), wood, [0, 0.22, 0]);
            [-0.2, 0.2].forEach((x, index) =>
                addDecorShape(group, new THREE.CylinderGeometry(0.14, 0.2, 0.12, 12), makeMaterial(index ? '#79c5d3' : '#e98c74'), [x, 0.36, 0]));
        } else if (type === 'flowers') {
            for (let i = 0; i < 5; i++) {
                const x = (i - 2) * 0.2;
                addDecorShape(group, new THREE.CylinderGeometry(0.025, 0.035, 0.35, 6), green, [x, 0.18, 0]);
                addDecorShape(group, new THREE.SphereGeometry(0.12, 8, 8), flower, [x, 0.4 + (i % 2) * 0.06, 0]);
            }
        } else if (type === 'stones') {
            [-0.25, 0, 0.25].forEach((x, i) =>
                addDecorShape(group, new THREE.SphereGeometry(0.18, 8, 6), stone, [x, 0.08, i % 2 ? 0.08 : -0.08], [1.2, 0.4, 0.8]));
        } else if (type === 'hoop') {
            const hoop = addDecorShape(group, new THREE.TorusGeometry(0.4, 0.045, 8, 20), makeMaterial('#d88152'), [0, 0.48, 0]);
            hoop.rotation.x = Math.PI / 2;
            addDecorShape(group, new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8), metal, [-0.4, 0.18, 0]);
            addDecorShape(group, new THREE.CylinderGeometry(0.04, 0.04, 0.35, 8), metal, [0.4, 0.18, 0]);
        } else if (type === 'lantern') {
            addDecorShape(group, new THREE.CylinderGeometry(0.045, 0.07, 0.65, 8), wood, [0, 0.32, 0]);
            addDecorShape(group, new THREE.SphereGeometry(0.18, 10, 8), lamp, [0, 0.76, 0]);
        } else if (type === 'tree') {
            addDecorShape(group, new THREE.CylinderGeometry(0.1, 0.16, 1.0, 8), wood, [0, 0.48, 0]);
            addDecorShape(group, new THREE.SphereGeometry(0.7, 10, 8), makeMaterial('#ec9fb2'), [0, 1.25, 0]);
            addDecorShape(group, new THREE.SphereGeometry(0.48, 10, 8), makeMaterial('#f2c3ce'), [0.35, 1.42, 0.1]);
        }
        return group;
    }

    function renderDecor() {
        if (!decorGroup) return;
        decorGroup.children.forEach(dispose);
        decorGroup.clear();
        Object.entries(meadowGrid).forEach(([cell, entry]) => {
            const [row, col] = cell.split('_').map(Number);
            const item = makeDecor(entry.type);
            item.position.set((col - 3.5) * 1.45, 0, (row - 3.5) * 1.45);
            item.rotation.y = entry.rotation * Math.PI / 2;
            decorGroup.add(item);
        });
    }

    function renderGridButtons() {
        gridElement.replaceChildren();
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const cell = `${row}_${col}`;
                const item = meadowGrid[cell];
                const button = document.createElement('button');
                button.type = 'button';
                button.dataset.cell = cell;
                button.setAttribute('aria-pressed', String(Boolean(item)));
                button.setAttribute('aria-label', `Row ${row + 1}, column ${col + 1}${item ? `: ${item.type}` : ': empty'}`);
                button.title = button.getAttribute('aria-label');
                button.textContent = item ? ({ bed: '🛏️', bowls: '🥣', flowers: '🌼', stones: '🪨', hoop: '⭕', lantern: '🏮', tree: '🌸' })[item.type] : '·';
                gridElement.appendChild(button);
            }
        }
    }

    function placeDecor(cell) {
        const selected = document.getElementById('guest-decor-item').value;
        if (selected === 'eraser') delete meadowGrid[cell];
        else meadowGrid[cell] = { type: selected, rotation };
        renderGridButtons();
        renderDecor();
        saveLocalState();
    }

    function resizeRenderer(renderer, camera, viewport) {
        if (!renderer || !viewport.clientWidth || !viewport.clientHeight) return;
        renderer.setSize(viewport.clientWidth, viewport.clientHeight, false);
        camera.aspect = viewport.clientWidth / viewport.clientHeight;
        camera.updateProjectionMatrix();
    }

    function init3d() {
        try {
            previewScene = new THREE.Scene();
            previewScene.background = new THREE.Color('#dff4e8');
            previewCamera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
            previewCamera.position.set(0, 1.8, 5.6);
            previewCamera.lookAt(0, 1.1, 0);
            previewRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            previewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            previewViewport.appendChild(previewRenderer.domElement);
            previewScene.add(new THREE.HemisphereLight('#ffffff', '#829985', 1.1));
            const previewLight = new THREE.DirectionalLight('#ffffff', 1.1);
            previewLight.position.set(3, 5, 5);
            previewScene.add(previewLight);
            replacePreviewPet();

            meadowScene = new THREE.Scene();
            meadowScene.background = new THREE.Color('#b6e6ff');
            meadowCamera = new THREE.PerspectiveCamera(55, 1, 0.1, 100);
            meadowCamera.position.set(0, 7, 11);
            meadowCamera.lookAt(0, 0, 0);
            meadowRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            meadowRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            meadowViewport.appendChild(meadowRenderer.domElement);
            meadowScene.add(new THREE.HemisphereLight('#effaff', '#6b8a57', 1));
            const meadowLight = new THREE.DirectionalLight('#ffffff', 1);
            meadowLight.position.set(-5, 10, 6);
            meadowScene.add(meadowLight);
            const ground = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), makeMaterial('#78c97b'));
            ground.rotation.x = -Math.PI / 2;
            meadowScene.add(ground);
            for (let i = 0; i <= 8; i++) {
                const lineMaterial = new THREE.LineBasicMaterial({ color: '#e9f4d8', transparent: true, opacity: 0.75 });
                const offset = (i - 4) * 1.45;
                const pointsA = [new THREE.Vector3(offset, 0.012, -5.8), new THREE.Vector3(offset, 0.012, 5.8)];
                const pointsB = [new THREE.Vector3(-5.8, 0.012, offset), new THREE.Vector3(5.8, 0.012, offset)];
                meadowScene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pointsA), lineMaterial));
                meadowScene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pointsB), lineMaterial.clone()));
            }
            decorGroup = new THREE.Group();
            meadowScene.add(decorGroup);
            replaceMeadowPet();
            renderDecor();
            resizeRenderer(previewRenderer, previewCamera, previewViewport);
            resizeRenderer(meadowRenderer, meadowCamera, meadowViewport);
            requestAnimationFrame(render);
        } catch (error) {
            console.error('Could not create the guest 3D meadow:', error);
            status.textContent = '3D preview is unavailable in this browser; your local design and grid can still be saved.';
            meadowStatus.textContent = '3D meadow is unavailable; the 8x8 layout can still be edited below.';
        }
    }

    function render(time) {
        requestAnimationFrame(render);
        if (!previewRenderer) return;
        const elapsed = clock.getElapsedTime();
        if (previewPet) {
            previewPet.rotation.y = 0.35 + Math.sin(elapsed * 0.35) * 0.12;
            previewPet.userData.bodyGroup.position.y = Math.sin(elapsed * 2) * 0.025;
            previewRenderer.render(previewScene, previewCamera);
        }
        if (meadowRenderer && meadowViewport.clientWidth && meadowViewport.clientHeight) {
            const delta = lastFrame ? Math.min((time - lastFrame) / 1000, 0.05) : 0;
            lastFrame = time;
            const forward = Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown'));
            const sideways = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'));
            const length = Math.hypot(forward, sideways) || 1;
            const speed = 3.5;
            const targetX = (Math.cos(yaw) * sideways + Math.sin(yaw) * forward) * speed / length;
            const targetZ = (-Math.sin(yaw) * sideways + Math.cos(yaw) * forward) * speed / length;
            const blend = 1 - Math.exp(-delta * 9);
            velocity.x += (targetX - velocity.x) * blend;
            velocity.z += (targetZ - velocity.z) * blend;
            if (meadowPet) {
                meadowPet.position.x = THREE.MathUtils.clamp(meadowPet.position.x + velocity.x * delta, -7, 7);
                meadowPet.position.z = THREE.MathUtils.clamp(meadowPet.position.z + velocity.z * delta, -7, 7);
                meadowPet.rotation.y = yaw;
            }
            const cameraDistance = 10;
            meadowCamera.position.set(
                (meadowPet?.position.x || 0) + Math.sin(cameraYaw + yaw) * cameraDistance,
                7 + pitch,
                (meadowPet?.position.z || 0) + Math.cos(cameraYaw + yaw) * cameraDistance
            );
            meadowCamera.lookAt(meadowPet?.position.x || 0, 0.8, meadowPet?.position.z || 0);
            meadowRenderer.render(meadowScene, meadowCamera);
        }
    }

    Object.values(controls).forEach(input => input.addEventListener('input', () => {
        replacePreviewPet();
        replaceMeadowPet();
        saveLocalState();
    }));
    Object.values(morphControls).forEach(input => input.addEventListener('input', () => {
        replacePreviewPet();
        replaceMeadowPet();
        saveLocalState();
    }));
    document.getElementById('guest-save').addEventListener('click', saveLocalState);
    document.getElementById('guest-save-meadow').addEventListener('click', saveLocalState);
    document.getElementById('guest-decor-rotate').addEventListener('click', () => {
        rotation = (rotation + 1) % 4;
        document.getElementById('guest-decor-angle').textContent = String(rotation * 90);
    });
    gridElement.addEventListener('click', event => {
        const button = event.target.closest('button[data-cell]');
        if (button) placeDecor(button.dataset.cell);
    });
    document.addEventListener('keydown', event => {
        if (document.getElementById('studio-view-guest-meadow').hidden) return;
        const key = event.key.toLowerCase();
        if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
            event.preventDefault();
            keys.add(key);
        } else if (key === 'r') {
            rotation = (rotation + 1) % 4;
            document.getElementById('guest-decor-angle').textContent = String(rotation * 90);
        }
    });
    document.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
    meadowViewport.addEventListener('pointerdown', event => {
        pointer = { x: event.clientX, y: event.clientY };
        meadowViewport.setPointerCapture(event.pointerId);
    });
    meadowViewport.addEventListener('pointermove', event => {
        if (!pointer) return;
        const dx = event.clientX - pointer.x;
        const dy = event.clientY - pointer.y;
        cameraYaw += dx * 0.008;
        pitch = THREE.MathUtils.clamp(pitch + dy * 0.02, -2, 2);
        pointer = { x: event.clientX, y: event.clientY };
    });
    meadowViewport.addEventListener('pointerup', () => { pointer = null; });
    meadowViewport.addEventListener('pointercancel', () => { pointer = null; });
    window.addEventListener('resize', () => {
        resizeRenderer(previewRenderer, previewCamera, previewViewport);
        resizeRenderer(meadowRenderer, meadowCamera, meadowViewport);
    });
    window.addEventListener('studio-view-change', event => {
        if (event.detail !== 'guest-meadow') {
            keys.clear();
            velocity.x = 0;
            velocity.z = 0;
        }
        requestAnimationFrame(() => {
            resizeRenderer(previewRenderer, previewCamera, previewViewport);
            resizeRenderer(meadowRenderer, meadowCamera, meadowViewport);
        });
    });
    document.getElementById('guest-view-meadow').addEventListener('click', () => {
        document.querySelector('[data-studio-view="guest-meadow"]').click();
        meadowViewport.focus({ preventScroll: true });
    });

    loadLocalState();
    renderGridButtons();
    init3d();
})();
