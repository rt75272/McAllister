const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const stationsSource = fs.readFileSync(path.join(__dirname, '../static/js/planet_six_stations.js'), 'utf8');
const template = fs.readFileSync(path.join(__dirname, '../templates/planet_hub.html'), 'utf8');
const stationsContext = { window: {} };
vm.runInNewContext(stationsSource, stationsContext);
const stations = stationsContext.window.planetSixStations;

test('Unit 6 has the requested ten four-question quizzes and playable practice missions', () => {
    const answers = [
        ['8', '6', '12', '4'], ['x >= 15', 'n < 9', 'c <= 25', 'h > 48'],
        ['open', 'left', 'closed', 'x > 12'], ['x', 'p', 't', 'y'],
        ['14', '35', '8', '19'], ['y = 6x', 'yes', 'y = x + 5', '24'],
        ['p >= 50', 'c = 8t', '48', 'w <= 15'], ['no', 's <= 30', '18', 'yes'],
        ['subtraction', 'division', '<=', 'variable'], ['9', '7', 'x <= 11', '28']
    ];
    assert.equal(stations.length, 10);
    stations.forEach((station, index) => {
        assert.deepEqual(Array.from(station.quiz, (question) => question[1]), answers[index]);
        assert.ok(station.quiz.every(([prompt]) => prompt.startsWith('Checkpoint:')));
        if (index !== 8) assert.equal(station.practice.length, 4);
    });
});

test('portal normalizes answers, resets a broken streak, and awards only after four correct answers', () => {
    const begin = template.indexOf('function loadGamePortal(container, station, activity)');
    const end = template.indexOf('// MINI-GAME: ASTEROID SHOOTER', begin);
    const normalizeStart = template.indexOf('function normalizeChallengeAnswer(value)');
    const normalizeEnd = template.indexOf('function loadAdaptivePractice', normalizeStart);
    assert.ok(begin !== -1 && end > begin && normalizeStart !== -1 && normalizeEnd > normalizeStart);

    let elements = {};
    function element() {
        return {
            value: '', textContent: '', style: {}, disabled: false,
            addEventListener(name, fn) { this[name] = fn; },
            focus() {}
        };
    }
    const container = {
        set innerHTML(value) {
            elements = Object.fromEntries(['portal-prompt', 'portal-answer', 'portal-submit', 'portal-feedback'].map((id) => [id, element()]));
        }
    };
    let awards = 0;
    const context = {
        document: { getElementById: (id) => elements[id] },
        window: {
            location: { pathname: '/semester-1/planet-6', search: '' },
            normalizePlanetSixAnswer: stationsContext.window.normalizePlanetSixAnswer
        },
        activeStationRun: { solved: 0, required: 4 },
        activeModalCleanup: null,
        progressBanner: () => '',
        bindEnterSubmit: () => {},
        awardStation: () => { awards += 1; },
        closeModal: () => {},
        setTimeout: () => 1,
        clearTimeout: () => {},
        encodeURIComponent
    };
    vm.runInNewContext(`${template.slice(normalizeStart, normalizeEnd)}\n${template.slice(begin, end)}`, context);
    const activity = {
        quiz_streak: true, game_url: '/mission', game_name: 'Keyword Translator',
        question_bank: Array.from(stations[1].quiz, ([prompt, answer]) => ({ prompt, answer }))
    };
    context.loadGamePortal(container, {}, activity);
    function submit(value) {
        elements['portal-answer'].value = value;
        elements['portal-submit'].click();
    }
    assert.match(elements['portal-prompt'].textContent, /<= or >=/);
    submit('x>=15%');
    assert.equal(context.activeStationRun.solved, 0);
    submit(' X>= 15 ');
    assert.equal(context.activeStationRun.solved, 1);
    submit('n > 9');
    assert.equal(context.activeStationRun.solved, 0);
    assert.match(elements['portal-feedback'].textContent, /resets/);
    for (const answer of ['x>=15', 'N<9', 'c <= 25', 'H>48']) submit(answer);
    assert.equal(context.activeStationRun.solved, 4);
    assert.equal(awards, 1);
    assert.equal(elements['portal-submit'].disabled, true);
});
