const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('Station 8 comparison checkpoints grade less than, greater than, and equal correctly', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/planet_hub.html'), 'utf8');
    const start = template.indexOf('function buildShooterCheckpoint(topic)');
    const end = template.indexOf('function ticTacToeWinner(board)', start);
    assert.ok(start !== -1 && end > start, 'checkpoint generator must be present');
    const generator = template.slice(start, end);

    for (const [numbers, expected] of [
        [[2, 2, 4, 3, 4], '<'],
        [[2, 3, 4, 2, 4], '>'],
        [[2, 2, 4, 2, 4], '='],
    ]) {
        const values = numbers.slice();
        const context = {
            randomInt(min, max) {
                const value = values.shift();
                assert.ok(value >= min && value <= max);
                return value;
            },
        };
        const checkpoint = vm.runInNewContext(`${generator}\nbuildShooterCheckpoint('comparing_expressions')`, context);
        assert.equal(checkpoint.answer, expected);
        assert.match(checkpoint.prompt, new RegExp(`Plan A costs ${numbers[1]}x \\+ ${numbers[2]} dollars`));
        assert.match(checkpoint.prompt, new RegExp(`Plan B costs ${numbers[3]}x \\+ ${numbers[4]} dollars`));
        assert.match(checkpoint.prompt, new RegExp(`x = ${numbers[0]}`));
        assert.match(checkpoint.hint, /substitute/i);
        assert.equal(values.length, 0);
    }
});

test('station descriptions explain skills and avoid internal topic identifiers', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/planet_hub.html'), 'utf8');
    const start = template.indexOf('function stationDescFromActivity(activity)');
    const end = template.indexOf('function loadState()', start);
    assert.ok(start !== -1 && end > start);
    const describe = vm.runInNewContext(`${template.slice(start, end)}\nstationDescFromActivity`);
    assert.match(describe({ type: 'quick_facts', skill: 'one_step_add_sub_equations' }), /addition and subtraction equations/);
    assert.match(describe({ type: 'adaptive_practice', skill: 'percent_of' }), /percent of a number/);
    assert.match(describe({ type: 'asteroid_shooter', question_topic: 'comparing_expressions' }), /comparing expressions/);
});
