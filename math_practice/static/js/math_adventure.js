/**
 * Choose Your Own Math Adventure.
 *
 * Students plan a neighborhood block party by solving real-life math problems and
 * choosing which route to take through the story.
 */

document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('map-canvas');
    const ctx = canvas.getContext('2d');
    const player = document.getElementById('player');
    const locationName = document.getElementById('location-name');
    const locationDescription = document.getElementById('location-description');
    const locationProgress = document.getElementById('location-progress');

    const problemModal = document.getElementById('problem-modal');
    const problemText = document.getElementById('problem-text');
    const answerInput = document.getElementById('answer-input');
    const submitAnswerBtn = document.getElementById('submit-answer-btn');
    const feedback = document.getElementById('feedback');

    const victoryModal = document.getElementById('victory-modal');
    const playAgainBtn = document.getElementById('play-again-btn');

    const startModal = document.getElementById('start-modal');
    const startBtn = document.getElementById('start-game-btn');
    const difficultySelectorStart = document.getElementById('difficulty-start');
    const characterSelectorStart = document.getElementById('character-start');
    const gameContainer = document.getElementById('game-container');
    const startChallengeBtn = document.getElementById('start-challenge-btn');
    const pathModal = document.getElementById('path-modal');
    const pathOptions = document.getElementById('path-options');
    const readStoryBtn = document.getElementById('read-story-btn');
    const readProblemBtn = document.getElementById('read-problem-btn');
    const readingStatus = document.getElementById('reading-status');

    const gameData = {
        locations: [
            { name: "Neighborhood Center", description: "A storm knocked out the neighborhood's usual party plans. You and your neighbors are organizing a block party, and the community center is your starting point.", x: 10, y: 50, icon: '🏘️' },
            { name: "Farmers Market", description: "The market has fresh food for the party. Work out how much the produce will cost before choosing what to buy.", choiceLabel: "Buy produce at the farmers market", x: 25, y: 30, icon: '🥕' },
            { name: "Hardware Store", description: "The community garden needs repairs before the party. Figure out how many boards to bring back for the garden beds.", choiceLabel: "Pick up garden repair supplies", x: 25, y: 70, icon: '🪚' },
            { name: "Community Kitchen", description: "Neighbors are preparing food together. Scale the recipe so there is enough for every party tray.", x: 40, y: 50, icon: '🥣' },
            { name: "Bus Stop", description: "Some neighbors need a ride to the park. Calculate how many shuttle trips will bring everyone safely to the celebration.", choiceLabel: "Plan the neighborhood shuttle", x: 65, y: 25, icon: '🚌' },
            { name: "Park Pavilion", description: "The park is ready for guests. Work out how many chairs are needed to set up the seating area.", choiceLabel: "Set up the park seating", x: 65, y: 75, icon: '🪑' },
            { name: "Neighborhood Block Party", description: "The neighbors have gathered! Check the remaining budget, then celebrate a party you planned together.", x: 90, y: 50, icon: '🎉' }
        ],
        edges: [],
        currentLocationIndex: 0,
        currentProblem: null,
        difficulty: 'easy', // Default difficulty.
        character: 'knight'
    };

    let isAnswerLocked = false;
    let activeSpeechButton = null;
    const speechAvailable = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

    function resetSpeechButton(button) {
        if (!button) return;
        button.textContent = button === readStoryBtn ? '🔊 Read story aloud' : '🔊 Read problem aloud';
        button.setAttribute('aria-pressed', 'false');
    }

    function stopReading() {
        if (speechAvailable) window.speechSynthesis.cancel();
        resetSpeechButton(activeSpeechButton);
        activeSpeechButton = null;
    }

    function readAloud(button, text) {
        if (!speechAvailable) {
            readingStatus.textContent = 'Read aloud is not supported by this browser.';
            return;
        }
        if (activeSpeechButton === button) {
            stopReading();
            return;
        }

        stopReading();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'en-US';
        utterance.rate = 0.9;
        activeSpeechButton = button;
        button.textContent = '⏹ Stop reading';
        button.setAttribute('aria-pressed', 'true');
        readingStatus.textContent = '';

        utterance.onend = () => {
            if (activeSpeechButton === button) {
                resetSpeechButton(button);
                activeSpeechButton = null;
            }
        };
        utterance.onerror = () => {
            if (activeSpeechButton === button) {
                resetSpeechButton(button);
                activeSpeechButton = null;
                readingStatus.textContent = 'Reading aloud could not start. Check your browser audio settings.';
            }
        };
        window.speechSynthesis.speak(utterance);
    }

    function applyCharacter() {
        const choice = gameData.character;

        if (choice === 'knight') {
            player.classList.remove('player-emoji');
            player.textContent = '';
            return;
        }

        const emojiCharacters = {
            wizard: '🧙‍♂️',
            ninja: '🥷',
            astronaut: '🧑‍🚀'
        };

        player.classList.add('player-emoji');
        player.textContent = emojiCharacters[choice] || '🙂';
    }

    function generatePaths() {
        const n = gameData.locations.length;
        if (n !== 7) {
            // Fallback: simple linear path
            return Array.from({ length: n }, (_, i) => (i < n - 1 ? [i + 1] : []));
        }

        // A few safe templates that always move forward and always reach the end.
        const templates = [
            // 0 -> (1 or 2) -> 3 -> (4 or 5) -> 6
            [[1, 2], [3], [3], [4, 5], [6], [6], []],
            // 0 -> (1 or 2); 1 -> (3 or 4); 2 -> 4; (3 or 4) -> 5 -> 6
            [[1, 2], [3, 4], [4], [5], [5], [6], []],
            // 0 -> (1 or 2); 1 -> 3; 2 -> 4; (3 or 4) -> 5 -> 6
            [[1, 2], [3], [4], [5], [5], [6], []]
        ];

        const chosen = templates[Math.floor(Math.random() * templates.length)];
        // Clone to avoid accidental mutation of template arrays
        return chosen.map((arr) => arr.slice());
    }

    function initGame() {
        stopReading();
        gameData.currentLocationIndex = 0;
        gameData.edges = generatePaths();
        gameContainer.classList.remove('hidden');
        startModal.classList.add('hidden');
        pathModal.classList.add('hidden');
        problemModal.classList.add('hidden');
        victoryModal.classList.add('hidden');
        applyCharacter();
        startChallengeBtn.textContent = "Start Challenge";
        startChallengeBtn.disabled = false;
        resizeCanvas();
        drawMap();
        updatePlayerPosition(false); // Don't trigger challenge on init
        updateGameInfo();
    }

    function resizeCanvas() {
        const container = document.getElementById('map-container');
        if (!container) return;
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
        drawMap();
        updatePlayerPosition(false); // Don't trigger challenge on resize
    }

    function drawMap() {
        const { locations, edges } = gameData;
        const container = document.getElementById('map-container');
        if (!container) return;
        const width = container.clientWidth;
        const height = container.clientHeight;

        ctx.clearRect(0, 0, width, height);

        // Draw paths (branching)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 3;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        for (let from = 0; from < locations.length; from++) {
            const nexts = edges[from] || [];
            for (const to of nexts) {
                const start = locations[from];
                const end = locations[to];
                ctx.moveTo(start.x / 100 * width, start.y / 100 * height);
                ctx.lineTo(end.x / 100 * width, end.y / 100 * height);
            }
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw locations
        locations.forEach((loc, index) => {
            const x = loc.x / 100 * width;
            const y = loc.y / 100 * height;

            // Node circle
            ctx.beginPath();
            ctx.arc(x, y, 15, 0, 2 * Math.PI);
            ctx.fillStyle = index === gameData.currentLocationIndex ? '#00aaff' : '#555';
            ctx.fill();
            ctx.strokeStyle = '#f0f0f0';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Location icon
            ctx.font = '24px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(loc.icon, x, y);
        });
    }

    function updatePlayerPosition(_triggerChallenge = true) {
        const currentLocation = gameData.locations[gameData.currentLocationIndex];
        const container = document.getElementById('map-container');
        if (!container) return;

        player.style.left = `${currentLocation.x}%`;
        player.style.top = `${currentLocation.y}%`;

        drawMap(); // Redraw map to update highlighted location
        startChallengeBtn.disabled = false;

        if (gameData.currentLocationIndex >= gameData.locations.length - 1) {
            startChallengeBtn.textContent = "Plan the Final Budget";
        } else {
            startChallengeBtn.textContent = "Start Challenge";
        }
    }

    function startChallenge() {
        if (gameData.currentLocationIndex < gameData.locations.length) {
            stopReading();
            isAnswerLocked = false;
            submitAnswerBtn.disabled = false;
            answerInput.disabled = false;
            generateProblem();
            problemModal.classList.remove('hidden');
            answerInput.focus();
            startChallengeBtn.disabled = true;
        }
    }

    function generateProblem() {
        const scale = gameData.difficulty === 'hard' ? 3 : gameData.difficulty === 'medium' ? 2 : 1;
        let problem;
        let answer;

        switch (gameData.currentLocationIndex) {
            case 0: {
                const families = Math.floor(Math.random() * 5) + 8;
                const guests = families * scale;
                problem = `The center expects ${guests} neighbors. Each person needs 2 snack packs. How many snack packs should the volunteers prepare?`;
                answer = guests * 2;
                break;
            }
            case 1: {
                const bags = (Math.floor(Math.random() * 6) + 3) * scale;
                const price = 4;
                problem = `The farmers market charges $${price} for each bag of apples. If the party needs ${bags} bags, how many dollars will the apples cost?`;
                answer = bags * price;
                break;
            }
            case 2: {
                const beds = (Math.floor(Math.random() * 4) + 3) * scale;
                const boardsPerBed = 4;
                problem = `The garden has ${beds} planter beds. Each bed needs ${boardsPerBed} boards. How many boards should you buy?`;
                answer = beds * boardsPerBed;
                break;
            }
            case 3: {
                const trays = (Math.floor(Math.random() * 4) + 3) * scale;
                const cupsPerTray = 2;
                problem = `The community kitchen uses ${cupsPerTray} cups of rice for each serving tray. How many cups are needed to make ${trays} trays?`;
                answer = trays * cupsPerTray;
                break;
            }
            case 4: {
                const guests = (Math.floor(Math.random() * 14) + 17) * scale;
                const seatsPerTrip = 8;
                problem = `The shuttle can carry ${seatsPerTrip} neighbors per trip. If ${guests} neighbors need a ride, what is the fewest number of trips needed so everyone gets there?`;
                answer = Math.ceil(guests / seatsPerTrip);
                break;
            }
            case 5: {
                const rows = (Math.floor(Math.random() * 4) + 3) * scale;
                const chairsPerRow = 6;
                problem = `The pavilion will have ${rows} rows with ${chairsPerRow} chairs in each row. How many chairs should the volunteers set out?`;
                answer = rows * chairsPerRow;
                break;
            }
            default: {
                const budget = 100 * scale + Math.floor(Math.random() * 61) + 30;
                const parkFee = 35 * scale;
                const foodCost = 28 * scale;
                problem = `The neighbors raised $${budget}. The park permit costs $${parkFee} and food costs $${foodCost}. How many dollars will be left after those costs?`;
                answer = budget - parkFee - foodCost;
            }
        }

        gameData.currentProblem = { problem, answer };
        problemText.textContent = problem;
        feedback.textContent = '';
        answerInput.value = '';
    }

    function moveToLocation(nextIndex) {
        stopReading();
        gameData.currentLocationIndex = nextIndex;
        updateGameInfo();
        updatePlayerPosition();
    }

    function getNextOptions() {
        return (gameData.edges[gameData.currentLocationIndex] || []).slice();
    }

    function showPathChoice(options) {
        pathOptions.innerHTML = '';
        pathModal.classList.remove('hidden');

        let choiceLocked = false;

        options.forEach((idx) => {
            const loc = gameData.locations[idx];
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'path-option-btn';
            btn.textContent = `${loc.icon} ${loc.choiceLabel || loc.name}`;

            btn.addEventListener('click', () => {
                if (choiceLocked) return;
                choiceLocked = true;

                Array.from(pathOptions.querySelectorAll('button')).forEach((b) => {
                    b.disabled = true;
                });

                pathModal.classList.add('hidden');
                moveToLocation(idx);
            });

            pathOptions.appendChild(btn);
        });
    }

    function checkAnswer() {
        if (isAnswerLocked) return;
        stopReading();

        const raw = answerInput.value.trim();
        if (raw === '') return;

        const userAnswer = Number(raw);
        if (!Number.isFinite(userAnswer)) return;

        if (userAnswer === gameData.currentProblem.answer) {
            isAnswerLocked = true;
            submitAnswerBtn.disabled = true;
            answerInput.disabled = true;

            const isFinalLocation = gameData.currentLocationIndex === gameData.locations.length - 1;
            feedback.textContent = isFinalLocation ? "Correct! The neighborhood party is ready!" : "Correct! Moving to the next location...";
            feedback.style.color = '#28a745';
            setTimeout(() => {
                problemModal.classList.add('hidden');
                if (isFinalLocation) {
                    showVictory();
                    return;
                }
                const options = getNextOptions();
                if (options.length === 1) {
                    moveToLocation(options[0]);
                } else if (options.length > 1) {
                    showPathChoice(options);
                } else {
                    // No outgoing paths means we're effectively done.
                    showVictory();
                }
            }, 1500);
        } else {
            feedback.textContent = "Not quite, try again!";
            feedback.style.color = '#dc3545';
            answerInput.value = '';
        }
    }

    function updateGameInfo() {
        const currentLocation = gameData.locations[gameData.currentLocationIndex];
        locationName.textContent = currentLocation.name;
        locationDescription.textContent = currentLocation.description;
        locationProgress.textContent = `${gameData.currentLocationIndex + 1}/${gameData.locations.length}`;
    }

    function showVictory() {
        victoryModal.classList.remove('hidden');
    }

    function resetGame() {
        stopReading();
        gameData.currentLocationIndex = 0;
        victoryModal.classList.add('hidden');
        pathModal.classList.add('hidden');
        problemModal.classList.add('hidden');
        startModal.classList.remove('hidden');
        gameContainer.classList.add('hidden');
        startChallengeBtn.textContent = "Start Challenge";
        // No need to call updateGameInfo or updatePlayerPosition here
        // as the game is effectively reset and waiting for the user to start again.
    }

    // Event Listeners
    window.addEventListener('resize', resizeCanvas);

    submitAnswerBtn.addEventListener('click', checkAnswer);
    answerInput.addEventListener('keyup', (event) => {
        if (event.key === 'Enter') {
            checkAnswer();
        }
    });

    playAgainBtn.addEventListener('click', resetGame);

    startBtn.addEventListener('click', () => {
        gameData.difficulty = difficultySelectorStart.value;
        gameData.character = characterSelectorStart ? characterSelectorStart.value : 'knight';
        initGame();
    });

    startChallengeBtn.addEventListener('click', startChallenge);
    readStoryBtn.addEventListener('click', () => {
        const currentLocation = gameData.locations[gameData.currentLocationIndex];
        readAloud(readStoryBtn, `${currentLocation.name}. ${currentLocation.description}`);
    });
    readProblemBtn.addEventListener('click', () => readAloud(readProblemBtn, problemText.textContent));
    if (!speechAvailable) {
        readStoryBtn.disabled = true;
        readProblemBtn.disabled = true;
        readingStatus.textContent = 'Read aloud is not supported by this browser.';
    }

    // Initial setup is now triggered by the start button, so no calls here.
});
