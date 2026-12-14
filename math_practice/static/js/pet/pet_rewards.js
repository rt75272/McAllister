(() => {
    const balance = document.getElementById('prize-ticket-balance');
    const status = document.getElementById('prize-shop-status');
    const buttons = Array.from(document.querySelectorAll('[data-prize-item]'));
    let inventory = null;
    let busy = false;

    function render(data) {
        inventory = data;
        balance.textContent = String(data.prize_tickets);
        buttons.forEach(button => {
            const owned = data.owned.gear.includes(button.dataset.prizeItem);
            button.disabled = busy || owned;
            button.textContent = button.dataset.label + (owned ? ' · Owned' : '');
        });
    }

    async function request(url, options = {}) {
        const response = await fetch(url, { ...options, redirect: 'error' });
        if (!response.headers.get('content-type')?.includes('application/json')) {
            throw new Error('Your session may have expired. Please sign in again.');
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not load prizes.');
        return data;
    }

    buttons.forEach(button => {
        button.dataset.label = button.textContent;
        button.addEventListener('click', async () => {
            if (busy) return;
            busy = true;
            render(inventory);
            try {
                const data = await request('/api/account/character/prize', {
                    method: 'POST',
                    body: new URLSearchParams({
                        csrf_token: window.accountCoinContext.csrfToken,
                        item_key: button.dataset.prizeItem,
                    }),
                });
                render(data);
                status.textContent = 'Prize redeemed! Equip it in Customize My Animal.';
                window.dispatchEvent(new CustomEvent('account-character-updated', { detail: data }));
            } catch (error) {
                console.error('Could not redeem prize:', error);
                status.textContent = error.message || 'Could not redeem your prize. Please try again.';
            } finally {
                busy = false;
                render(inventory);
            }
        });
    });
    window.addEventListener('account-character-updated', event => {
        if (event.detail?.owned && Number.isInteger(event.detail.prize_tickets)) render(event.detail);
    });
    window.addEventListener('game-reward-earned', event => {
        if (inventory) render({ ...inventory, prize_tickets: event.detail.prize_tickets });
    });
    request('/api/account/character').then(data => {
        render(data);
        status.textContent = 'Choose a prize to exchange your tickets.';
    }).catch(error => {
        console.error('Could not load prizes:', error);
        status.textContent = error.message || 'Could not load prizes. Please refresh.';
    });

    const trickStatus = document.getElementById('trick-status');
    const trickButtons = Array.from(document.querySelectorAll('[data-trick]'));
    const names = { dance: 'Dance', sleep: 'Sleep', idle: 'Wake up' };
    let sequence = [];
    let position = 0;
    document.getElementById('trick-start').addEventListener('click', () => {
        const tricks = Object.keys(names);
        sequence = Array.from({ length: 3 }, () => tricks[Math.floor(Math.random() * tricks.length)]);
        position = 0;
        trickButtons.forEach(button => { button.disabled = false; });
        trickStatus.textContent = `Trick 1 of 3: ${names[sequence[0]]}.`;
    });
    trickButtons.forEach(button => button.addEventListener('click', () => {
        const trick = button.dataset.trick;
        document.querySelector(`[data-studio-animation="${trick}"]`).click();
        if (trick !== sequence[position]) {
            trickStatus.textContent = `Try again: ${names[sequence[position]]}.`;
            return;
        }
        position++;
        if (position === sequence.length) {
            trickButtons.forEach(choice => { choice.disabled = true; });
            trickStatus.textContent = 'Routine complete! Your companion learned the tricks.';
            if (window.reportBossCompletion) window.reportBossCompletion('pet-trick-training');
            if (window.submitLeaderboardScore) window.submitLeaderboardScore(1, 'pet-trick-training');
        } else {
            trickStatus.textContent = `Trick ${position + 1} of 3: ${names[sequence[position]]}.`;
        }
    }));
})();
