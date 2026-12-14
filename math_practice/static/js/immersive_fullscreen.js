(function () {
    window.setupImmersiveFullscreen = function (target, button, status) {
        function update() {
            const active = document.fullscreenElement === target;
            button.textContent = active ? 'Exit fullscreen' : 'Enter fullscreen';
            button.setAttribute('aria-pressed', String(active));
        }

        async function exit() {
            if (document.fullscreenElement !== target) return;
            try {
                await document.exitFullscreen();
            } catch (error) {
                console.error('Could not exit fullscreen:', error);
                status.textContent = 'Could not exit fullscreen. Use your browser fullscreen control or Escape.';
            }
        }

        if (!document.fullscreenEnabled || !target.requestFullscreen) {
            button.hidden = true;
            return { exit };
        }

        button.addEventListener('click', async () => {
            status.textContent = '';
            try {
                if (document.fullscreenElement === target) {
                    await document.exitFullscreen();
                } else {
                    await target.requestFullscreen();
                }
            } catch (error) {
                console.error('Could not change fullscreen:', error);
                status.textContent = 'Fullscreen is unavailable. You can still play in the large game view.';
            }
        });
        document.addEventListener('fullscreenchange', update);
        update();
        return { exit };
    };
}());
