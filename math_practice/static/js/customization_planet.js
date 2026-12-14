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
    if (!shop) return;
    const cards = Array.from(shop.querySelectorAll('.shop-item'));
    const status = document.getElementById('hangar-status');
    let inventory = null;
    let busy = false;

    function render() {
        document.getElementById('hangar-coins').textContent = inventory.coins;
        const gear = inventory.equipped.gear;
        const character = inventory.equipped.character;
        const names = Object.fromEntries(cards.map(card => [card.dataset.id, card.querySelector('strong').textContent]));
        document.getElementById('explorer-description').textContent =
            `${names[character] || 'Explorer'} · ${[gear['character:color'], gear['character:skin'], gear['character:hat']].filter(Boolean).map(id => names[id] || id).join(' · ') || 'Starter outfit'}`;
        const suits = { 'aurora-color': '#34d399', 'ocean-color': '#38bdf8', 'crystal-skin': '#c084fc' };
        const faces = { 'alien-explorer': '#86efac', 'ion-pilot': '#5eead4', 'galaxy-engineer': '#fbbf24', 'stellar-ninja': '#a5b4fc' };
        document.getElementById('explorer-suit').setAttribute('fill', suits[gear['character:color']] || suits[gear['character:skin']] || '#cbd5e1');
        document.getElementById('explorer-crystal').style.display = gear['character:skin'] === 'crystal-skin' ? '' : 'none';
        document.getElementById('explorer-face').setAttribute('fill', faces[character] || '#5eead4');
        const selectedHat = gear['character:hat'];
        for (const [id, item] of [['hat-spex', 'sun-spex'], ['hat-helmet', 'orbit-helmet'], ['hat-crown', 'cosmic-crown']]) {
            document.getElementById(id).style.display = selectedHat === item ? '' : 'none';
        }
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

    cards.forEach(card => card.querySelector('button').addEventListener('click', async () => {
        if (!inventory || busy) return;
        const { id, type, slot } = card.dataset;
        const owned = inventory.owned[type].includes(id);
        const equipped = type === 'character' ? inventory.equipped.character === id : inventory.equipped.gear[slot] === id;
        busy = true;
        render();
        try {
            const data = await request('/api/account/character/action', {
                method: 'POST',
                body: new URLSearchParams({
                    csrf_token: window.accountCoinContext.csrfToken, item_type: type,
                    item_key: id, action: equipped ? 'unequip' : owned ? 'equip' : 'buy'
                })
            });
            setInventory(data);
            status.textContent = `${card.querySelector('strong').textContent} ${equipped ? 'removed' : owned ? 'equipped' : 'purchased and equipped'}.`;
        } catch (error) {
            console.error('Could not update hangar inventory:', error);
            status.textContent = error.message;
        } finally {
            busy = false;
            render();
        }
    }));

    request('/api/account/character').then(data => {
        setInventory(data);
        status.textContent = 'Choose an item to buy or equip.';
    }).catch(error => {
        console.error('Could not load hangar inventory:', error);
        status.textContent = error.message;
    });
})();
