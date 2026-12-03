(function () {
    const preview = document.createElement('div');
    preview.className = 'station-preview';
    preview.hidden = true;
    preview.setAttribute('role', 'tooltip');
    const heading = document.createElement('strong');
    const description = document.createElement('p');
    preview.append(heading, description);
    document.body.appendChild(preview);

    let activeTrigger = null;
    let hideTimer = null;
    let nextId = 0;

    function hide() {
        clearTimeout(hideTimer);
        preview.hidden = true;
        activeTrigger = null;
    }

    function position() {
        if (!activeTrigger || preview.hidden) return;
        const anchor = activeTrigger.getBoundingClientRect();
        const box = preview.getBoundingClientRect();
        const left = Math.max(12, Math.min(window.innerWidth - box.width - 12, anchor.left + anchor.width / 2 - box.width / 2));
        const below = anchor.bottom + 8;
        const top = below + box.height <= window.innerHeight - 12
            ? below : Math.max(12, anchor.top - box.height - 8);
        preview.style.left = `${left}px`;
        preview.style.top = `${top}px`;
    }

    function scheduleHide() {
        clearTimeout(hideTimer);
        hideTimer = setTimeout(() => {
            if (activeTrigger && (activeTrigger.matches(':focus') || activeTrigger.matches(':hover') || preview.matches(':hover'))) return;
            hide();
        }, 150);
    }

    function attach(trigger, hoverTarget, title, text) {
        const accessibleDescription = document.createElement('span');
        accessibleDescription.hidden = true;
        accessibleDescription.id = `station-preview-description-${++nextId}`;
        accessibleDescription.textContent = text;
        trigger.appendChild(accessibleDescription);
        trigger.setAttribute('aria-label', title);
        trigger.setAttribute('aria-describedby', accessibleDescription.id);

        function show() {
            clearTimeout(hideTimer);
            activeTrigger = trigger;
            heading.textContent = title;
            description.textContent = text;
            preview.hidden = false;
            position();
        }
        hoverTarget.addEventListener('mouseenter', show);
        hoverTarget.addEventListener('mouseleave', scheduleHide);
        trigger.addEventListener('focus', show);
        trigger.addEventListener('blur', scheduleHide);
        trigger.addEventListener('click', hide);
    }

    function renderList(list, stations) {
        list.replaceChildren();
        stations.forEach((station) => {
            const item = document.createElement('li');
            const title = document.createElement('strong');
            title.textContent = `${station.title}: `;
            item.append(title, document.createTextNode(station.description));
            list.appendChild(item);
        });
    }

    preview.addEventListener('mouseenter', () => clearTimeout(hideTimer));
    preview.addEventListener('mouseleave', scheduleHide);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !preview.hidden) hide();
    });
    window.StationPreviews = { attach, renderList };
}());
