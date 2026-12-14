(function () {
    const context = window.learningAccountContext;
    if (!context || !context.gameKey || !document.body) return;

    const supportedGameKeys = new Set(context.rewardGames);

    const selectors = [
        '#score', '#score-display', '#stat-score', '#hud-score',
        '#left-score', '#collectedCount', '#beetlesCollected',
        '#results-score', '#progress-label', '#snake-score',
        '#shooter-score', '#ad-score', '#ttt-score', '#player-level', '#maze-score',
    ];
    const observed = new Set();
    let bestScore = 0;
    let lastSentScore = 0;
    let timer = null;

    function notice(message, isError = false) {
        const node = document.createElement('div');
        node.setAttribute('role', 'status');
        node.textContent = message;
        Object.assign(node.style, {
            position: 'fixed', right: '16px', bottom: '16px', zIndex: '10000',
            padding: '10px 14px', borderRadius: '12px',
            background: isError ? '#991b1b' : '#166534', color: '#fff',
            font: '700 14px sans-serif', boxShadow: '0 4px 16px rgba(0,0,0,.3)',
        });
        document.body.appendChild(node);
        window.setTimeout(() => node.remove(), 6000);
    }

    window.reportBossCompletion = function (gameKey) {
        const body = new URLSearchParams({
            csrf_token: context.csrfToken,
            game_key: gameKey,
            action: 'complete',
        });
        return fetch('/api/final-boss/completion', {
            method: 'POST',
            body,
            credentials: 'same-origin',
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
            keepalive: true,
        }).then((response) => {
            if (!response.ok) throw new Error('Could not save your Final Boss progress. Please play the goal again when connected.');
            return true;
        }).catch((error) => {
            console.error('Final Boss progress could not be saved:', error);
            notice(error.message || 'Could not save your Final Boss progress.', true);
            return false;
        });
    };

    window.submitLeaderboardScore = function (score, gameKey) {
        const selectedGame = gameKey || context.gameKey;
        if (
            !supportedGameKeys.has(selectedGame)
            || !Number.isSafeInteger(score)
            || score <= 0
            || score > 1_000_000
        ) {
            return Promise.resolve(false);
        }
        const body = new URLSearchParams({
            csrf_token: context.csrfToken,
            game_key: selectedGame,
            score: String(score),
        });
        return fetch('/api/leaderboards/scores', {
            method: 'POST',
            body,
            credentials: 'same-origin',
            headers: { 'X-Requested-With': 'XMLHttpRequest' },
            keepalive: true,
        }).then(async (response) => {
            if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
                throw new Error('Could not save your game reward. Check your connection and sign-in.');
            }
            const result = await response.json();
            if (result.coins_awarded > 0) {
                notice(`🪙 +${result.coins_awarded} coins and ${result.tickets_awarded} prize ticket! Redeem in Pet Planet.`);
                window.dispatchEvent(new CustomEvent('game-reward-earned', { detail: result }));
            }
            return true;
        }).catch((error) => {
            console.error('Game reward could not be saved:', error);
            notice(error.message || 'Could not save your game reward. Please try again.', true);
            return false;
        });
    };

    if (['dino-arcade', 'pinball-arcade'].includes(context.gameKey)) {
        const claim = document.createElement('button');
        claim.type = 'button';
        claim.textContent = 'I played the hosted game: claim daily reward';
        claim.setAttribute('aria-label', 'Claim the daily reward after playing the hosted game');
        Object.assign(claim.style, {
            position: 'fixed', left: '12px', bottom: '12px', zIndex: '3000',
            padding: '10px', borderRadius: '10px', background: '#166534', color: '#fff',
        });
        claim.addEventListener('click', async () => {
            claim.disabled = true;
            const saved = await window.submitLeaderboardScore(1);
            if (saved) claim.textContent = 'Daily reward claimed or already collected';
            else claim.disabled = false;
        });
        document.body.appendChild(claim);
    }

    function readScore(element) {
        const match = element.textContent.match(/-?\d+/);
        if (!match) return 0;
        const value = Number(match[0]);
        return Number.isSafeInteger(value) && value > 0 && value <= 1_000_000 ? value : 0;
    }

    function sendScore() {
        timer = null;
        if (bestScore <= lastSentScore) return;
        lastSentScore = bestScore;
        window.submitLeaderboardScore(bestScore).then((saved) => {
            if (saved) return;
            lastSentScore = Math.min(lastSentScore, bestScore - 1);
        }).catch(() => {
            lastSentScore = Math.min(lastSentScore, bestScore - 1);
        });
    }

    function observeScores() {
        selectors.forEach((selector) => {
            document.querySelectorAll(selector).forEach((element) => {
                if (observed.has(element)) return;
                observed.add(element);
                const observer = new MutationObserver(() => {
                    const value = readScore(element);
                    if (value <= bestScore) return;
                    bestScore = value;
                    if (timer) clearTimeout(timer);
                    timer = setTimeout(sendScore, 1500);
                });
                observer.observe(element, { childList: true, characterData: true, subtree: true });
            });
        });
    }

    observeScores();
    const discoveryObserver = new MutationObserver(observeScores);
    discoveryObserver.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && bestScore > lastSentScore) sendScore();
    });
    window.addEventListener('pagehide', () => {
        if (bestScore > lastSentScore) sendScore();
        discoveryObserver.disconnect();
    });
})();
