(function (root) {
    'use strict';

    const levels = [
        [
            ['For x + 5 > 12, which value works: 6, 7, or 8?', '8', ['Add 5 to each possible value of x.', 'A solution must make the left side greater than 12.']],
            ['For 3n <= 18, which value works: 6, 7, or 8?', '6', ['Multiply each possible value of n by 3.', 'The result must be 18 or less.']],
            ['For x > 7, is the circle at 7 open or closed?', 'open', ['Does x > 7 include 7 itself?', 'Use an open circle when the endpoint is not included.']],
            ['Use y = 3x + 2. What is y when x = 4?', '14', ['Replace x with 4.', 'Multiply 3 by 4, then add 2.']]
        ],
        [
            ['Write an inequality: x is at least 15.', 'x >= 15', ['At least includes the stated number and larger numbers.', 'Use >= for greater than or equal to.']],
            ['Write an inequality: n is fewer than 9.', 'n < 9', ['Fewer than means smaller than.', 'The number 9 is not included.']],
            ['For m <= 10, shade left or right from 10?', 'left', ['Find the numbers that are less than 10.', 'Smaller numbers are to the left on a number line.']],
            ['In y = 6x, which variable is independent: x or y?', 'x', ['The independent variable is the input.', 'The value of y depends on the value chosen for x.']],
            ['Use y = 5x. What is y when x = 7?', '35', ['Replace x with 7.', 'Multiply 5 by 7.']],
            ['For y >= 4, is the circle at 4 open or closed?', 'closed', ['Check whether 4 is part of the solution.', 'Use a closed circle when the endpoint is included.']]
        ],
        [
            ['Write an inequality: c is at most 25.', 'c <= 25', ['At most includes 25 and smaller values.', 'Use <= for less than or equal to.']],
            ['For y - 4 < 9, which value works: 12, 13, or 14?', '12', ['Subtract 4 from each possible value.', 'The result must be less than 9.']],
            ['For 24 / m >= 6, which value works: 4, 6, or 8?', '4', ['Divide 24 by each possible value of m.', 'The result must be 6 or greater.']],
            ['An open circle at 12 shades right. Write the inequality using x.', 'x > 12', ['Right means values greater than 12.', 'An open circle means 12 is not included.']],
            ['In y = x + 9, which variable is the dependent output: x or y?', 'y', ['The output changes when the input changes.', 'The equation gives the value that depends on x.']],
            ['A table has pairs (1, 6), (2, 12), and (3, 18). Write the equation starting with y =.', 'y = 6x', ['Compare each output to its input.', 'Each output is 6 times the input.']],
            ['Use y = x + 12. Find x when y = 20.', '8', ['Replace y with 20.', 'Subtract 12 from 20.']],
            ['Does (3, 11) lie on y = 2x + 5? Type yes or no.', 'yes', ['Replace x with 3.', 'Compare 2 times 3 plus 5 with 11.']],
            ['For x <= 8, is 8 included? Type yes or no.', 'yes', ['Look for the equal-to part of the symbol.', '<= means less than or equal to.']]
        ]
    ].map((level) => level.map(([prompt, answer, hints]) => [prompt, answer, ...hints]));

    function normalize(value) {
        return String(value).toLowerCase().replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/\s+/g, '');
    }

    function createGame(saved = { level: 0, position: 0, placed: 0, earned: false }) {
        const { level: savedLevel, position: savedPosition, placed: savedPlaced, earned: savedEarned } = saved;
        if (!Number.isInteger(savedLevel) || savedLevel < 0 || savedLevel >= levels.length ||
            !Number.isInteger(savedPlaced) || savedPlaced < 0 || savedPlaced > levels[savedLevel].length ||
            !Number.isInteger(savedPosition) || savedPosition < 0 || savedPosition > savedPlaced ||
            typeof savedEarned !== 'boolean' || (savedEarned && (savedPosition !== savedPlaced || savedPlaced === levels[savedLevel].length))) {
            throw new Error('Invalid Star-Bridge progress.');
        }
        let level = savedLevel;
        let position = savedPosition;
        let placed = savedPlaced;
        let earned = savedEarned;

        return {
            save() {
                return { level, position, placed, earned };
            },
            snapshot() {
                return {
                    level,
                    position,
                    placed,
                    earned,
                    count: levels[level].length,
                    question: position === placed && placed < levels[level].length && !earned ? levels[level][placed] : null,
                    atExit: position === levels[level].length
                };
            },
            matches(answer) {
                const question = this.snapshot().question;
                return Boolean(question && normalize(answer) === normalize(question[1]));
            },
            earn() {
                if (!this.snapshot().question) return false;
                earned = true;
                return true;
            },
            place(index) {
                if (!earned || index !== placed || position !== placed) return false;
                placed += 1;
                earned = false;
                return true;
            },
            move(target) {
                if (!Number.isInteger(target) || Math.abs(target - position) !== 1 || target < 0 || target > placed) return false;
                position = target;
                return true;
            },
            nextLevel() {
                if (!this.snapshot().atExit || level === levels.length - 1) return false;
                level += 1;
                position = 0;
                placed = 0;
                earned = false;
                return true;
            },
            restart() {
                if (!this.snapshot().atExit || level !== levels.length - 1) return false;
                level = 0;
                position = 0;
                placed = 0;
                earned = false;
                return true;
            }
        };
    }

    const api = { levels, normalize, createGame };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.StarBridge = api;
}(typeof window !== 'undefined' ? window : globalThis));
