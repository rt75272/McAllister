(() => {
    const viewport = document.getElementById('pet-studio-viewport');
    const status = document.getElementById('studio-status');
    const save = document.getElementById('studio-save');
    const morphKeys = ['headScale', 'bodyChonk', 'earScale', 'tailScale', 'eyeScale'];
    const controls = {
        species: document.getElementById('studio-species'),
        color: document.getElementById('studio-color'),
        eyeStyle: document.getElementById('studio-eyes'),
        noseStyle: document.getElementById('studio-nose'),
        mouthStyle: document.getElementById('studio-mouth'),
        section: document.getElementById('studio-section')
    };
    const itemModels = {
        'rookie-cap': 'hat_cap', 'orbit-helmet': 'hat_helmet', 'cosmic-crown': 'hat_crown',
        'sun-spex': 'eyes_sunspex', 'pocket-jetpack': 'body_jetpack',
        'starlight-glow': 'mut_starlight', 'crystal-skin': 'mut_crystal',
        'pet-sprout-leaf': 'hat_sprout', 'pet-top-hat': 'hat_tophat',
        'pet-star-visor': 'eyes_visor', 'pet-cozy-scarf': 'body_scarf',
        'pet-adventurer-vest': 'body_vest', 'pet-cape': 'body_cape',
        'pet-golden-coat': 'mut_gold', 'pet-galaxy-pattern': 'mut_galaxy',
        'pet-wizard-hat': 'hat_wizard', 'pet-rainbow-visor': 'eyes_rainbow',
        'pet-astronaut-pack': 'body_astronaut', 'pet-aurora-coat': 'mut_aurora'
    };
    const catalog = {
        hat: [['rookie-cap', 'Rookie Cap', 3, 0], ['pet-sprout-leaf', 'Sprout Leaf', 3, 0], ['pet-top-hat', 'Top Hat', 8, 0], ['orbit-helmet', 'Orbit Helmet', 10, 3], ['cosmic-crown', 'Royal Crown', 25, 5], ['pet-wizard-hat', 'Wizard Hat', 18, 0]],
        eyes: [['sun-spex', 'Sun Spex', 2, 0], ['pet-star-visor', 'Star Visor', 5, 0], ['pet-rainbow-visor', 'Rainbow Visor', 25, 0]],
        body: [['pet-cozy-scarf', 'Cozy Scarf', 3, 0], ['pet-adventurer-vest', 'Adventurer Vest', 5, 0], ['pocket-jetpack', 'Pocket Jetpack', 8, 2], ['pet-cape', 'Cape', 10, 0], ['pet-astronaut-pack', 'Astronaut Pack', 35, 0]],
        mutation: [['starlight-glow', 'Starlight Glow', 1, 0], ['crystal-skin', 'Crystal Skin', 12, 0], ['pet-golden-coat', 'Golden Coat', 12, 0], ['pet-galaxy-pattern', 'Galaxy Pattern', 15, 0], ['pet-aurora-coat', 'Aurora Coat', 50, 0]]
    };
    let gear = { hat: null, eyes: null, body: null, mutation: null };
    let meadowGrid = {};
    let preview = null;
    let ownedGear = [];
    let walletBalance = null;
    let pet;
    let yaw = 0.4;
    let pitch = 0.12;
    let zoom = 5.6;
    let animation = 'idle';
    let dragging = null;
    let renderer;
    let scene;
    let camera;
    let meadowRenderer;
    let meadowScene;
    let meadowCamera;
    let meadowCameraTarget;
    let explorer;
    let meadowPets = [];
    let meadowBot = null;
    let meadowRequest = 0;
    let meadowYaw = 0;
    let meadowPitch = -0.08;
    let meadowLastFrame = 0;
    let meadowDrag = null;
    let meadowCameraReady = false;
    let rebuildPending = false;
    let gemsLoading = false;
    let gemPending = false;
    let gemsReady = false;
    let liveId = null;
    let liveTimer = null;
    let liveBusy = false;
    let liveGeneration = 0;
    const livePlayers = new Map();
    let meadowGame = null;
    let decorateMode = false;
    let decorRotation = 0;
    let decorGridGroup;
    let decorItemsGroup;
    const decorTileMeshes = [];
    const decorTileSize = 1.65;
    const decorGridSize = 8;
    const decorGridHalfSpan = decorTileSize * decorGridSize / 2;
    const meadowVelocity = { x: 0, z: 0 };
    const meadowGems = [
        { id: 'sunrise', x: 2, z: 6 }, { id: 'clover', x: -8, z: 4 },
        { id: 'pond', x: 12, z: -9 }, { id: 'gazebo', x: -11, z: -8 },
        { id: 'hill', x: -18, z: 10 }, { id: 'trail', x: 2, z: -18 }
    ];
    const meadowKeys = new Set();
    const meadowPointerMoves = new Map();
    const meadowViewport = document.getElementById('studio-meadow-viewport');
    const meadowStatus = document.getElementById('studio-meadow-status');
    const meadowSection = document.getElementById('studio-meadow-section');
    const meadowList = document.getElementById('studio-meadow-pets');
    const meadowSpeed = document.getElementById('meadow-speed');
    const meadowDistance = document.getElementById('meadow-distance');
    const meadowCameraView = document.getElementById('meadow-camera-view');
    const meadowQuality = document.getElementById('meadow-quality');
    const meadowReducedMotion = document.getElementById('meadow-reduced-motion');
    const meadowSuitColor = document.getElementById('meadow-suit-color');
    const gemStatus = document.getElementById('meadow-gems-status');
    const gemRefresh = document.getElementById('meadow-gems-refresh');
    meadowReducedMotion.checked = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function validMeadowGrid(grid) {
        const decorTypes = new Set(['bed', 'bowls', 'flowers', 'stones', 'hoop', 'lantern', 'tree']);
        const rotations = [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2];
        return grid && typeof grid === 'object' && !Array.isArray(grid) &&
            Object.keys(grid).length <= 64 &&
            Object.entries(grid).every(([cell, entry]) => {
                if (!/^[0-7]_[0-7]$/.test(cell) || !entry || typeof entry !== 'object' || Array.isArray(entry)) return false;
                return Object.keys(entry).length === 2 &&
                    Object.hasOwn(entry, 'type') && decorTypes.has(entry.type) &&
                    Object.hasOwn(entry, 'rotY') && typeof entry.rotY === 'number' &&
                    rotations.some(rotation => Math.abs(entry.rotY - rotation) < 1e-6);
            });
    }

    function appearance() {
        const values = Object.fromEntries(Object.entries(controls).map(([key, element]) => [key, element.value]));
        values.morph = Object.fromEntries(morphKeys.map(key => [key, Number(document.getElementById(`studio-${key}`).value)]));
        values.gear = { ...gear };
        values.meadowGrid = { ...meadowGrid };
        return values;
    }

    function applyAppearance(data) {
        Object.entries(controls).forEach(([key, element]) => { element.value = data[key]; });
        morphKeys.forEach(key => { document.getElementById(`studio-${key}`).value = data.morph[key]; });
        gear = { ...data.gear };
        meadowGrid = validMeadowGrid(data.meadowGrid) ? { ...data.meadowGrid } : {};
    }

    function modelConfig(data) {
        return {
            ...data,
            hat: itemModels[data.gear.hat],
            eyes: itemModels[data.gear.eyes],
            body: itemModels[data.gear.body],
            mutation: itemModels[data.gear.mutation]
        };
    }

    function dispose(object) {
        object.traverse(node => {
            if (node.geometry) node.geometry.dispose();
            if (node.material) {
                const materials = Array.isArray(node.material) ? node.material : [node.material];
                materials.forEach(material => material.dispose());
            }
        });
    }

    function rebuild() {
        if (!scene) return;
        if (pet) {
            scene.remove(pet);
            dispose(pet);
        }
        const data = appearance();
        if (preview) data.gear[preview.slot] = preview.item;
        pet = window.PetStudioModels.createPet(modelConfig(data));
        scene.add(pet);
    }

    function scheduleRebuild() {
        if (rebuildPending) return;
        rebuildPending = true;
        requestAnimationFrame(() => {
            rebuildPending = false;
            rebuild();
        });
    }

    function completedUnits() {
        try {
            const saved = localStorage.getItem('6th_grade_quest_state');
            const stations = saved ? JSON.parse(saved).completedStations : [];
            if (stations !== undefined && !Array.isArray(stations)) throw new Error('Invalid saved station progress.');
            return stations || [];
        } catch (error) {
            console.error('Could not read saved unit progress:', error);
            document.getElementById('companion-shop-status').textContent = 'Could not read saved unit progress. Milestone items are locked.';
            return [];
        }
    }

    function renderGear(owned) {
        ownedGear = owned;
        const stations = completedUnits();
        const isUnitCompleted = unit => ['1', '2', '3'].every(station => stations.includes(`${unit}:${station}`))
            || (unit === 1 && ['1', '2', '3'].every(station => stations.includes(station)));
        const gearControls = document.getElementById('studio-gear');
        const previews = document.getElementById('studio-previews');
        const shop = document.getElementById('companion-shop');
        gearControls.replaceChildren();
        previews.replaceChildren();
        shop.replaceChildren();
        Object.entries(catalog).forEach(([slot, items]) => {
            const label = document.createElement('label');
            label.textContent = slot[0].toUpperCase() + slot.slice(1);
            const select = document.createElement('select');
            select.setAttribute('aria-label', label.textContent);
            select.add(new Option('None', ''));
            items.filter(([id]) => owned.includes(id)).forEach(([id, name]) => select.add(new Option(name, id)));
            select.value = gear[slot] || '';
            select.addEventListener('change', () => {
                gear[slot] = select.value || null;
                preview = null;
                document.getElementById('studio-preview-status').textContent = '';
                rebuild();
                renderGear(ownedGear);
            });
            label.appendChild(select);
            gearControls.appendChild(label);
            items.forEach(([id, name, cost, milestone]) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = `Preview ${name}`;
                button.addEventListener('click', () => {
                    preview = { slot, item: id };
                    document.getElementById('studio-preview-status').textContent = `Previewing ${name}. It will not be saved unless equipped.`;
                    rebuild();
                });
                previews.appendChild(button);
                const card = document.createElement('div');
                const title = document.createElement('strong');
                title.textContent = `${name} (${cost} coins)`;
                card.appendChild(title);
                const tryButton = document.createElement('button');
                tryButton.type = 'button';
                tryButton.textContent = 'Try on';
                tryButton.addEventListener('click', () => {
                    preview = { slot, item: id };
                    document.getElementById('studio-preview-status').textContent = `Previewing ${name}. It will not be saved unless equipped.`;
                    document.querySelector('[data-studio-view="wardrobe"]').click();
                    rebuild();
                });
                card.appendChild(tryButton);
                const action = document.createElement('button');
                action.type = 'button';
                const hasItem = owned.includes(id);
                const unlocked = !milestone || isUnitCompleted(milestone);
                if (!hasItem && walletBalance !== null) {
                    const progress = document.createElement('span');
                    const remaining = Math.max(0, cost - walletBalance);
                    progress.textContent = remaining ? `Save ${remaining} more coins` : 'You can afford this!';
                    card.appendChild(progress);
                }
                action.textContent = hasItem ? (gear[slot] === id ? 'Equipped' : 'Equip') : unlocked ? `Buy (${cost} coins)` : `Locked: finish Unit ${milestone}`;
                action.disabled = hasItem ? gear[slot] === id : !unlocked;
                action.addEventListener('click', async () => {
                    action.disabled = true;
                    try {
                        if (!hasItem) {
                            const data = await request('/api/account/character/action', {
                                method: 'POST',
                                body: new URLSearchParams({ csrf_token: window.accountCoinContext.csrfToken, item_type: 'gear', item_key: id, action: 'buy_only' })
                            });
                            window.dispatchEvent(new CustomEvent('account-character-updated', { detail: data }));
                        } else {
                            gear[slot] = id;
                            preview = null;
                            renderGear(owned);
                            rebuild();
                        }
                        document.getElementById('companion-shop-status').textContent = hasItem ? `${name} equipped. Save your companion in the studio.` : `${name} purchased. Choose Equip to use it.`;
                    } catch (error) {
                        console.error('Could not update companion gear:', error);
                        document.getElementById('companion-shop-status').textContent = error.message || 'Could not update companion gear.';
                        action.disabled = false;
                    }
                });
                card.appendChild(action);
                shop.appendChild(card);
            });
        });
        const clear = document.createElement('button');
        clear.type = 'button';
        clear.textContent = 'Clear preview';
        clear.addEventListener('click', () => {
            preview = null;
            document.getElementById('studio-preview-status').textContent = '';
            rebuild();
        });
        previews.appendChild(clear);
    }

    window.addEventListener('account-character-updated', event => {
        walletBalance = event.detail.coins;
        renderGear(event.detail.owned.gear);
        const coins = document.getElementById('planet-coins');
        if (coins) coins.textContent = event.detail.coins;
    });
    window.addEventListener('game-reward-earned', event => {
        walletBalance = event.detail.coin_balance;
        const coins = document.getElementById('planet-coins');
        if (coins) coins.textContent = walletBalance;
        renderGear(ownedGear);
    });
    window.addEventListener('account-wallet-updated', event => {
        walletBalance = event.detail;
        renderGear(ownedGear);
    });

    function resize() {
        const width = viewport.clientWidth;
        const height = viewport.clientHeight;
        if (width && height) {
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
            renderer.setSize(width, height);
        }
        if (meadowRenderer && meadowViewport.clientWidth && meadowViewport.clientHeight) {
            meadowCamera.aspect = meadowViewport.clientWidth / meadowViewport.clientHeight;
            meadowCamera.updateProjectionMatrix();
            meadowRenderer.setSize(meadowViewport.clientWidth, meadowViewport.clientHeight);
        }
    }

    function applyMeadowQuality() {
        if (!meadowRenderer) return;
        const limits = { low: 1, standard: 1.5, high: 2 };
        meadowRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, limits[meadowQuality.value]));
        meadowRenderer.shadowMap.enabled = meadowQuality.value !== 'low';
        resize();
    }

    function render(time) {
        requestAnimationFrame(render);
        if (!pet) return;
        pet.rotation.set(pitch, yaw, 0);
        const { bodyGroup, headGroup, tailGroup, auraGroup } = pet.userData;
        const t = time / 1000;
        bodyGroup.position.y = animation === 'dance' ? Math.abs(Math.sin(t * 6)) * 0.25 : Math.sin(t * (animation === 'sleep' ? 1 : 2)) * 0.03;
        bodyGroup.rotation.z = animation === 'sleep' ? -0.45 : animation === 'dance' ? Math.sin(t * 6) * 0.1 : 0;
        headGroup.rotation.z = animation === 'sleep' ? 0.2 : animation === 'dance' ? Math.sin(t * 6) * 0.15 : 0;
        tailGroup.rotation.y = Math.sin(t * (animation === 'sleep' ? 1 : 4)) * 0.2;
        if (auraGroup) auraGroup.rotation.y = t;
        camera.position.set(0, 1.8, zoom);
        camera.lookAt(0, 1.3, 0);
        if (viewport.clientWidth && viewport.clientHeight) renderer.render(scene, camera);
        if (meadowRenderer && meadowViewport.clientWidth && meadowViewport.clientHeight) {
            const delta = meadowLastFrame ? Math.min((time - meadowLastFrame) / 1000, 0.05) : 0;
            meadowLastFrame = time;
            const pointerMoves = new Set(meadowPointerMoves.values());
            const moving = name => meadowKeys.has(name) || pointerMoves.has(name);
            meadowYaw += (Number(moving('turn-left')) - Number(moving('turn-right'))) * delta * 1.8;
            const forward = Number(moving('forward')) - Number(moving('back'));
            const sideways = Number(moving('right')) - Number(moving('left'));
            const movementLength = Math.hypot(forward, sideways) || 1;
            const speed = Number(meadowSpeed.value);
            const blend = 1 - Math.exp(-delta * 10);
            const targetX = (-Math.sin(meadowYaw) * forward + Math.cos(meadowYaw) * sideways) * speed / movementLength;
            const targetZ = (-Math.cos(meadowYaw) * forward - Math.sin(meadowYaw) * sideways) * speed / movementLength;
            meadowVelocity.x += (targetX - meadowVelocity.x) * blend;
            meadowVelocity.z += (targetZ - meadowVelocity.z) * blend;
            explorer.position.x += meadowVelocity.x * delta;
            explorer.position.z += meadowVelocity.z * delta;
            explorer.position.x = THREE.MathUtils.clamp(explorer.position.x, -35, 35);
            explorer.position.z = THREE.MathUtils.clamp(explorer.position.z, -35, 35);
            explorer.position.y = meadowHeight(explorer.position.x, explorer.position.z);
            explorer.rotation.y = meadowYaw;
            const walk = !meadowReducedMotion.checked && Math.hypot(meadowVelocity.x, meadowVelocity.z) > 0.15 ? Math.sin(t * 9) * 0.45 : 0;
            explorer.userData.leftLeg.rotation.x = walk;
            explorer.userData.rightLeg.rotation.x = -walk;
            explorer.userData.leftArm.rotation.x = -walk * 0.7;
            explorer.userData.rightArm.rotation.x = walk * 0.7;
            const distance = Number(meadowDistance.value);
            const side = meadowCameraView.value === 'front' ? -1 : 1;
            meadowCameraTarget.set(
                explorer.position.x + Math.sin(meadowYaw) * distance * side,
                explorer.position.y + 4.5 + meadowPitch * 2,
                explorer.position.z + Math.cos(meadowYaw) * distance * side
            );
            if (!meadowCameraReady) {
                meadowCamera.position.copy(meadowCameraTarget);
                meadowCameraReady = true;
            } else {
                meadowCamera.position.lerp(meadowCameraTarget, 1 - Math.exp(-delta * 9));
            }
            meadowCamera.lookAt(
                explorer.position.x - Math.sin(meadowYaw) * (side === 1 ? 2 : 0),
                explorer.position.y + 1.3 + meadowPitch * 4,
                explorer.position.z - Math.cos(meadowYaw) * (side === 1 ? 2 : 0)
            );
            meadowPets.forEach((entry, index) => {
                const reduced = meadowReducedMotion.checked;
                const waving = entry.waveUntil > time;
                entry.model.userData.bodyGroup.position.y = reduced ? 0 : Math.sin(t * 2 + index) * 0.04 + (waving ? 0.3 : 0);
                entry.model.userData.headGroup.rotation.z = !reduced && waving ? Math.sin(t * 12) * 0.2 : 0;
                entry.model.userData.tailGroup.rotation.y = reduced ? 0 : Math.sin(t * 3 + index) * 0.2;
                entry.model.position.x = entry.x + (reduced ? 0 : Math.sin(t * 0.6 + index) * 0.65);
                entry.model.position.z = entry.z + (reduced ? 0 : Math.cos(t * 0.6 + index) * 0.65);
                entry.model.position.y = meadowHeight(entry.model.position.x, entry.model.position.z);
                entry.model.rotation.y = reduced ? 0 : -t * 0.6 - index;
                entry.effect.visible = waving;
                entry.effect.rotation.y = reduced ? 0 : t * 2;
            });
            updateMeadowBot(t, delta, time);
            meadowGems.forEach(gem => {
                if (!gem.model) return;
                gem.model.rotation.y = meadowReducedMotion.checked ? 0 : t;
                gem.model.position.y = meadowHeight(gem.x, gem.z) + 1.15 +
                    (meadowReducedMotion.checked ? 0 : Math.sin(t * 3 + gem.x) * 0.15);
                const distance = Math.hypot(explorer.position.x - gem.x, explorer.position.z - gem.z);
                if (distance > 2.3) gem.blocked = false;
                if (gemsReady && !gemsLoading && !gemPending && !gem.collected && !gem.blocked && distance < 1.5) {
                    collectGem(gem);
                }
            });
            updateLivePlayers(delta);
            updateMeadowGame(time);
            meadowRenderer.render(meadowScene, meadowCamera);
        } else {
            meadowLastFrame = 0;
            meadowKeys.clear();
            meadowPointerMoves.clear();
            meadowVelocity.x = meadowVelocity.z = 0;
            meadowCameraReady = false;
        }
    }

    async function request(url, options = {}) {
        const response = await fetch(url, { ...options, redirect: 'error' });
        if (!response.headers.get('content-type')?.includes('application/json')) {
            throw new Error('Your session may have expired. Please sign in again.');
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not reach the companion studio.');
        return data;
    }

    function livePayload(action, id = '') {
        return new URLSearchParams({
            csrf_token: window.accountCoinContext.csrfToken, action, presence_id: id,
            section: meadowSection.value, x: explorer.position.x.toFixed(2), z: explorer.position.z.toFixed(2),
            heading: Math.atan2(Math.sin(meadowYaw), Math.cos(meadowYaw)).toFixed(5),
            color: meadowSuitColor.value
        });
    }

    function clearLivePlayers() {
        livePlayers.forEach(entry => {
            meadowScene.remove(entry.model);
            entry.label.material.map.dispose();
            dispose(entry.model);
        });
        livePlayers.clear();
        document.getElementById('meadow-live-players').replaceChildren();
    }

    function makePlayerLabel(name) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 96;
        const context = canvas.getContext('2d');
        context.fillStyle = '#173c36';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.font = 'bold 42px sans-serif';
        context.fillStyle = '#ffffff';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(name, canvas.width / 2, canvas.height / 2, 480);
        const label = new THREE.Sprite(new THREE.SpriteMaterial({
            map: new THREE.CanvasTexture(canvas), transparent: true, depthTest: false
        }));
        label.scale.set(2.4, 0.45, 1);
        label.position.y = 2.85;
        return label;
    }

    function showLivePlayers(players) {
        const ids = new Set(players.map(player => player.id));
        livePlayers.forEach((entry, id) => {
            if (ids.has(id)) return;
            meadowScene.remove(entry.model);
            entry.label.material.map.dispose();
            dispose(entry.model);
            livePlayers.delete(id);
        });
        const list = document.getElementById('meadow-live-players');
        list.replaceChildren();
        players.forEach(player => {
            let entry = livePlayers.get(player.id);
            if (!entry) {
                const model = createExplorer();
                model.position.set(player.x, meadowHeight(player.x, player.z), player.z);
                const label = makePlayerLabel(player.name);
                model.add(label);
                meadowScene.add(model);
                entry = { model, label };
                livePlayers.set(player.id, entry);
            }
            entry.target = player;
            entry.model.userData.suit.color.set(player.color);
            const name = document.createElement('span');
            name.className = 'meadow-live-name';
            name.textContent = player.name;
            list.appendChild(name);
        });
    }

    function updateLivePlayers(delta) {
        livePlayers.forEach(entry => {
            const target = entry.target;
            const blend = 1 - Math.exp(-delta * 5);
            entry.model.position.x += (target.x - entry.model.position.x) * blend;
            entry.model.position.z += (target.z - entry.model.position.z) * blend;
            entry.model.position.y = meadowHeight(entry.model.position.x, entry.model.position.z);
            const turn = Math.atan2(Math.sin(target.heading - entry.model.rotation.y), Math.cos(target.heading - entry.model.rotation.y));
            entry.model.rotation.y += turn * blend;
            entry.model.userData.rightArm.rotation.z = target.waving ? 2.2 : 0;
        });
    }

    async function updateLivePresence(action, id) {
        return request('/api/pet-studio/presence', { method: 'POST', body: livePayload(action, id) });
    }

    async function heartbeatLive() {
        if (!liveId || liveBusy) return;
        const generation = liveGeneration;
        const id = liveId;
        const section = meadowSection.value;
        liveBusy = true;
        try {
            const data = await updateLivePresence('update', id);
            if (generation !== liveGeneration || section !== meadowSection.value) return;
            showLivePlayers(data.players);
            document.getElementById('meadow-live-status').textContent = `Live sharing is on. ${data.players.length} other live players in this section.`;
        } catch (error) {
            if (generation !== liveGeneration) return;
            console.error('Could not update live meadow:', error);
            leaveLive(false);
            document.getElementById('meadow-live-status').textContent = `${error.message || 'Live meadow unavailable.'} Join again.`;
        } finally {
            liveBusy = false;
        }
    }

    async function joinLive() {
        if (!explorer || liveId || liveBusy) return;
        const generation = ++liveGeneration;
        const section = meadowSection.value;
        liveBusy = true;
        document.getElementById('meadow-live-join').disabled = true;
        document.getElementById('meadow-live-status').textContent = 'Joining live meadow...';
        try {
            const data = await updateLivePresence('join');
            if (generation !== liveGeneration || document.hidden || !meadowViewport.clientWidth) {
                await updateLivePresence('leave', data.presence_id);
                return;
            }
            liveId = data.presence_id;
            showLivePlayers(section === meadowSection.value ? data.players : []);
            document.getElementById('meadow-live-leave').disabled = false;
            document.getElementById('meadow-live-wave').disabled = false;
            document.getElementById('meadow-fullscreen-wave').disabled = false;
            document.getElementById('meadow-live-status').textContent = `Live sharing is on. ${data.players.length} other live players in this section.`;
            liveTimer = window.setInterval(heartbeatLive, 3000);
        } catch (error) {
            if (generation !== liveGeneration) return;
            console.error('Could not join live meadow:', error);
            document.getElementById('meadow-live-status').textContent = error.message || 'Could not join live meadow.';
        } finally {
            liveBusy = false;
            document.getElementById('meadow-live-join').disabled = Boolean(liveId);
        }
    }

    function leaveLive(notify = true) {
        ++liveGeneration;
        const id = liveId;
        liveId = null;
        window.clearInterval(liveTimer);
        liveTimer = null;
        clearLivePlayers();
        document.getElementById('meadow-live-join').disabled = false;
        document.getElementById('meadow-live-leave').disabled = true;
        document.getElementById('meadow-live-wave').disabled = true;
        document.getElementById('meadow-fullscreen-wave').disabled = true;
        if (notify) document.getElementById('meadow-live-status').textContent = 'Live sharing is off.';
        if (id) {
            updateLivePresence('leave', id).catch(error => {
                console.error('Could not leave live meadow:', error);
                document.getElementById('meadow-live-status').textContent = 'Could not confirm leaving. Your presence will expire after 45 seconds.';
            });
        }
    }

    async function waveLive() {
        if (!liveId || liveBusy) return;
        const generation = liveGeneration;
        const section = meadowSection.value;
        liveBusy = true;
        try {
            const data = await updateLivePresence('wave', liveId);
            if (generation !== liveGeneration || section !== meadowSection.value) return;
            showLivePlayers(data.players);
            document.getElementById('meadow-live-status').textContent = 'You waved to live players in this section!';
        } catch (error) {
            if (generation !== liveGeneration) return;
            console.error('Could not wave to live players:', error);
            leaveLive(false);
            document.getElementById('meadow-live-status').textContent = `${error.message || 'Live meadow unavailable.'} Join again.`;
        } finally {
            liveBusy = false;
        }
    }

    function stopMeadowGame(message) {
        if (meadowGame) {
            meadowGame.markers.forEach(marker => {
                meadowScene.remove(marker.model);
                dispose(marker.model);
            });
            meadowGame = null;
        }
        document.getElementById('meadow-game-clock').textContent = '';
        document.getElementById('meadow-game-status').textContent = message;
        document.getElementById('meadow-game-stop').disabled = true;
        document.getElementById('meadow-fullscreen-stop').disabled = true;
    }

    function startMeadowGame(type) {
        if (!meadowScene || !explorer) return;
        stopMeadowGame('');
        const points = type === 'stars'
            ? [[-5, 5], [0, 2], [6, -4], [12, 3], [-7, -6]]
            : [[-6, 0], [9, -7], [0, -16]];
        const markers = points.map(([x, z]) => {
            const model = new THREE.Mesh(
                new THREE.OctahedronGeometry(0.7),
                new THREE.MeshBasicMaterial({ color: type === 'stars' ? 0x7d55d8 : 0x13a99c })
            );
            model.position.set(x, meadowHeight(x, z) + 1.2, z);
            meadowScene.add(model);
            return { x, z, model, found: false };
        });
        if (type === 'dash') markers.forEach((marker, index) => { marker.model.visible = index === 0; });
        meadowGame = { type, markers, found: 0, end: performance.now() + 60000, lastSecond: -1 };
        document.getElementById('meadow-game-stop').disabled = false;
        document.getElementById('meadow-fullscreen-stop').disabled = false;
        document.getElementById('meadow-game-status').textContent = type === 'stars'
            ? 'Star Hunt: collect all five purple stars in 60 seconds.'
            : 'Meadow Dash: reach the three teal checkpoints in order in 60 seconds.';
    }

    function updateMeadowGame(time) {
        if (!meadowGame) return;
        const seconds = Math.max(0, Math.ceil((meadowGame.end - time) / 1000));
        if (seconds !== meadowGame.lastSecond) {
            meadowGame.lastSecond = seconds;
            document.getElementById('meadow-game-clock').textContent = `${seconds} seconds left`;
        }
        if (!seconds) {
            stopMeadowGame('Time is up. Try again!');
            return;
        }
        for (const marker of meadowGame.markers) {
            if (marker.found || !marker.model.visible) continue;
            marker.model.rotation.y = meadowReducedMotion.checked ? 0 : time / 1000;
            if (Math.hypot(explorer.position.x - marker.x, explorer.position.z - marker.z) >= 1.5) continue;
            marker.found = true;
            marker.model.visible = false;
            meadowGame.found++;
            if (meadowGame.found === meadowGame.markers.length) {
                const gameKey = meadowGame.type === 'stars' ? 'pet-star-hunt' : 'pet-meadow-dash';
                stopMeadowGame('You finished! Great exploring!');
                if (window.reportBossCompletion) window.reportBossCompletion(gameKey);
                if (window.submitLeaderboardScore) window.submitLeaderboardScore(1, gameKey);
                return;
            }
            if (meadowGame.type === 'dash') meadowGame.markers[meadowGame.found].model.visible = true;
            document.getElementById('meadow-game-status').textContent = `${meadowGame.found} of ${meadowGame.markers.length} markers found.`;
        }
    }

    function createWaveEffect() {
        const effect = new THREE.Group();
        const geometry = new THREE.OctahedronGeometry(0.14);
        const material = new THREE.MeshBasicMaterial({ color: 0xffd752 });
        for (let i = 0; i < 3; i++) {
            const sparkle = new THREE.Mesh(geometry, material);
            const angle = i * Math.PI * 2 / 3;
            sparkle.position.set(Math.cos(angle) * 1.2, 3.2 + i * 0.15, Math.sin(angle) * 1.2);
            effect.add(sparkle);
        }
        effect.visible = false;
        return effect;
    }

    function removeMeadowBot(announce = true) {
        if (!meadowBot) return;
        meadowScene.remove(meadowBot.model);
        meadowBot.label.material.map.dispose();
        dispose(meadowBot.model);
        meadowBot = null;
        if (announce) {
            document.getElementById('meadow-bot-create').textContent = 'Create bot';
            document.getElementById('meadow-bot-remove').disabled = true;
            document.getElementById('meadow-bot-status').textContent = 'Bot removed.';
            document.getElementById('meadow-open-bot').textContent = 'Get a bot';
            document.getElementById('meadow-bot-game-status').textContent = 'A free friend for your adventure!';
        }
    }

    function createMeadowBot() {
        if (!meadowScene || !explorer || !pet) {
            document.getElementById('meadow-bot-status').textContent = 'The meadow is not ready yet. Please try again.';
            return false;
        }
        const name = document.getElementById('meadow-bot-name').value;
        const species = document.getElementById('meadow-bot-species').value;
        const color = document.getElementById('meadow-bot-color').value;
        const behavior = document.getElementById('meadow-bot-behavior').value;
        const model = window.PetStudioModels.createPet({ species, color });
        model.traverse(node => { if (node.isMesh) node.castShadow = true; });
        const label = makePlayerLabel(`Bot ${name}`);
        label.position.y = 3.6;
        model.add(label);
        const effect = createWaveEffect();
        model.add(effect);
        const x = meadowBot ? meadowBot.model.position.x : THREE.MathUtils.clamp(explorer.position.x + 2 * (Math.cos(meadowYaw) - Math.sin(meadowYaw)), -35, 35);
        const z = meadowBot ? meadowBot.model.position.z : THREE.MathUtils.clamp(explorer.position.z - 2 * (Math.sin(meadowYaw) + Math.cos(meadowYaw)), -35, 35);
        model.position.set(x, meadowHeight(x, z), z);
        removeMeadowBot(false);
        meadowScene.add(model);
        meadowBot = { name, behavior, model, label, effect, waveUntil: 0 };
        document.getElementById('meadow-bot-create').textContent = 'Update bot';
        document.getElementById('meadow-bot-remove').disabled = false;
        document.getElementById('meadow-bot-status').textContent = `Bot ${name} is in the meadow. Change the settings and select Update bot to customize again.`;
        document.getElementById('meadow-open-bot').textContent = 'Customize bot';
        document.getElementById('meadow-bot-game-status').textContent = `Bot ${name} is ready!`;
        return true;
    }

    function updateMeadowBot(t, delta, time) {
        if (!meadowBot) return;
        const { model, effect, behavior } = meadowBot;
        const targetX = behavior === 'follow' ? explorer.position.x : Math.cos(t * 0.2) * 8;
        const targetZ = behavior === 'follow' ? explorer.position.z : Math.sin(t * 0.2) * 8;
        const dx = targetX - model.position.x;
        const dz = targetZ - model.position.z;
        const distance = Math.hypot(dx, dz);
        const step = Math.min(3 * delta, Math.max(0, distance - (behavior === 'follow' ? 2.5 : 0)));
        if (step > 0) {
            model.position.x += dx / distance * step;
            model.position.z += dz / distance * step;
            model.rotation.y = Math.atan2(dx, dz);
        }
        model.position.y = meadowHeight(model.position.x, model.position.z);
        const reduced = meadowReducedMotion.checked;
        const waving = meadowBot.waveUntil > time;
        model.userData.bodyGroup.position.y = reduced ? 0 : Math.sin(t * 4) * 0.04 + (waving ? 0.3 : 0);
        model.userData.headGroup.rotation.z = !reduced && waving ? Math.sin(t * 12) * 0.2 : 0;
        model.userData.tailGroup.rotation.y = reduced ? 0 : Math.sin(t * 3) * 0.2;
        effect.visible = waving;
        effect.rotation.y = reduced ? 0 : t * 2;
    }

    function wave(entry) {
        entry.waveUntil = performance.now() + 1200;
        meadowStatus.textContent = entry === meadowBot ? `You waved to bot ${entry.name}!` :
            entry.mine ? 'You waved to your companion!' : 'You waved to a meadow companion!';
    }

    function waveNearby() {
        if (!explorer) return;
        let nearest = null;
        let distance = 4;
        [...meadowPets, ...(meadowBot ? [meadowBot] : [])].forEach(entry => {
            const gap = Math.hypot(entry.model.position.x - explorer.position.x, entry.model.position.z - explorer.position.z);
            if (gap < distance) {
                nearest = entry;
                distance = gap;
            }
        });
        if (nearest) wave(nearest);
        else meadowStatus.textContent = 'Walk closer to a companion to wave, or use its button below.';
    }

    function updateGemDisplay() {
        const collected = meadowGems.filter(gem => gem.collected).length;
        meadowGems.forEach(gem => { if (gem.model) gem.model.visible = gemsReady && !gem.collected; });
        gemStatus.textContent = `${collected} of ${meadowGems.length} gems collected today. Each is worth 1 coin.`;
    }

    async function refreshGems() {
        if (gemsLoading || gemPending) return;
        gemsLoading = true;
        gemRefresh.disabled = true;
        try {
            const data = await request('/api/pet-studio/gems');
            meadowGems.forEach(gem => {
                gem.collected = data.collected.includes(gem.id);
                gem.blocked = false;
            });
            gemsReady = true;
            updateGemDisplay();
        } catch (error) {
            console.error('Could not load meadow gems:', error);
            gemsReady = false;
            meadowGems.forEach(gem => { if (gem.model) gem.model.visible = false; });
            gemStatus.textContent = error.message || 'Could not load gems. Try refreshing the gem trail.';
        } finally {
            gemsLoading = false;
            gemRefresh.disabled = false;
        }
    }

    async function collectGem(gem) {
        gemPending = true;
        gemRefresh.disabled = true;
        try {
            const result = await request('/api/pet-studio/gems', {
                method: 'POST',
                body: new URLSearchParams({ csrf_token: window.accountCoinContext.csrfToken, gem: gem.id })
            });
            gem.collected = true;
            updateGemDisplay();
            gemStatus.textContent += result.coins_awarded ? ' You earned 1 coin!' : ' You already collected this gem today.';
            document.getElementById('planet-coins').textContent = result.coin_balance;
            walletBalance = result.coin_balance;
            renderGear(ownedGear);
        } catch (error) {
            gem.blocked = true;
            console.error('Could not collect meadow gem:', error);
            gemStatus.textContent = `${error.message || 'Could not collect the gem.'} Move away and return to try again.`;
        } finally {
            gemPending = false;
            gemRefresh.disabled = false;
        }
    }

    async function refreshMeadow() {
        if (!meadowScene) return;
        const requestId = ++meadowRequest;
        meadowStatus.textContent = 'Loading meadow...';
        try {
            const data = await request(`/api/pet-studio/meadow?section=${encodeURIComponent(meadowSection.value)}`);
            if (requestId !== meadowRequest) return;
            meadowPets.forEach(entry => { meadowScene.remove(entry.model); dispose(entry.model); });
            meadowPets = [];
            meadowList.replaceChildren();
            const count = data.pets.length;
            data.pets.forEach((item, index) => {
                const model = window.PetStudioModels.createPet(modelConfig(item.appearance));
                model.traverse(node => { if (node.isMesh) node.castShadow = true; });
                const effect = createWaveEffect();
                model.add(effect);
                const columns = Math.max(1, Math.ceil(Math.sqrt(count)));
                const x = (index % columns - (columns - 1) / 2) * 4;
                const z = -4 - Math.floor(index / columns) * 4;
                model.position.set(x, 0, z);
                meadowScene.add(model);
                const entry = { model, effect, x, z, mine: item.mine, waveUntil: 0 };
                meadowPets.push(entry);
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = `${item.mine ? 'Your' : 'Meadow'} ${item.appearance.species}`;
                button.addEventListener('click', () => wave(entry));
                meadowList.appendChild(button);
            });
            meadowStatus.textContent = count ? `${count} saved companions. Choose one to wave.` : 'No saved companions in this section yet.';
        } catch (error) {
            if (requestId !== meadowRequest) return;
            console.error('Could not load companion meadow:', error);
            meadowStatus.textContent = error.message || 'Could not load the meadow.';
        }
    }

    function meadowHeight(x, z) {
        return Math.sin(x * 0.09) * 0.7 + Math.cos(z * 0.12) * 0.55 + Math.sin((x + z) * 0.08) * 0.35;
    }

    function createExplorer() {
        const group = new THREE.Group();
        const suit = new THREE.MeshStandardMaterial({ color: 0x277c97, roughness: 0.7 });
        group.userData.suit = suit;
        const trim = new THREE.MeshStandardMaterial({ color: 0x25364e, roughness: 0.55 });
        const helmet = new THREE.MeshStandardMaterial({ color: 0xe7eeed, roughness: 0.38, metalness: 0.1 });
        const visor = new THREE.MeshStandardMaterial({ color: 0x294e64, metalness: 0.65, roughness: 0.16 });
        const metal = new THREE.MeshStandardMaterial({ color: 0x99aeb2, metalness: 0.6, roughness: 0.35 });
        const sphereGeometry = new THREE.SphereGeometry(1, 16, 12);
        function sphere(parent, material, position, scale) {
            const mesh = new THREE.Mesh(sphereGeometry, material);
            mesh.position.set(...position);
            mesh.scale.set(...scale);
            parent.add(mesh);
            return mesh;
        }
        sphere(group, suit, [0, 1.4, 0], [0.37, 0.48, 0.23]);
        sphere(group, suit, [0, 1.05, 0], [0.31, 0.22, 0.22]);
        const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.32, 0.11, 16), trim);
        belt.position.y = 1.08;
        belt.scale.z = 0.75;
        group.add(belt);
        const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.11, 0.05), metal);
        buckle.position.set(0, 1.08, -0.24);
        group.add(buckle);

        const collar = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.06, 8, 24), metal);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = 1.81;
        group.add(collar);
        sphere(group, helmet, [0, 2.04, 0], [0.34, 0.37, 0.32]);
        sphere(group, trim, [0, 2.04, -0.25], [0.29, 0.23, 0.09]);
        sphere(group, visor, [0, 2.05, -0.30], [0.25, 0.19, 0.075]);
        sphere(group, helmet, [-0.11, 2.13, -0.363], [0.07, 0.025, 0.008]);

        const chest = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.23, 0.07), trim);
        chest.position.set(0, 1.48, -0.23);
        group.add(chest);
        const indicatorGeometry = new THREE.BoxGeometry(0.045, 0.035, 0.015);
        const indicatorColors = [
            new THREE.MeshBasicMaterial({ color: 0x9fe0dd }),
            new THREE.MeshBasicMaterial({ color: 0xf5c96e })
        ];
        [-0.08, 0, 0.08].forEach((x, index) => {
            const light = new THREE.Mesh(indicatorGeometry, indicatorColors[index === 1 ? 1 : 0]);
            light.position.set(x, 1.49, -0.273);
            group.add(light);
        });
        const pack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.25), helmet);
        pack.position.set(0, 1.42, 0.3);
        group.add(pack);
        const packPanel = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.49, 0.04), trim);
        packPanel.position.set(0, 1.43, 0.445);
        group.add(packPanel);
        [-0.21, 0.21].forEach(x => {
            const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.55, 10), metal);
            tank.position.set(x, 1.42, 0.37);
            group.add(tank);
        });

        function limb(x, y, isArm) {
            const pivot = new THREE.Group();
            pivot.position.set(x, y, 0);
            const width = isArm ? 0.13 : 0.16;
            sphere(pivot, suit, [0, -0.05, 0], [width * 1.1, 0.16, width]);
            sphere(pivot, suit, [0, -0.25, 0], [width, 0.24, width * 0.95]);
            sphere(pivot, trim, [0, -0.43, 0], [width * 0.9, 0.09, width * 0.9]);
            sphere(pivot, suit, [0, -0.59, 0], [width * 0.85, 0.20, width * 0.85]);
            if (isArm) {
                sphere(pivot, helmet, [0, -0.78, -0.01], [0.12, 0.14, 0.11]);
            } else {
                sphere(pivot, trim, [0, -0.81, -0.08], [0.15, 0.11, 0.25]);
            }
            group.add(pivot);
            return pivot;
        }
        group.userData.leftLeg = limb(-0.18, 0.93, false);
        group.userData.rightLeg = limb(0.18, 0.93, false);
        group.userData.leftArm = limb(-0.39, 1.67, true);
        group.userData.rightArm = limb(0.39, 1.67, true);
        group.position.set(0, meadowHeight(0, 10), 10);
        return group;
    }

    function createMeadowLandscape() {
        const terrain = new THREE.PlaneGeometry(90, 90, 70, 70);
        const positions = terrain.attributes.position;
        for (let i = 0; i < positions.count; i++) {
            positions.setZ(i, meadowHeight(positions.getX(i), -positions.getY(i)));
        }
        terrain.computeVertexNormals();
        const ground = new THREE.Mesh(
            terrain,
            new THREE.MeshStandardMaterial({ color: 0x7ccf7e, roughness: 1 })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        meadowScene.add(ground);
        const trailVertices = [];
        for (let z = -44; z < 44; z += 1) {
            const a = [-1.6, meadowHeight(-1.6, z) + 0.04, z];
            const b = [1.6, meadowHeight(1.6, z) + 0.04, z];
            const c = [-1.6, meadowHeight(-1.6, z + 1) + 0.04, z + 1];
            const d = [1.6, meadowHeight(1.6, z + 1) + 0.04, z + 1];
            trailVertices.push(...a, ...c, ...b, ...b, ...c, ...d);
        }
        const trailGeometry = new THREE.BufferGeometry();
        trailGeometry.setAttribute('position', new THREE.Float32BufferAttribute(trailVertices, 3));
        trailGeometry.computeVertexNormals();
        const trail = new THREE.Mesh(trailGeometry, new THREE.MeshStandardMaterial({ color: 0xd9c899, roughness: 1, side: THREE.DoubleSide }));
        meadowScene.add(trail);

        const trunkGeometry = new THREE.CylinderGeometry(0.28, 0.36, 2.1, 7);
        const crownGeometry = new THREE.ConeGeometry(1.7, 4.3, 8);
        const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x795338 });
        const crownMaterial = new THREE.MeshStandardMaterial({ color: 0x38865d });
        const treeCount = 32;
        const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, treeCount);
        const crowns = new THREE.InstancedMesh(crownGeometry, crownMaterial, treeCount);
        trunks.castShadow = true;
        crowns.castShadow = true;
        const transform = new THREE.Object3D();
        for (let i = 0; i < treeCount; i++) {
            const angle = i * Math.PI * 2 / treeCount;
            const radius = 30 + (i % 3) * 4;
            const x = Math.sin(angle) * radius;
            const z = Math.cos(angle) * radius;
            transform.position.set(x, meadowHeight(x, z) + 1.05, z);
            transform.scale.setScalar(1);
            transform.updateMatrix();
            trunks.setMatrixAt(i, transform.matrix);
            transform.position.y = meadowHeight(x, z) + 3.8;
            transform.scale.setScalar(0.85 + (i % 4) * 0.12);
            transform.updateMatrix();
            crowns.setMatrixAt(i, transform.matrix);
        }
        meadowScene.add(trunks, crowns);

        const flowerGeometry = new THREE.IcosahedronGeometry(0.18, 0);
        const flowerColors = [0xffe083, 0xf9a8d4, 0xffffff];
        flowerColors.forEach((color, colorIndex) => {
            const flowers = new THREE.InstancedMesh(
                flowerGeometry, new THREE.MeshStandardMaterial({ color }), 40
            );
            for (let i = 0; i < 40; i++) {
                const index = i * flowerColors.length + colorIndex;
                const angle = index * 2.4;
                const radius = 5 + (index % 23);
                const x = Math.sin(angle) * radius;
                const z = Math.cos(angle) * radius;
                transform.position.set(x, meadowHeight(x, z) + 0.2, z);
                transform.scale.setScalar(0.7 + (index % 4) * 0.12);
                transform.updateMatrix();
                flowers.setMatrixAt(i, transform.matrix);
            }
            meadowScene.add(flowers);
        });

        const hills = new THREE.MeshStandardMaterial({ color: 0x5cae78, roughness: 1 });
        for (let i = 0; i < 8; i++) {
            const hill = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), hills);
            const angle = i * Math.PI / 4;
            hill.position.set(Math.sin(angle) * 45, 0, Math.cos(angle) * 45);
            hill.scale.set(12, 4 + i % 3, 9);
            meadowScene.add(hill);
        }
        const sun = new THREE.Mesh(
            new THREE.SphereGeometry(3, 16, 12),
            new THREE.MeshBasicMaterial({ color: 0xffe99c })
        );
        sun.position.set(-32, 32, -60);
        meadowScene.add(sun);
        const pond = new THREE.Mesh(
            new THREE.CylinderGeometry(4.5, 4.5, 0.14, 24),
            new THREE.MeshStandardMaterial({ color: 0x4caec4, metalness: 0.15, roughness: 0.25 })
        );
        pond.scale.z = 0.7;
        pond.position.set(15, meadowHeight(15, -12) + 0.2, -12);
        meadowScene.add(pond);
        const rim = new THREE.Mesh(
            new THREE.TorusGeometry(4.5, 0.22, 6, 24),
            new THREE.MeshStandardMaterial({ color: 0xcbb995, roughness: 1 })
        );
        rim.rotation.x = -Math.PI / 2;
        rim.scale.y = 0.7;
        rim.position.copy(pond.position);
        meadowScene.add(rim);

        const gemGeometry = new THREE.OctahedronGeometry(0.65);
        const gemMaterial = new THREE.MeshStandardMaterial({ color: 0xffc936, emissive: 0x8c5a00, emissiveIntensity: 0.35, metalness: 0.5, roughness: 0.25 });
        const gemRingGeometry = new THREE.TorusGeometry(0.9, 0.06, 6, 20);
        const gemRingMaterial = new THREE.MeshBasicMaterial({ color: 0xffe58c });
        meadowGems.forEach(gem => {
            const model = new THREE.Group();
            model.add(new THREE.Mesh(gemGeometry, gemMaterial));
            const ring = new THREE.Mesh(gemRingGeometry, gemRingMaterial);
            ring.rotation.x = Math.PI / 2;
            model.add(ring);
            model.position.set(gem.x, meadowHeight(gem.x, gem.z) + 1.15, gem.z);
            model.visible = false;
            gem.model = model;
            meadowScene.add(model);
        });

        const gazebo = new THREE.Group();
        const wood = new THREE.MeshStandardMaterial({ color: 0x94684c, roughness: 0.9 });
        const roof = new THREE.MeshStandardMaterial({ color: 0xb85e72, roughness: 0.7 });
        const platform = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.4, 8), wood);
        platform.position.y = 0.2;
        gazebo.add(platform);
        for (let i = 0; i < 8; i++) {
            const angle = i * Math.PI / 4;
            const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 3.6, 8), wood);
            pillar.position.set(Math.sin(angle) * 2.8, 2, Math.cos(angle) * 2.8);
            gazebo.add(pillar);
        }
        const gazeboRoof = new THREE.Mesh(new THREE.ConeGeometry(3.7, 2.1, 8), roof);
        gazeboRoof.position.y = 4.65;
        gazebo.add(gazeboRoof);
        gazebo.position.set(-14, meadowHeight(-14, -10), -10);
        gazebo.traverse(node => { if (node.isMesh) { node.castShadow = true; node.receiveShadow = true; } });
        meadowScene.add(gazebo);

        const cloudMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
        for (let i = 0; i < 6; i++) {
            const cloud = new THREE.Group();
            for (let puff = 0; puff < 4; puff++) {
                const part = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 1), cloudMaterial);
                part.position.set(puff * 1.4 - 2, (puff % 2) * 0.5, 0);
                cloud.add(part);
            }
            cloud.position.set(-32 + i * 12, 17 + (i % 3) * 2, -28 - (i % 2) * 9);
            meadowScene.add(cloud);
        }

        explorer = createExplorer();
        explorer.traverse(node => { if (node.isMesh) node.castShadow = true; });
        meadowScene.add(explorer);
    }

    function createMeadowDecor(type) {
        const group = new THREE.Group();
        const material = color => new THREE.MeshStandardMaterial({ color, roughness: 0.78 });
        if (type === 'bed') {
            const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.58, 0.2, 20), material(0xf4a7c2));
            cushion.position.y = 0.14;
            const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.12, 8, 24), material(0x1f5a64));
            rim.rotation.x = Math.PI / 2;
            rim.position.y = 0.2;
            group.add(cushion, rim);
        } else if (type === 'bowls') {
            const stand = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.18, 0.5), material(0x92400e));
            stand.position.y = 0.14;
            const bowl = new THREE.CylinderGeometry(0.2, 0.15, 0.12, 14);
            const food = new THREE.Mesh(bowl, material(0xd97a2e));
            food.position.set(-0.22, 0.29, 0);
            const water = new THREE.Mesh(bowl, material(0x38bdf8));
            water.position.set(0.22, 0.29, 0);
            group.add(stand, food, water);
        } else if (type === 'flowers') {
            for (let index = 0; index < 5; index++) {
                const angle = index * Math.PI * 0.4;
                const x = Math.cos(angle) * 0.35;
                const z = Math.sin(angle) * 0.35;
                const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.3, 6), material(0x15803d));
                stem.position.set(x, 0.15, z);
                const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), material([0xfb7185, 0xfacc15, 0xc084fc][index % 3]));
                bloom.position.set(x, 0.34, z);
                group.add(stem, bloom);
            }
        } else if (type === 'stones') {
            for (let index = 0; index < 3; index++) {
                const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.09, 10), material(0x94a3b8));
                stone.position.set((index - 1) * 0.34, 0.05, index % 2 ? 0.15 : -0.15);
                group.add(stone);
            }
        } else if (type === 'hoop') {
            const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.12, 0.32), material(0x334155));
            base.position.y = 0.06;
            const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.07, 8, 20), material(0xd97a2e));
            hoop.position.y = 0.68;
            group.add(base, hoop);
        } else if (type === 'lantern') {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.1, 8), material(0x78350f));
            post.position.y = 0.55;
            const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), material(0xfacc15));
            lamp.position.y = 1.25;
            group.add(post, lamp);
        } else if (type === 'tree') {
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.15, 8), material(0x78350f));
            trunk.position.y = 0.58;
            const crown = new THREE.Mesh(new THREE.SphereGeometry(0.78, 12, 10), material(0x22a06b));
            crown.position.y = 1.5;
            group.add(trunk, crown);
        }
        group.traverse(node => { if (node.isMesh) node.castShadow = true; });
        return group;
    }

    function buildDecorGrid() {
        decorGridGroup = new THREE.Group();
        decorItemsGroup = new THREE.Group();
        decorGridGroup.visible = false;
        meadowScene.add(decorGridGroup, decorItemsGroup);
        const tileGeometry = new THREE.PlaneGeometry(decorTileSize - 0.1, decorTileSize - 0.1);
        for (let row = 0; row < decorGridSize; row++) {
            for (let col = 0; col < decorGridSize; col++) {
                const x = -decorGridHalfSpan + (col + 0.5) * decorTileSize;
                const z = -decorGridHalfSpan + (row + 0.5) * decorTileSize;
                const tile = new THREE.Mesh(tileGeometry, new THREE.MeshBasicMaterial({
                    color: (row + col) % 2 ? 0xfef08a : 0xffffff,
                    transparent: true,
                    opacity: 0.3,
                    side: THREE.DoubleSide
                }));
                tile.rotation.x = -Math.PI / 2;
                tile.position.set(x, meadowHeight(x, z) + 0.06, z);
                tile.userData = { row, col, x, z };
                decorGridGroup.add(tile);
                decorTileMeshes.push(tile);
            }
        }
        renderMeadowDecor();
    }

    function renderMeadowDecor() {
        if (!decorItemsGroup) return;
        decorItemsGroup.children.forEach(dispose);
        decorItemsGroup.clear();
        Object.entries(meadowGrid).forEach(([cell, entry]) => {
            const [row, col] = cell.split('_').map(Number);
            if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row > 7 || col < 0 || col > 7) return;
            const x = -decorGridHalfSpan + (col + 0.5) * decorTileSize;
            const z = -decorGridHalfSpan + (row + 0.5) * decorTileSize;
            const item = createMeadowDecor(entry.type);
            item.position.set(x, meadowHeight(x, z), z);
            item.rotation.y = entry.rotY || 0;
            decorItemsGroup.add(item);
        });
    }

    function rotateMeadowDecor() {
        decorRotation = (decorRotation + 1) % 4;
        document.getElementById('meadow-decor-angle').textContent = String(decorRotation * 90);
    }

    function setDecorateMode(enabled) {
        decorateMode = enabled;
        document.getElementById('meadow-decorate-toggle').setAttribute('aria-pressed', String(enabled));
        document.getElementById('meadow-decorate-toggle').textContent = `Decorate Grid Mode: ${enabled ? 'On' : 'Off'}`;
        if (decorGridGroup) decorGridGroup.visible = enabled;
        if (enabled) {
            meadowKeys.clear();
            meadowVelocity.x = meadowVelocity.z = 0;
            document.getElementById('meadow-decor-status').textContent = 'Grid mode is on. Click a lawn tile to place or remove an item.';
        } else {
            document.getElementById('meadow-decor-status').textContent = 'Grid decoration is off.';
        }
    }

    async function saveMeadowGrid() {
        try {
            localStorage.setItem('pet_planet_meadow_grid_v1', JSON.stringify(meadowGrid));
        } catch (error) {
            console.warn('Could not save the local meadow grid fallback:', error);
        }
        try {
            await request('/api/pet-studio/profile', {
                method: 'POST',
                body: new URLSearchParams({
                    csrf_token: window.accountCoinContext.csrfToken,
                    appearance: JSON.stringify(appearance())
                })
            });
            document.getElementById('meadow-decor-status').textContent = 'Meadow layout saved to your account.';
        } catch (error) {
            console.error('Could not sync meadow layout:', error);
            document.getElementById('meadow-decor-status').textContent =
                'Your layout is saved on this device, but account sync failed. Sign in again and retry.';
        }
    }

    function handleDecorGridClick(event) {
        const bounds = meadowViewport.getBoundingClientRect();
        const pointer = new THREE.Vector2(
            ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
            -((event.clientY - bounds.top) / bounds.height) * 2 + 1
        );
        const ray = new THREE.Raycaster();
        ray.setFromCamera(pointer, meadowCamera);
        const hit = ray.intersectObjects(decorTileMeshes, false)[0];
        if (!hit) return;
        const { row, col } = hit.object.userData;
        const cell = `${row}_${col}`;
        const type = document.getElementById('meadow-decor-item').value;
        if (type === 'eraser') {
            delete meadowGrid[cell];
        } else {
            meadowGrid[cell] = { type, rotY: decorRotation * Math.PI / 2 };
        }
        renderMeadowDecor();
        saveMeadowGrid();
    }

    async function init() {
        try {
            if (!window.THREE || !window.PetStudioModels) throw new Error('The 3D studio could not load. Check your connection and refresh.');
            scene = new THREE.Scene();
            camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            viewport.appendChild(renderer.domElement);
            scene.add(new THREE.AmbientLight(0xffffff, 0.75));
            const light = new THREE.DirectionalLight(0xffffff, 0.8);
            light.position.set(3, 6, 5);
            scene.add(light);
            meadowScene = new THREE.Scene();
            meadowCamera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
            meadowCameraTarget = new THREE.Vector3();
            meadowScene.background = new THREE.Color(0xb6e6ff);
            meadowScene.fog = new THREE.Fog(0xb6e6ff, 35, 100);
            meadowCamera.position.set(0, 2.3, 10);
            meadowRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            meadowRenderer.shadowMap.enabled = true;
            meadowRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
            applyMeadowQuality();
            meadowViewport.appendChild(meadowRenderer.domElement);
            meadowScene.add(new THREE.HemisphereLight(0xe4f6ff, 0x557852, 0.7));
            const meadowLight = new THREE.DirectionalLight(0xffffff, 0.8);
            meadowLight.position.set(-20, 32, 18);
            meadowLight.castShadow = true;
            meadowLight.shadow.mapSize.set(1024, 1024);
            Object.assign(meadowLight.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 100 });
            meadowScene.add(meadowLight);
            createMeadowLandscape();
            try {
                const localGrid = JSON.parse(localStorage.getItem('pet_planet_meadow_grid_v1') || '{}');
                if (validMeadowGrid(localGrid)) meadowGrid = localGrid;
            } catch (error) {
                console.warn('Could not load the local meadow grid fallback:', error);
            }
            buildDecorGrid();
            resize();
            window.addEventListener('resize', resize);
            const [state, inventory] = await Promise.all([
                request('/api/pet-studio/profile'),
                request('/api/account/character')
            ]);
            if (state.appearance) applyAppearance(state.appearance);
            renderMeadowDecor();
            window.dispatchEvent(new CustomEvent('account-character-updated', { detail: inventory }));
            rebuild();
            requestAnimationFrame(render);
            save.disabled = false;
            status.textContent = state.appearance ? 'Your saved companion is ready.' : 'Design a companion, then save it to your account.';
            meadowSection.value = controls.section.value;
            refreshMeadow();
            refreshGems();
        } catch (error) {
            console.error('Could not start companion studio:', error);
            status.textContent = error.message || 'Could not load the companion studio.';
            meadowStatus.textContent = error.message || 'Could not load the 3D meadow.';
        }
    }

    Object.values(controls).forEach(element => element.addEventListener('input', scheduleRebuild));
    morphKeys.forEach(key => document.getElementById(`studio-${key}`).addEventListener('input', scheduleRebuild));
    document.getElementById('studio-reset').addEventListener('click', () => {
        morphKeys.forEach(key => { document.getElementById(`studio-${key}`).value = '1'; });
        rebuild();
    });
    document.querySelectorAll('[data-studio-animation]').forEach(button => button.addEventListener('click', () => {
        animation = button.dataset.studioAnimation;
        document.querySelectorAll('[data-studio-animation]').forEach(option => {
            option.setAttribute('aria-pressed', String(option === button));
        });
    }));
    document.getElementById('studio-zoom-in').addEventListener('click', () => { zoom = Math.max(3.6, zoom - 0.6); });
    document.getElementById('studio-zoom-out').addEventListener('click', () => { zoom = Math.min(8.4, zoom + 0.6); });
    document.getElementById('studio-camera-reset').addEventListener('click', () => {
        yaw = 0.4;
        pitch = 0.12;
        zoom = 5.6;
    });
    document.getElementById('meadow-decorate-toggle').addEventListener('click', event => {
        setDecorateMode(event.currentTarget.getAttribute('aria-pressed') !== 'true');
    });
    document.getElementById('meadow-decor-rotate').addEventListener('click', rotateMeadowDecor);
    save.addEventListener('click', async () => {
        save.disabled = true;
        try {
            await request('/api/pet-studio/profile', {
                method: 'POST',
                body: new URLSearchParams({ csrf_token: window.accountCoinContext.csrfToken, appearance: JSON.stringify(appearance()) })
            });
            status.textContent = 'Companion saved to your account.';
            meadowSection.value = controls.section.value;
            refreshMeadow();
        } catch (error) {
            console.error('Could not save companion:', error);
            status.textContent = error.message || 'Could not save your companion.';
        } finally {
            save.disabled = false;
        }
    });
    viewport.addEventListener('pointerdown', event => {
        dragging = { x: event.clientX, y: event.clientY };
        viewport.setPointerCapture(event.pointerId);
    });
    viewport.addEventListener('pointermove', event => {
        if (!dragging) return;
        yaw += (event.clientX - dragging.x) * 0.01;
        pitch = Math.max(-0.5, Math.min(0.7, pitch + (event.clientY - dragging.y) * 0.01));
        dragging = { x: event.clientX, y: event.clientY };
    });
    viewport.addEventListener('pointerup', () => { dragging = null; });
    viewport.addEventListener('pointercancel', () => { dragging = null; });
    viewport.addEventListener('wheel', event => {
        event.preventDefault();
        zoom = Math.max(3.6, Math.min(8.4, zoom + event.deltaY * 0.004));
    }, { passive: false });
    meadowSection.addEventListener('change', refreshMeadow);
    meadowSection.addEventListener('change', () => {
        if (liveId) {
            clearLivePlayers();
            heartbeatLive();
        }
    });
    document.getElementById('studio-meadow-refresh').addEventListener('click', refreshMeadow);
    document.getElementById('meadow-live-join').addEventListener('click', joinLive);
    document.getElementById('meadow-live-leave').addEventListener('click', () => leaveLive());
    document.getElementById('meadow-live-wave').addEventListener('click', waveLive);
    const botDialog = document.getElementById('meadow-bot-dialog');
    const botSettings = document.getElementById('meadow-bot-settings');
    document.getElementById('meadow-bot-create').addEventListener('click', () => {
        if (createMeadowBot() && botDialog.open) botDialog.close();
    });
    document.getElementById('meadow-bot-remove').addEventListener('click', () => removeMeadowBot());
    document.getElementById('meadow-open-bot').addEventListener('click', () => {
        if (typeof botDialog.showModal !== 'function') {
            meadowStatus.textContent = 'Bot customization is above the meadow on this page.';
            return;
        }
        meadowKeys.clear();
        meadowPointerMoves.clear();
        meadowVelocity.x = meadowVelocity.z = 0;
        document.getElementById('meadow-bot-dialog-content').appendChild(botSettings);
        botDialog.showModal();
    });
    botDialog.addEventListener('close', () => {
        if (!botDialog.open) document.getElementById('meadow-bot-home').appendChild(botSettings);
    });
    const helpDialog = document.getElementById('meadow-help-dialog');
    document.getElementById('meadow-open-help').addEventListener('click', () => {
        if (typeof helpDialog.showModal !== 'function') {
            meadowStatus.textContent = 'Walk with W A S D or the walking buttons. Collect gems and play games in the meadow.';
            return;
        }
        meadowKeys.clear();
        meadowPointerMoves.clear();
        meadowVelocity.x = meadowVelocity.z = 0;
        helpDialog.showModal();
    });
    [botDialog, helpDialog].forEach(dialog => dialog.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            event.preventDefault();
            dialog.close();
        }
    }));
    document.getElementById('meadow-bot-go-to-game').addEventListener('click', event => {
        if (botDialog.open) {
            event.preventDefault();
            botDialog.close();
        }
    });
    document.getElementById('meadow-game-stars').addEventListener('click', () => startMeadowGame('stars'));
    document.getElementById('meadow-game-dash').addEventListener('click', () => startMeadowGame('dash'));
    document.getElementById('meadow-game-stop').addEventListener('click', () => stopMeadowGame('Game stopped.'));
    document.getElementById('meadow-fullscreen-stars').addEventListener('click', () => startMeadowGame('stars'));
    document.getElementById('meadow-fullscreen-dash').addEventListener('click', () => startMeadowGame('dash'));
    document.getElementById('meadow-fullscreen-stop').addEventListener('click', () => stopMeadowGame('Game stopped.'));
    document.getElementById('meadow-fullscreen-wave').addEventListener('click', waveLive);
    const meadowStage = document.getElementById('meadow-stage');
    const fullscreenButton = document.getElementById('meadow-fullscreen');
    if (!document.fullscreenEnabled || !meadowStage.requestFullscreen) {
        fullscreenButton.disabled = true;
        fullscreenButton.title = 'Full screen is not available in this browser.';
    }
    fullscreenButton.addEventListener('click', async () => {
        try {
            if (document.fullscreenElement === meadowStage) await document.exitFullscreen();
            else await meadowStage.requestFullscreen();
        } catch (error) {
            console.error('Could not change full-screen mode:', error);
            meadowStatus.textContent = 'Could not change full-screen mode. Continue in the regular meadow view.';
        }
    });
    document.addEventListener('fullscreenchange', () => {
        fullscreenButton.textContent = document.fullscreenElement === meadowStage ? 'Exit full screen' : 'Full screen';
        if (renderer && camera) resize();
    });
    const hudSources = [
        gemStatus, meadowStatus, document.getElementById('meadow-live-status'),
        document.getElementById('meadow-game-status'), document.getElementById('meadow-game-clock')
    ];
    const updateStageHud = () => {
        document.getElementById('meadow-stage-hud').textContent = hudSources.map(source => source.textContent).filter(Boolean).join(' | ');
        document.getElementById('meadow-game-brief').textContent = [
            document.getElementById('meadow-game-status').textContent,
            document.getElementById('meadow-game-clock').textContent
        ].filter(Boolean).join(' ');
    };
    const hudObserver = new MutationObserver(updateStageHud);
    hudSources.forEach(source => hudObserver.observe(source, { childList: true, characterData: true, subtree: true }));
    updateStageHud();
    window.addEventListener('studio-view-change', event => {
        if (event.detail === 'meadow') return;
        if (botDialog.open) botDialog.close();
        if (helpDialog.open) helpDialog.close();
        if (liveId || liveBusy) leaveLive();
        if (meadowGame) stopMeadowGame('Game stopped when you left the meadow.');
    });
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && (liveId || liveBusy)) leaveLive();
        if (document.hidden && meadowGame) stopMeadowGame('Game stopped when you left the page.');
    });
    window.addEventListener('pagehide', () => {
        if (liveId) navigator.sendBeacon('/api/pet-studio/presence', livePayload('leave', liveId));
    });
    gemRefresh.addEventListener('click', refreshGems);
    meadowQuality.addEventListener('change', applyMeadowQuality);
    meadowSuitColor.addEventListener('input', () => {
        if (explorer) explorer.userData.suit.color.set(meadowSuitColor.value);
    });
    document.getElementById('meadow-wave-nearby').addEventListener('click', waveNearby);
    document.getElementById('meadow-reset-position').addEventListener('click', () => {
        if (!explorer) return;
        meadowKeys.clear();
        meadowPointerMoves.clear();
        meadowVelocity.x = meadowVelocity.z = 0;
        meadowYaw = 0;
        meadowPitch = -0.08;
        explorer.position.set(0, meadowHeight(0, 10), 10);
        meadowCameraReady = false;
        meadowStatus.textContent = 'Returned to the meadow entrance.';
    });
    const mathQuestion = document.getElementById('studio-math-question');
    const mathStatus = document.getElementById('studio-math-status');
    const mathForm = document.getElementById('studio-math-form');
    const mathRead = document.getElementById('studio-math-read');
    let mathToken = null;
    document.getElementById('studio-math-new').addEventListener('click', async event => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
            const result = await request('/api/pet-studio/math', {
                method: 'POST',
                body: new URLSearchParams({ csrf_token: window.accountCoinContext.csrfToken, action: 'new' })
            });
            mathToken = result.token;
            mathQuestion.textContent = result.question;
            mathForm.hidden = false;
            mathRead.hidden = !('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window);
            document.getElementById('studio-math-answer').value = '';
            mathStatus.textContent = '';
        } catch (error) {
            console.error('Could not get a math question:', error);
            mathStatus.textContent = error.message || 'Could not get a question.';
        } finally {
            button.disabled = false;
        }
    });
    mathRead.addEventListener('click', () => {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(mathQuestion.textContent));
    });
    mathForm.addEventListener('submit', async event => {
        event.preventDefault();
        const submit = mathForm.querySelector('button');
        submit.disabled = true;
        try {
            const result = await request('/api/pet-studio/math', {
                method: 'POST',
                body: new URLSearchParams({
                    csrf_token: window.accountCoinContext.csrfToken, action: 'answer',
                    token: mathToken, answer: document.getElementById('studio-math-answer').value
                })
            });
            mathToken = null;
            mathForm.hidden = true;
            mathRead.hidden = true;
            mathStatus.textContent = `Correct! You earned ${result.coins_awarded} coins.`;
            document.getElementById('planet-coins').textContent = result.coin_balance;
            walletBalance = result.coin_balance;
            renderGear(ownedGear);
        } catch (error) {
            console.error('Could not check or update math reward:', error);
            mathStatus.textContent = error.message || 'Could not check your answer.';
        } finally {
            submit.disabled = false;
        }
    });
    function selectMeadowPet(event) {
        if (!meadowCamera) return;
        const bounds = meadowViewport.getBoundingClientRect();
        const pointer = new THREE.Vector2(
            ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
            -((event.clientY - bounds.top) / bounds.height) * 2 + 1
        );
        const ray = new THREE.Raycaster();
        ray.setFromCamera(pointer, meadowCamera);
        const entries = [...meadowPets, ...(meadowBot ? [meadowBot] : [])];
        const hit = ray.intersectObjects(entries.map(entry => entry.model), true)[0];
        if (!hit) return;
        const entry = entries.find(item => {
            let node = hit.object;
            while (node && node !== item.model) node = node.parent;
            return node === item.model;
        });
        if (entry) wave(entry);
    }

    meadowViewport.addEventListener('pointerdown', event => {
        meadowViewport.focus();
        meadowDrag = { x: event.clientX, y: event.clientY, distance: 0 };
        meadowViewport.setPointerCapture(event.pointerId);
    });
    meadowViewport.addEventListener('pointermove', event => {
        if (!meadowDrag) return;
        const dx = event.clientX - meadowDrag.x;
        const dy = event.clientY - meadowDrag.y;
        meadowDrag.distance += Math.hypot(dx, dy);
        meadowYaw -= dx * 0.005;
        meadowPitch = THREE.MathUtils.clamp(meadowPitch - dy * 0.005, -0.8, 0.8);
        meadowDrag.x = event.clientX;
        meadowDrag.y = event.clientY;
    });
    meadowViewport.addEventListener('pointerup', event => {
        if (meadowDrag && meadowDrag.distance < 6) {
            if (decorateMode) handleDecorGridClick(event);
            else selectMeadowPet(event);
        }
        meadowDrag = null;
    });
    meadowViewport.addEventListener('pointercancel', () => { meadowDrag = null; });
    const keyMoves = {
        w: 'forward', s: 'back', a: 'left', d: 'right',
        ArrowUp: 'forward', ArrowDown: 'back', ArrowLeft: 'turn-left', ArrowRight: 'turn-right'
    };
    meadowViewport.addEventListener('keydown', event => {
        if (event.key.toLowerCase() === 'r' && decorateMode) {
            event.preventDefault();
            rotateMeadowDecor();
            return;
        }
        if (event.key.toLowerCase() === 'e' && !event.repeat) {
            event.preventDefault();
            waveNearby();
            return;
        }
        const move = keyMoves[event.key] || keyMoves[event.key.toLowerCase()];
        if (move) { event.preventDefault(); meadowKeys.add(move); }
    });
    meadowViewport.addEventListener('keyup', event => {
        const move = keyMoves[event.key] || keyMoves[event.key.toLowerCase()];
        if (move) { event.preventDefault(); meadowKeys.delete(move); }
    });
    meadowViewport.addEventListener('blur', () => meadowKeys.clear());
    window.addEventListener('blur', () => {
        meadowKeys.clear();
        meadowPointerMoves.clear();
    });
    document.querySelectorAll('[data-meadow-move]').forEach(button => {
        button.addEventListener('pointerdown', event => {
            event.preventDefault();
            button.setPointerCapture(event.pointerId);
            meadowPointerMoves.set(event.pointerId, button.dataset.meadowMove);
        });
        const release = event => meadowPointerMoves.delete(event.pointerId);
        button.addEventListener('pointerup', release);
        button.addEventListener('pointercancel', release);
        button.addEventListener('lostpointercapture', release);
        button.addEventListener('keydown', event => {
            if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); meadowKeys.add(button.dataset.meadowMove); }
        });
        button.addEventListener('keyup', event => {
            if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); meadowKeys.delete(button.dataset.meadowMove); }
        });
        button.addEventListener('blur', () => meadowKeys.delete(button.dataset.meadowMove));
    });
    init();
})();
