(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory;
    else root.createSpaceTraffic = factory;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (THREE, scene, player, dialog, onOpen) {
    const pilots = [
        { name: 'Navigator Nova', color: 0x60a5fa, accent: 0xf0f9ff, offset: [-5, 2, -22],
            messages: ['Greetings, explorer! I am mapping safe routes through the stars.', 'The Sun is a star, and its gravity helps keep the planets in orbit.'] },
        { name: 'Scout Vega', color: 0xfbbf24, accent: 0xfff1bf, offset: [8, 3, -33],
            messages: ['Hello! I am scouting for beautiful views.', 'A comet can grow a glowing coma and tails as it approaches the Sun.'] },
        { name: 'Engineer Sol', color: 0x34d399, accent: 0xd1fae5, offset: [-13, -1, -39],
            messages: ['All systems ready! Your ship looks great.', 'Saturn has rings made mostly of pieces of ice and rock.'] },
        { name: 'Captain Lyra', color: 0xf472b6, accent: 0xfce7f3, offset: [20, 1, -60],
            messages: ['Welcome aboard the space lanes!', 'Light from the Sun takes about eight minutes to reach Earth.'] },
        { name: 'Ranger Orion', color: 0xa78bfa, accent: 0xede9fe, offset: [-28, 4, -28],
            messages: ['I am charting the outer lanes. Want a flyby?', 'Jupiter is the largest planet in our solar system.'] },
        { name: 'Explorer Astra', color: 0x2dd4bf, accent: 0xccfbf1, offset: [30, -2, -15],
            messages: ['There is always another route to explore!', 'Earth takes about one year to orbit the Sun.'] },
        { name: 'Pilot Cosmo', color: 0xfb923c, accent: 0xffedd5, offset: [-38, 2, -65],
            messages: ['My scanners are searching for new discoveries.', 'Mars is often called the Red Planet.'] },
        { name: 'Cadet Luna', color: 0xe879f9, accent: 0xfae8ff, offset: [45, 5, -52],
            messages: ['Hello from the exploration fleet!', 'The Moon orbits Earth.'] },
        { name: 'Scientist Vega', color: 0x38bdf8, accent: 0xe0f2fe, offset: [-55, -3, -95],
            messages: ['I am collecting observations on this patrol.', 'Venus is hotter than Mercury despite being farther from the Sun.'] },
        { name: 'Captain Atlas', color: 0xa3e635, accent: 0xecfccb, offset: [60, 3, -100],
            messages: ['Ready to explore together, captain?', 'Neptune is the farthest planet from the Sun.'] }
    ];
    const questions = [
        { question: 'Which object is a star?', choices: ['The Sun', 'Earth', 'The Moon'], answer: 0, fact: 'The Sun is our nearest star.' },
        { question: 'Which planet is known for its prominent rings?', choices: ['Mars', 'Saturn', 'Mercury'], answer: 1, fact: 'Saturn has a broad system of rings.' },
        { question: 'What keeps the planets orbiting the Sun?', choices: ['Magnetism', 'Gravity', 'Wind'], answer: 1, fact: 'The Sun’s gravity holds the solar system together.' },
        { question: 'What can grow as a comet nears the Sun?', choices: ['A tail', 'An ocean', 'A forest'], answer: 0, fact: 'Heat releases gas and dust that form a coma and tails.' },
        { question: 'Which planet is the largest?', choices: ['Earth', 'Jupiter', 'Mars'], answer: 1, fact: 'Jupiter is the largest planet in our solar system.' },
        { question: 'What orbits Earth?', choices: ['The Moon', 'The Sun', 'Jupiter'], answer: 0, fact: 'The Moon is Earth’s natural satellite.' },
        { question: 'Which planet is known as the Red Planet?', choices: ['Venus', 'Neptune', 'Mars'], answer: 2, fact: 'Iron minerals give Mars its reddish color.' },
        { question: 'How long does Earth take to orbit the Sun?', choices: ['About one day', 'About one year', 'About one hour'], answer: 1, fact: 'Earth completes an orbit in about 365 days.' },
        { question: 'Which planet is farthest from the Sun?', choices: ['Mercury', 'Saturn', 'Neptune'], answer: 2, fact: 'Neptune is the outermost planet in our solar system.' },
        { question: 'What are Saturn’s rings mostly made of?', choices: ['Ice and rock', 'Clouds', 'Liquid water'], answer: 0, fact: 'Saturn’s rings contain countless pieces of ice and rock.' }
    ];
    const pilotList = dialog.querySelector('#space-radio-pilots');
    const pilotInputs = [];
    const message = dialog.querySelector('#space-radio-message');
    const followButton = dialog.querySelector('#space-radio-follow');
    const flybyButton = dialog.querySelector('#space-radio-flyby');
    const escortStatus = dialog.querySelector('#space-radio-escort');
    const discoveries = dialog.querySelector('#space-radio-discoveries');
    const quiz = dialog.querySelector('#space-radio-quiz');
    const answers = dialog.querySelector('#space-radio-answers');
    const ships = [];
    const pickables = [];
    const offset = new THREE.Vector3();
    const target = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const previousPosition = new THREE.Vector3();
    const velocity = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    let selected = 0;
    let escort = null;
    let flyby = null;
    let questionIndex = 0;
    const stampedPilots = new Set();

    pilots.forEach((pilot, index) => {
        const ship = new THREE.Group();
        const hullMaterial = new THREE.MeshStandardMaterial({ color: pilot.color, flatShading: true, roughness: .7 });
        const accentMaterial = new THREE.MeshStandardMaterial({ color: pilot.accent, flatShading: true, roughness: .65 });
        const hull = new THREE.Mesh(new THREE.ConeGeometry(.55, 1.9, 6), hullMaterial);
        hull.rotation.x = -Math.PI / 2;
        const wings = new THREE.Mesh(new THREE.BoxGeometry(2.2, .12, .65), hullMaterial);
        wings.position.z = .3;
        const cockpit = new THREE.Mesh(new THREE.SphereGeometry(.3, 12, 8), accentMaterial);
        cockpit.scale.set(1, .6, 1.4);
        cockpit.position.set(0, .3, -.25);
        const engine = new THREE.Mesh(new THREE.ConeGeometry(.22, .7, 8), new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
        engine.rotation.x = Math.PI / 2;
        engine.position.z = 1.15;
        ship.add(hull, wings, cockpit, engine);
        [hull, wings, cockpit].forEach(mesh => { mesh.userData.trafficPilot = index; pickables.push(mesh); });
        const center = player.position.clone().add(new THREE.Vector3(...pilot.offset));
        const radius = 8 + index * 1.5;
        const angle = index * 1.4;
        ship.position.set(center.x + Math.cos(angle) * radius, center.y, center.z + Math.sin(angle) * radius);
        scene.add(ship);
        ships.push({ mesh: ship, center, radius, angle, messagesSent: 0 });
        const label = document.createElement('label');
        const input = document.createElement('input');
        const name = document.createElement('span');
        input.type = 'radio';
        input.name = 'space-radio-pilot';
        input.value = String(index);
        input.addEventListener('change', () => {
            if (!input.checked) return;
            selected = index;
            quiz.hidden = true;
            message.textContent = `${pilots[selected].name} is listening.`;
            refresh();
        });
        name.textContent = pilot.name;
        label.appendChild(input);
        label.appendChild(name);
        pilotList.appendChild(label);
        pilotInputs.push(input);
    });

    function refresh() {
        pilotInputs.forEach((input, index) => { input.checked = index === selected; });
        escortStatus.textContent = flyby ? `${pilots[flyby.index].name} is performing a flyby.`
            : escort === null ? 'No escort active.' : `${pilots[escort].name} is escorting you.`;
        followButton.textContent = escort === selected ? 'End escort' : 'Invite to escort';
        flybyButton.textContent = flyby && flyby.index === selected ? 'Cancel flyby' : 'Request flyby';
        discoveries.textContent = `Discovery stamps: ${stampedPilots.size} / ${pilots.length} pilots this flight.`;
    }

    function open(index = selected) {
        selected = index;
        quiz.hidden = true;
        message.textContent = `${pilots[selected].name} is listening.`;
        refresh();
        onOpen();
        if (!dialog.open) dialog.showModal();
    }

    dialog.querySelector('#space-radio-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            event.preventDefault();
            dialog.close();
        }
    });
    dialog.querySelector('#space-radio-signal').addEventListener('click', () => {
        const ship = ships[selected];
        const pilot = pilots[selected];
        message.textContent = `${pilot.name}: ${pilot.messages[ship.messagesSent % pilot.messages.length]}`;
        ship.messagesSent += 1;
        quiz.hidden = true;
    });
    followButton.addEventListener('click', () => {
        flyby = null;
        if (escort === selected) {
            escort = null;
            message.textContent = `${pilots[selected].name} is returning to patrol.`;
        } else {
            escort = selected;
            message.textContent = `${pilots[selected].name}: I’ll fly alongside you!`;
        }
        refresh();
    });
    flybyButton.addEventListener('click', () => {
        if (flyby && flyby.index === selected) {
            flyby = null;
            message.textContent = `${pilots[selected].name} is returning to patrol.`;
        } else {
            escort = null;
            flyby = { index: selected, arrived: false, elapsed: 0 };
            message.textContent = `${pilots[selected].name}: On my way! Close the radio to watch my flyby.`;
        }
        refresh();
    });
    dialog.querySelector('#space-radio-challenge').addEventListener('click', () => {
        const question = questions[questionIndex % questions.length];
        const pilotIndex = selected;
        questionIndex += 1;
        dialog.querySelector('#space-radio-question').textContent = question.question;
        answers.replaceChildren();
        question.choices.forEach((choice, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = choice;
            button.addEventListener('click', () => {
                if (index === question.answer) {
                    const earned = !stampedPilots.has(pilotIndex);
                    stampedPilots.add(pilotIndex);
                    message.textContent = `Correct! ${question.fact} ${earned ? 'Discovery stamp earned!' : 'You already earned this pilot’s stamp.'}` +
                        (stampedPilots.size === pilots.length ? ' You completed the discovery log!' : '');
                    answers.querySelectorAll('button').forEach(answer => { answer.disabled = true; });
                    refresh();
                } else {
                    message.textContent = 'Not quite. Try another answer!';
                }
            });
            answers.appendChild(button);
        });
        message.textContent = `${pilots[selected].name} has a question for you.`;
        quiz.hidden = false;
    });

    function hit(raycaster) {
        const intersection = raycaster.intersectObjects(pickables)[0];
        return intersection ? { index: intersection.object.userData.trafficPilot, distance: intersection.distance } : null;
    }

    function update(delta, yaw, onMove) {
        ships.forEach((ship, index) => {
            previousPosition.copy(ship.mesh.position);
            ship.angle += delta * (.12 + index * .012);
            if (flyby && flyby.index === index) {
                if (dialog.open) {
                    target.copy(ship.mesh.position);
                } else {
                    if (flyby.arrived) flyby.elapsed += delta;
                    const angle = flyby.elapsed * Math.PI / 3;
                    offset.set(Math.cos(angle) * 5, 1.5 + Math.sin(angle) * .8, Math.sin(angle) * 5);
                    target.copy(player.position).add(offset);
                }
            } else if (escort === index) {
                offset.set(3.2, 1.2, 4).applyAxisAngle(up, yaw);
                target.copy(player.position).add(offset);
            } else {
                target.set(ship.center.x + Math.cos(ship.angle) * ship.radius,
                    ship.center.y + Math.sin(ship.angle * 1.5) * .5,
                    ship.center.z + Math.sin(ship.angle) * ship.radius);
            }
            direction.copy(target).sub(ship.mesh.position);
            const distance = direction.length();
            if (flyby && flyby.index === index && !dialog.open && !flyby.arrived && distance < 1) flyby.arrived = true;
            if (distance > .001) {
                ship.mesh.position.addScaledVector(direction, Math.min(1, (escort === index || (flyby && flyby.index === index) ? 45 : 18) * delta / distance));
                ship.mesh.rotation.y = Math.atan2(-direction.x, -direction.z);
            }
            if (flyby && flyby.index === index && flyby.elapsed >= 12) {
                flyby = null;
                refresh();
            }
            if (onMove && delta > 0) {
                velocity.copy(ship.mesh.position).sub(previousPosition).multiplyScalar(1 / (delta * 60));
                onMove(index, previousPosition, ship.mesh.position, velocity);
            }
        });
    }
    refresh();
    return { open, hit, update };
});
