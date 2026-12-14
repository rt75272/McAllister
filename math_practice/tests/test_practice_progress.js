const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const root = path.join(__dirname, '..');
const games = [
    ['static/context_clues.js', 'ContextCluesGame', 'firstInference', 'clueMaster'],
    ['static/js/sentence_fixer.js', 'SentenceFixerGame', 'firstFix', 'sentenceStar'],
    ['static/js/word_match.js', 'WordMatchGame', 'firstMatch', 'wordMaster'],
    ['static/js/expression_comparison.js', 'ExpressionComparisonGame', 'firstCompare', 'mathMaster']
];

for (const [file, className, first, master] of games) {
    test(`${className} preserves statistics and achievement thresholds`, () => {
        const elements = Object.fromEntries(['score', 'streak', 'correct', 'total', 'accuracy'].map(key => [key, {}]));
        const unlocked = [];
        const document = {
            getElementById: key => elements[key],
            querySelector: selector => ({
                classList: { add: () => unlocked.push(selector.match(/"([^"]+)"/)[1]) }
            })
        };
        const context = vm.createContext({ document, window: { addEventListener() {} } });
        vm.runInContext(fs.readFileSync(path.join(root, 'static/js/games/practice_progress.js'), 'utf8'), context);
        vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
        const game = vm.runInContext(`Object.create(${className}.prototype)`, context);
        Object.assign(game, {
            score: 0, streak: 0, correct: 0, total: 0,
            achievements: { [first]: false, streakFive: false, perfectTen: false, [master]: false }
        });

        game.updateStats();
        game.checkAchievements();
        assert.equal(elements.accuracy.textContent, '0%');
        assert.deepEqual(unlocked, []);

        Object.assign(game, { score: 30, streak: 0, correct: 5, total: 6 });
        game.updateStats();
        game.checkAchievements();
        game.checkAchievements();
        assert.equal(elements.score.textContent, 30);
        assert.equal(elements.streak.textContent, 0);
        assert.equal(elements.correct.textContent, 5);
        assert.equal(elements.total.textContent, 6);
        assert.equal(elements.accuracy.textContent, '83%');
        assert.deepEqual(unlocked, [first, 'streakFive']);

        game.correct = 25;
        game.checkAchievements();
        assert.deepEqual(unlocked, [first, 'streakFive', 'perfectTen', master]);
    });
}
