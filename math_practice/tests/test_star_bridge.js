const test = require('node:test');
const assert = require('node:assert/strict');
const { levels, normalize, createGame } = require('../static/js/games/star_bridge.js');

test('checkpoints cover the three required levels and normalize plain-text inequalities', () => {
    assert.deepEqual(levels.map((level) => level.length), [4, 6, 9]);
    assert.deepEqual(levels.map((level) => level.map((question) => question[1])), [
        ['8', '6', 'open', '14'],
        ['x >= 15', 'n < 9', 'left', 'x', '35', 'closed'],
        ['c <= 25', '12', '4', 'x > 12', 'y', 'y = 6x', '8', 'yes', 'yes']
    ]);
    assert.equal(normalize(' X ≥ 15 '), normalize('x>=15'));
    assert.equal(normalize('c ≤ 25'), normalize('c <= 25'));
    assert.ok(levels.flat().every((question) => question.length === 4 && question.every(Boolean)));
});

test('each checkpoint earns one piece, powers one bridge, and gates the exit', () => {
    let game = createGame();
    assert.equal(game.move(1), false);
    assert.equal(game.place(0), false);
    assert.equal(game.restart(), false);
    for (let level = 0; level < levels.length; level += 1) {
        for (let index = 0; index < levels[level].length; index += 1) {
            assert.equal(game.nextLevel(), false);
            assert.equal(game.matches('not the answer'), false);
            assert.equal(game.matches(levels[level][index][1]), true);
            assert.equal(game.earn(), true);
            assert.equal(game.earn(), false);
            assert.equal(game.move(index + 1), false);
            game = createGame(game.save());
            assert.equal(game.matches(levels[level][index][1]), false);
            assert.equal(game.place(index + 1), false);
            assert.equal(game.place(index), true);
            assert.equal(game.place(index), false);
            assert.equal(game.move(index + 1), true);
        }
        assert.equal(game.snapshot().atExit, true);
        assert.equal(game.nextLevel(), level < levels.length - 1);
    }
    assert.equal(game.restart(), true);
    assert.deepEqual(game.save(), { level: 0, position: 0, placed: 0, earned: false });
});

test('invalid saved progress is rejected', () => {
    assert.throws(() => createGame({ level: 0, position: 4, placed: 0, earned: false }), /Invalid/);
    assert.throws(() => createGame({ level: 0, position: 4, placed: 4, earned: true }), /Invalid/);
});
