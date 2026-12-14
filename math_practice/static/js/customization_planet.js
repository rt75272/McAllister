(() => {
    const host = document.getElementById('hangar-ship');
    const shipStatus = document.getElementById('ship-preview-status');
    try {
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
        camera.position.set(3.8, 3, 5);
        camera.lookAt(0, 0, 0);
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        host.appendChild(renderer.domElement);
        scene.add(new THREE.AmbientLight(0xffffff, 0.8));
        const light = new THREE.DirectionalLight(0xffffff, 0.9);
        light.position.set(4, 6, 3);
        scene.add(light);
        const ship = new THREE.Group();
        scene.add(ship);
        window.initShipCustomizer(ship, renderer.domElement);
        const resize = () => {
            const width = host.clientWidth;
            const height = host.clientHeight;
            if (!width || !height) return;
            renderer.setSize(width, height, false);
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
        };
        window.addEventListener('resize', resize);
        resize();
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
        const animate = () => {
            if (!reduced.matches) ship.rotation.y += 0.005;
            renderer.render(scene, camera);
            requestAnimationFrame(animate);
        };
        animate();
    } catch (error) {
        console.error('Could not start ship preview:', error);
        shipStatus.textContent = 'The ship preview could not start. You can still use the shop and customize your ship in space flight.';
    }

    const shop = document.getElementById('hangar-shop');
    const cards = shop ? Array.from(shop.querySelectorAll('.shop-item')) : [];
    const status = document.getElementById('hangar-status');
    const wardrobeStatus = document.getElementById('wardrobe-status');
    const catalog = JSON.parse(document.getElementById('wardrobe-catalog').textContent);
    const names = Object.fromEntries(catalog.map(item => [item.id, item.name]));
    const signedIn = Boolean(window.accountCoinContext && shop);
    const controls = [
        { element: document.getElementById('wardrobe-character'), type: 'character', slot: 'character' },
        { element: document.getElementById('wardrobe-face'), type: 'gear', slot: 'character:face' },
        { element: document.getElementById('wardrobe-hair'), type: 'gear', slot: 'character:hair' },
        { element: document.getElementById('wardrobe-eyes'), type: 'gear', slot: 'character:eyes' },
        { element: document.getElementById('wardrobe-color'), type: 'gear', slot: 'character:color' },
        { element: document.getElementById('wardrobe-skin'), type: 'gear', slot: 'character:skin' },
        { element: document.getElementById('wardrobe-hat'), type: 'gear', slot: 'character:hat' }
    ];
    let inventory = null;
    let busy = false;

    function render() {
        if (signedIn) document.getElementById('hangar-coins').textContent = inventory.coins;
        const gear = inventory.equipped.gear;
        const character = inventory.equipped.character;
        document.getElementById('explorer-description').textContent =
            `${names[character] || 'Explorer'} · ${[gear['character:face'], gear['character:hair'], gear['character:eyes'], gear['character:color'], gear['character:skin'], gear['character:hat']].filter(Boolean).map(id => names[id] || id).join(' · ') || 'Starter outfit'}`;
        const suits = { 'aurora-color': '#34d399', 'ocean-color': '#38bdf8', 'crystal-skin': '#c084fc', 'explorer-suit-rose': '#fb7185', 'explorer-suit-violet': '#a78bfa' };
        const faces = { 'nova-cadet': '#fbbf77', 'rover-scout': '#c08457', 'alien-explorer': '#86efac', 'ion-pilot': '#5eead4', 'galaxy-engineer': '#fbbf24', 'stellar-ninja': '#a5b4fc' };
        const faceColors = { 'explorer-face-warm': '#fbbf77', 'explorer-face-deep': '#925636', 'explorer-face-mint': '#86efac' };
        const insignias = { 'nova-cadet': 'NC', 'rover-scout': 'RS', 'alien-explorer': 'AE', 'ion-pilot': 'IP', 'galaxy-engineer': 'GE', 'stellar-ninja': 'SN' };
        document.getElementById('explorer-suit').setAttribute('fill', suits[gear['character:color']] || suits[gear['character:skin']] || '#cbd5e1');
        document.getElementById('explorer-crystal').style.display = gear['character:skin'] === 'crystal-skin' ? '' : 'none';
        document.getElementById('explorer-face').setAttribute('fill', faceColors[gear['character:face']] || faces[character] || '#fbbf77');
        document.getElementById('explorer-insignia').textContent = insignias[character] || '';
        for (const [id, item] of [['hair-short', 'explorer-hair-short'], ['hair-curly', 'explorer-hair-curly'], ['hair-ponytail', 'explorer-hair-ponytail']]) {
            document.getElementById(id).style.display = gear['character:hair'] === item ? '' : 'none';
        }
        for (const [id, item] of [['eyes-default', undefined], ['eyes-happy', 'explorer-eyes-happy'], ['eyes-starry', 'explorer-eyes-starry']]) {
            document.getElementById(id).style.display = gear['character:eyes'] === item ? '' : 'none';
        }
        const selectedHat = gear['character:hat'];
        for (const [id, item] of [['hat-spex', 'sun-spex'], ['hat-helmet', 'orbit-helmet'], ['hat-crown', 'cosmic-crown']]) {
            document.getElementById(id).style.display = selectedHat === item ? '' : 'none';
        }
        controls.forEach(({ element, type, slot }) => {
            const items = catalog.filter(item => item.type === type && item.slot === slot && (item.cost === 0 || inventory.owned[type].includes(item.id)));
            const options = items.map(item => new Option(item.name, item.id));
            if (type === 'gear') options.unshift(new Option(
                ['character:face', 'character:eyes', 'character:color'].includes(slot) ? 'Default' : 'None', ''
            ));
            element.replaceChildren(...options);
            element.value = (type === 'character' ? character : gear[slot]) || '';
            element.disabled = busy || (type === 'gear' && items.length === 0);
        });
        cards.forEach(card => {
            const { id, type, slot, cost } = card.dataset;
            const owned = inventory.owned[type].includes(id);
            const equipped = type === 'character' ? character === id : gear[slot] === id;
            const button = card.querySelector('button');
            button.disabled = busy || (type === 'character' && equipped);
            button.textContent = equipped ? (type === 'character' ? 'Equipped' : 'Remove') : owned ? 'Equip' : `Buy & equip · ${cost} coins`;
            const remaining = Math.max(0, Number(cost) - inventory.coins);
            card.querySelector('.item-progress').textContent = owned ? 'Owned' : remaining ? `Save ${remaining} more coins` : 'Ready to buy';
        });
    }

    async function request(url, options = {}) {
        const response = await fetch(url, { credentials: 'same-origin', ...options });
        if (!response.headers.get('content-type')?.includes('application/json')) {
            throw new Error('Please sign in again to use the shop.');
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not update your inventory.');
        return data;
    }

    function setInventory(data) {
        inventory = data;
        render();
        window.dispatchEvent(new CustomEvent('account-character-updated', { detail: data }));
    }

    async function changeItem(id, type, action, messageTarget) {
        busy = true;
        render();
        messageTarget.textContent = 'Saving your choice…';
        try {
            const data = await request('/api/account/character/action', {
                method: 'POST',
                body: new URLSearchParams({
                    csrf_token: window.accountCoinContext.csrfToken, item_type: type,
                    item_key: id, action
                })
            });
            setInventory(data);
            const purchased = action === 'buy' && catalog.find(item => item.id === id).cost > 0;
            messageTarget.textContent = `${names[id]} ${action === 'unequip' ? 'removed' : purchased ? 'purchased and equipped' : 'equipped'}.`;
        } catch (error) {
            console.error('Could not update hangar inventory:', error);
            messageTarget.textContent = error.message;
        } finally {
            busy = false;
            render();
        }
    }

    controls.forEach(({ element, type, slot }) => element.addEventListener('change', () => {
        if (!inventory || busy) return;
        const selected = element.value;
        const current = type === 'character' ? inventory.equipped.character : inventory.equipped.gear[slot];
        if (selected === (current || '')) return;
        if (!signedIn) {
            if (type === 'character') inventory.equipped.character = selected;
            else if (selected) inventory.equipped.gear[slot] = selected;
            else delete inventory.equipped.gear[slot];
            render();
            wardrobeStatus.textContent = selected ? `${names[selected]} previewed for this visit.` : 'Gear removed from the preview.';
            return;
        }
        const action = !selected ? 'unequip' : inventory.owned[type].includes(selected) ? 'equip' : 'buy';
        changeItem(selected || current, type, action, wardrobeStatus);
    }));

    cards.forEach(card => card.querySelector('button').addEventListener('click', async () => {
        if (!inventory || busy) return;
        const { id, type, slot } = card.dataset;
        const owned = inventory.owned[type].includes(id);
        const equipped = type === 'character' ? inventory.equipped.character === id : inventory.equipped.gear[slot] === id;
        await changeItem(id, type, equipped ? 'unequip' : owned ? 'equip' : 'buy', status);
    }));

    if (signedIn) {
        request('/api/account/character').then(data => {
            setInventory(data);
            status.textContent = 'Choose an item to buy or equip.';
            wardrobeStatus.textContent = 'Choose an explorer, free appearance, or owned gear. More looks are available in the shop.';
        }).catch(error => {
            console.error('Could not load hangar inventory:', error);
            status.textContent = error.message;
            wardrobeStatus.textContent = error.message;
        });
    } else {
        const starters = catalog.filter(item => item.type === 'character' && item.cost === 0);
        const previewGear = catalog.filter(item => item.type === 'gear' && item.slot.startsWith('character:'));
        inventory = { owned: { character: starters.map(item => item.id), gear: previewGear.map(item => item.id) }, equipped: { character: starters[0].id, gear: {} } };
        render();
        wardrobeStatus.textContent = 'Try an explorer and preview gear. Sign in to buy gear and save your choices.';
    }
})();
