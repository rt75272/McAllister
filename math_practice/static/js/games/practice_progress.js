const PracticeProgress = {
    updateStats(game) {
        for (const key of ['score', 'streak', 'correct', 'total']) {
            document.getElementById(key).textContent = game[key];
        }
        const accuracy = game.total > 0 ? Math.round((game.correct / game.total) * 100) : 0;
        document.getElementById('accuracy').textContent = `${accuracy}%`;
    },

    checkAchievements(game, first, master) {
        // These games award all four achievements by total correct answers, not streak.
        for (const [key, threshold] of [[first, 1], ['streakFive', 5], ['perfectTen', 10], [master, 25]]) {
            if (!game.achievements[key] && game.correct >= threshold) {
                game.achievements[key] = true;
                const element = document.querySelector(`.achievement[data-achievement="${key}"]`);
                if (element) element.classList.add('unlocked');
            }
        }
    }
};
