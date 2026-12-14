(function () {
    const questions = [
        { topic: 'Ratios', prompt: 'A supply mix has 18 blue cells and 24 gold cells. What is the simplest blue-to-gold ratio?', choices: ['3:4', '4:3', '6:8', '9:16'], answer: 0 },
        { topic: 'Percents', prompt: 'A ship part costs 80 coins and is discounted by 15%. What is its sale price?', choices: ['65 coins', '68 coins', '72 coins', '75 coins'], answer: 1 },
        { topic: 'Equations', prompt: 'Solve 3(x − 2) = 21.', choices: ['5', '7', '9', '11'], answer: 2 },
        { topic: 'Reading', prompt: 'The hatch shuddered, and Mira reached for her helmet before the warning sounded. What can you infer?', choices: ['Mira expected possible danger.', 'The hatch was freshly painted.', 'Mira had already landed.', 'The warning was a song.'], answer: 0 },
        { topic: 'Grammar', prompt: 'Which sentence correctly uses an introductory phrase?', choices: ['After the storm the crew repaired, the ship.', 'After the storm, the crew repaired the ship.', 'After, the storm the crew repaired the ship.', 'After the storm the crew, repaired the ship.'], answer: 1 },
        { topic: 'Vocabulary', prompt: 'The signal was faint, barely detectable over the static. What does faint mean here?', choices: ['Loud', 'Weak', 'Angry', 'Repeated'], answer: 1 },
        { topic: 'Natural selection', prompt: 'In a habitat with dark rocks, dark moths are less visible to predators. Over generations, what can happen?', choices: ['Individual moths choose to change color.', 'Dark moths may leave more offspring, making dark color more common.', 'All light moths instantly become dark.', 'Predators stop eating moths.'], answer: 1 },
        { topic: 'Earth science', prompt: 'Which process changes water vapor into liquid cloud droplets?', choices: ['Evaporation', 'Condensation', 'Melting', 'Weathering'], answer: 1 },
        { topic: 'Space science', prompt: 'Why do we see different phases of the Moon?', choices: ['Earth’s shadow covers it every month.', 'We see different portions of its sunlit half as it orbits Earth.', 'The Moon produces varying amounts of light.', 'Clouds always cover the missing portion.'], answer: 1 },
        { topic: 'Chess', prompt: 'Which piece can jump over other pieces on an ordinary move?', choices: ['Bishop', 'Rook', 'Knight', 'Queen'], answer: 2 },
        { topic: 'Chess', prompt: 'Your king is in check. Which move is legal?', choices: ['Any pawn move', 'A move that leaves the king in check', 'Only capturing the attacking piece', 'A legal move that removes the check'], answer: 3 },
        { topic: 'Probability', prompt: 'On a fair 20-sided die numbered 1–20, what is the probability of rolling 16 or higher?', choices: ['1/5', '1/4', '1/3', '1/2'], answer: 1 },
        { topic: 'Geometry', prompt: 'A rectangular habitat is 8 by 5 by 3 units. What is its volume?', choices: ['16 cubic units', '40 cubic units', '94 cubic units', '120 cubic units'], answer: 3 },
        { topic: 'Inequalities', prompt: 'Which inequality means “no more than 12 rescued animals” for a?', choices: ['a > 12', 'a < 12', 'a ≥ 12', 'a ≤ 12'], answer: 3 },
        { topic: 'Decimals', prompt: 'A crew has 7.5 liters of fuel and uses 2.85 liters. How much remains?', choices: ['4.15 liters', '4.65 liters', '5.25 liters', '5.35 liters'], answer: 1 }
    ];
    const shields = document.getElementById('boss-shields');
    const shieldsText = document.getElementById('boss-shields-text');
    const livesText = document.getElementById('battle-lives');
    const heading = document.getElementById('battle-heading');
    const progress = document.getElementById('battle-progress');
    const prompt = document.getElementById('battle-question');
    const options = document.getElementById('battle-options');
    const feedback = document.getElementById('battle-feedback');
    const start = document.getElementById('battle-start');
    let index = 0;
    let lives = 3;
    let running = false;
    let choices = [];

    function shuffleChoices() {
        const question = questions[index];
        choices = question.choices.map((choice, choiceIndex) => ({ choice, choiceIndex }));
        for (let i = choices.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [choices[i], choices[j]] = [choices[j], choices[i]];
        }
    }

    function render() {
        shields.value = questions.length - index;
        shieldsText.textContent = `${questions.length - index} shields remaining`;
        livesText.textContent = `Hull: ${lives} / 3`;
        options.replaceChildren();
        if (!running) {
            start.focus();
            return;
        }
        const question = questions[index];
        heading.textContent = question.topic;
        progress.textContent = `Challenge ${index + 1} of ${questions.length}`;
        prompt.textContent = question.prompt;
        choices.forEach(({ choice, choiceIndex }) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = choice;
            button.addEventListener('click', () => answer(choiceIndex));
            options.appendChild(button);
        });
        if (options.firstElementChild) options.firstElementChild.focus();
    }

    function answer(choice) {
        if (!running) return;
        if (choice === questions[index].answer) {
            index += 1;
            if (index === questions.length) {
                running = false;
                heading.textContent = 'Victory!';
                progress.textContent = 'All shields destroyed.';
                prompt.textContent = 'You defeated the Eclipse Guardian!';
                feedback.textContent = 'Your final battle is complete.';
                start.hidden = false;
                start.textContent = 'Battle again';
                if (window.submitLeaderboardScore) window.submitLeaderboardScore(1, 'final-boss');
            } else {
                feedback.textContent = 'Correct! One shield down.';
                shuffleChoices();
            }
        } else {
            lives -= 1;
            if (lives === 0) {
                running = false;
                heading.textContent = 'Hull depleted';
                progress.textContent = `You removed ${index} shields.`;
                prompt.textContent = 'The guardian held on. Try the battle again!';
                feedback.textContent = '';
                start.hidden = false;
                start.textContent = 'Try again';
            } else {
                feedback.textContent = 'Not quite. One hull point lost; try this question again.';
            }
        }
        render();
    }

    start.addEventListener('click', () => {
        index = 0;
        lives = 3;
        running = true;
        shuffleChoices();
        feedback.textContent = '';
        start.hidden = true;
        render();
    });
}());
