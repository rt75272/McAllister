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
            messages: ['Welcome aboard the space lanes!', 'Light from the Sun takes about eight minutes to reach Earth.'] }
    ];
    const questions = [
        { question: 'Which object is a star?', choices: ['The Sun', 'Earth', 'The Moon'], answer: 0, fact: 'The Sun is our nearest star.' },
        { question: 'Which planet is known for its prominent rings?', choices: ['Mars', 'Saturn', 'Mercury'], answer: 1, fact: 'Saturn has a broad system of rings.' },
        { question: 'What keeps the planets orbiting the Sun?', choices: ['Magnetism', 'Gravity', 'Wind'], answer: 1, fact: 'The Sun’s gravity holds the solar system together.' },
        { question: 'What can grow as a comet nears the Sun?', choices: ['A tail', 'An ocean', 'A forest'], answer: 0, fact: 'Heat releases gas and dust that form a coma and tails.' }
    ];
    const pilotList = dialog.querySelector('#space-radio-pilots');
    const pilotInputs = [];
    const message = dialog.querySelector('#space-radio-message');
    const followButton = dialog.querySelector('#space-radio-follow');
    const escortStatus = dialog.querySelector('#space-radio-escort');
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
    let questionIndex = 0;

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
        const radius = 2.5 + index * .35;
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
        escortStatus.textContent = escort === null ? 'No escort active.' : `${pilots[escort].name} is escorting you.`;
        followButton.textContent = escort === selected ? 'End escort' : 'Invite to escort';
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
        if (escort === selected) {
            escort = null;
            message.textContent = `${pilots[selected].name} is returning to patrol.`;
        } else {
            escort = selected;
            message.textContent = `${pilots[selected].name}: I’ll fly alongside you!`;
        }
        refresh();
    });
    dialog.querySelector('#space-radio-challenge').addEventListener('click', () => {
        const question = questions[questionIndex % questions.length];
        questionIndex += 1;
        dialog.querySelector('#space-radio-question').textContent = question.question;
        answers.replaceChildren();
        question.choices.forEach((choice, index) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = choice;
            button.addEventListener('click', () => {
                if (index === question.answer) {
                    message.textContent = `Correct! ${question.fact}`;
                    answers.querySelectorAll('button').forEach(answer => { answer.disabled = true; });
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
            if (escort === index) {
                offset.set(3.2, 1.2, 4).applyAxisAngle(up, yaw);
                target.copy(player.position).add(offset);
            } else {
                target.set(ship.center.x + Math.cos(ship.angle) * ship.radius,
                    ship.center.y + Math.sin(ship.angle * 1.5) * .5,
                    ship.center.z + Math.sin(ship.angle) * ship.radius);
            }
            direction.copy(target).sub(ship.mesh.position);
            const distance = direction.length();
            if (distance > .001) {
                ship.mesh.position.addScaledVector(direction, Math.min(1, (escort === index ? 45 : 18) * delta / distance));
                ship.mesh.rotation.y = Math.atan2(-direction.x, -direction.z);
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
