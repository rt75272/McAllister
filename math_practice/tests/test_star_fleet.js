const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../templates/star-fleet-battleship.html'), 'utf8');
const teamLabelLogic = source.slice(source.indexOf('function teamLabel('), source.indexOf('function countryForTeam('));

function element() {
    const classes = new Set();
    return {
        children: [], style: {}, textContent: '', className: '',
        classList: {
            add: (...names) => names.forEach(name => classes.add(name)),
            remove: (...names) => names.forEach(name => classes.delete(name)),
            contains: name => classes.has(name),
            toggle: (name, force) => force ? classes.add(name) : classes.delete(name),
        },
        appendChild(child) { this.children.push(child); },
        prepend(child) { this.children.unshift(child); },
        replaceChildren(...children) { this.children = children; },
        addEventListener() {},
        set innerHTML(value) { this.children = []; },
    };
}

test('ocean radar keeps unhit ships indistinguishable until reveal', () => {
    const start = source.indexOf('function renderSingleRadar(');
    const end = source.indexOf('// --- EQUATION CHALLENGE MODAL ---', start);
    const elements = Object.fromEntries(['grid', 'hull', 'bar', 'pills'].map(id => [id, element()]));
    const c = {
        document: { getElementById: id => elements[id], createElement: element },
        gameState: {
            turn: 'A', gameOver: false,
            fleets: { B: { ships: [{ name: 'Scout', size: 2, cells: ['A1', 'A2'] }], shots: {} } },
        },
        ROWS: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], COLS: [1, 2, 3, 4, 5, 6, 7],
        revealAllShips: false, makeLabel: element, openEquationModal() {},
    };
    vm.runInNewContext(source.slice(start, end), c);
    c.renderSingleRadar('B', 'grid', 'hull', 'bar', 'pills');
    let ship = elements.grid.children[9];
    let empty = elements.grid.children[11];
    assert.equal(ship.className, empty.className);
    assert.equal(ship.textContent, empty.textContent);
    assert.equal(ship.classList.contains('revealed-ship'), false);
    c.revealAllShips = true;
    c.renderSingleRadar('B', 'grid', 'hull', 'bar', 'pills');
    ship = elements.grid.children[9];
    empty = elements.grid.children[11];
    assert.equal(ship.classList.contains('revealed-ship'), true);
    assert.equal(empty.classList.contains('revealed-ship'), false);
});

test('live questions publish for each turn when randomUUID is unavailable', () => {
    const start = source.indexOf('function openLiveQuestion(');
    const end = source.indexOf('function displayLiveVotes(', start);
    const elements = Object.fromEntries(
        ['live-votes', 'live-vote-summary', 'live-vote-options', 'live-question-status']
            .map(id => [id, element()])
    );
    const published = [];
    const c = {
        document: { getElementById: id => elements[id] },
        liveRoom: 'room', liveQuestion: null, liveQuestionSequence: 0, liveVoteSignature: '',
        gameState: { turn: 'A' }, crypto: {},
        publishLiveState() { published.push(c.liveQuestion); },
    };
    vm.runInNewContext(`${teamLabelLogic}\n${source.slice(start, end)}`, c);
    c.openLiveQuestion({ eq: 'x + 2 = 4', ans: 2 });
    c.gameState.turn = 'B';
    c.openLiveQuestion({ eq: 'x - 3 = 4', ans: 7 });
    assert.equal(published.length, 2);
    assert.deepEqual(published.map(q => q.team), ['A', 'B']);
    assert.notEqual(published[0].id, published[1].id);
    assert.equal(new Set(published[0].choices).size, 4);
    assert.ok(published[0].choices.includes('2'));
});

test('student voting choices are labeled A through D without changing their values', () => {
    const student = fs.readFileSync(path.join(__dirname, '../templates/star-fleet-join.html'), 'utf8');
    const start = student.indexOf('function renderQuestion(');
    const end = student.indexOf('function showState(', start);
    const elements = Object.fromEntries(['question-card', 'question-text', 'choices', 'board-card'].map(id => [id, element()]));
    let questionScrolls = 0;
    let boardScrolls = 0;
    elements['question-card'].scrollIntoView = () => { questionScrolls++; };
    elements['board-card'].scrollIntoView = () => { boardScrolls++; };
    const c = {
        document: {
            getElementById: id => elements[id],
            createElement: () => ({ setAttribute(name, value) { this[name] = value; }, addEventListener() {} }),
        },
        lastQuestion: '', lastQuestionId: null, busy: false,
    };
    vm.runInNewContext(student.slice(start, end), c);
    c.renderQuestion({ id: 'one', text: 'x + 2 = 4', choices: ['1', '2', '3', '4'] }, '2');
    assert.deepEqual(elements.choices.children.map(button => button.textContent), ['A. 1', 'B. 2', 'C. 3', 'D. 4']);
    assert.deepEqual(elements.choices.children.map(button => button['aria-pressed']), ['false', 'true', 'false', 'false']);
    assert.equal(questionScrolls, 1);
    c.renderQuestion({ id: 'one', text: 'x + 2 = 4', choices: ['1', '2', '3', '4'] }, '1');
    assert.equal(questionScrolls, 1);
    c.renderQuestion(null, null);
    assert.equal(boardScrolls, 1);
});

test('publishing errors are visible in the question window and clear after retry', async () => {
    const start = source.indexOf('async function flushLiveState(');
    const end = source.indexOf('function openLiveQuestion(', start);
    const elements = Object.fromEntries(['live-status', 'live-question-status'].map(id => [id, element()]));
    const question = { id: 'one', team: 'A' };
    let failing = true;
    const c = {
        document: { getElementById: id => elements[id] },
        liveRoom: 'room', liveQuestion: question, liveDesired: { question }, liveSyncRunning: false,
        liveRetryTimer: null, clearTimeout() {}, setTimeout() { return 1; },
        async liveRequest() { if (failing) throw new Error('offline'); },
    };
    vm.runInNewContext(`${teamLabelLogic}\n${source.slice(start, end)}`, c);
    await c.flushLiveState();
    assert.match(elements['live-question-status'].textContent, /not sent: offline/);
    failing = false;
    await c.flushLiveState();
    assert.equal(elements['live-question-status'].textContent, 'Question sent to Team 1.');
});

test('misses produce water ripples while reduced motion omits them', () => {
    const start = source.indexOf('function triggerExplosion(');
    const end = source.indexOf('function animateParticles()', start);
    let reduced = false;
    const c = {
        window: { matchMedia: () => ({ matches: reduced }) },
        document: { getElementById: () => element() }, Math,
    };
    vm.createContext(c);
    vm.runInContext(`let particles = []; let ripples = []; ${source.slice(start, end)}`, c);
    c.triggerExplosion(50, 60, 'miss');
    assert.equal(vm.runInContext('ripples.length', c), 2);
    assert.ok(vm.runInContext('particles.every(p => p.isSplash && !p.isDebris)', c));
    vm.runInContext('particles = []; ripples = []', c);
    reduced = true;
    c.triggerExplosion(50, 60, 'miss');
    assert.equal(vm.runInContext('ripples.length', c), 0);
    assert.ok(vm.runInContext('particles.every(p => !p.isSplash)', c));
    vm.runInContext('particles = []; ripples = []', c);
    reduced = false;
    c.triggerExplosion(50, 60, 'hit');
    assert.equal(vm.runInContext('ripples.length', c), 0);
    assert.ok(vm.runInContext('particles.some(p => p.isDebris)', c));
});

test('country fleets preserve their ship names and sizes for manual and random placement', () => {
    const config = source.slice(source.indexOf('const SHIPS_CONFIG ='), source.indexOf('const ROWS ='));
    const fleetLogic = source.slice(source.indexOf('function countryForTeam('), source.indexOf('function startPrivacyCurtain('));
    const placement = source.slice(source.indexOf('function placeSelectedShipAt('), source.indexOf('function updateLockButton('));
    const countries = {
        'country-team-a': { value: 'Japan' },
        'country-team-b': { value: 'Canada' },
        'country-feedback': { textContent: '' },
    };
    const random = Object.create(Math);
    let seed = 41;
    random.random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const c = {
        document: { getElementById: id => countries[id] },
        ROWS: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], COLS: [1, 2, 3, 4, 5, 6, 7],
        setupPhaseTeam: 'A', selectedShipId: 'dreadnought', isHorizontal: true, tempPlacements: [],
        renderShipList() {}, renderSetupGrid() {}, updateLockButton() {}, Math: random,
    };
    vm.runInNewContext(`${config}\n${fleetLogic}\n${placement}`, c);
    assert.equal(c.validCountryChoices(), true);
    c.placeSelectedShipAt(0, 0);
    c.placeSelectedShipAt(1, 0);
    c.placeSelectedShipAt(2, 0);
    assert.deepEqual(Array.from(c.tempPlacements, ship => [ship.name, ship.cells.length]), [
        ['Yamato', 4], ['Mogami', 3], ['Yukikaze', 2],
    ]);
    const fleet = c.generateRandomFleet('B');
    assert.deepEqual(Array.from(fleet, ship => [ship.name, ship.cells.length]), [
        ['HMCS Bonaventure', 4], ['HMCS Ontario', 3], ['HMCS Haida', 2],
    ]);
    assert.equal(new Set(fleet.flatMap(ship => ship.cells)).size, 9);
    countries['country-team-b'].value = 'Japan';
    assert.equal(c.validCountryChoices(), false);
    assert.match(countries['country-feedback'].textContent, /different country/);
    for (const country of ['United States', 'United Kingdom', 'Canada', 'France', 'Japan']) {
        countries['country-team-a'].value = country;
        const ships = c.shipsForTeam('A');
        assert.equal(ships.length, 3);
        for (const ship of ships) {
            assert.ok(ship.fact.includes(ship.name), `${ship.name} must have its own fact`);
            assert.equal(new URL(ship.source).protocol, 'https:');
        }
    }
});

test('every third hit logs a sourced fact only about the ship just hit', () => {
    const start = source.indexOf('function recordHitFact(');
    const end = source.indexOf('// --- EVENT LISTENERS ---', start);
    const entries = element();
    const c = {
        gameState: { successfulHits: 0 },
        document: {
            createElement: element,
            createTextNode: text => ({ textContent: text }),
            getElementById: () => entries,
        },
    };
    vm.runInNewContext(source.slice(start, end), c);
    const first = { name: 'First', fact: 'First fact.', source: 'https://example.com/first' };
    const third = { name: 'Third', fact: 'Third fact.', source: 'https://example.com/third' };
    c.recordHitFact(first);
    c.recordHitFact(first);
    assert.equal(entries.children.length, 0);
    c.recordHitFact(third);
    assert.equal(entries.children.length, 1);
    assert.equal(entries.children[0].children[0].textContent, 'Ship history: Third fact. ');
    assert.equal(entries.children[0].children[1].href, third.source);
    assert.equal(entries.children[0].children[1].rel, 'noopener noreferrer');
    c.recordHitFact(first);
    c.recordHitFact(first);
    assert.equal(entries.children.length, 1);
    c.recordHitFact(first);
    assert.equal(entries.children.length, 2);
});

test('misses and misfires do not count as hits and a new battle resets the cadence', () => {
    const shotLogic = source.slice(source.indexOf('function handleShotSubmission('), source.indexOf('function checkVictoryCondition('));
    const factLogic = source.slice(source.indexOf('function recordHitFact('), source.indexOf('// --- EVENT LISTENERS ---'));
    const launchLogic = source.slice(source.indexOf('function launchBattle('), source.indexOf('function makeLabel('));
    const ids = ['answer-input', 'equation-modal', 'name-team-a', 'name-team-b', 'radar-grid-a',
        'radar-grid-b', 'story-entries', 'privacy-curtain', 'secret-setup-view', 'battle-view',
        'fleet-country-a', 'fleet-country-b', 'reveal-toggle-btn'];
    const elements = Object.fromEntries(ids.map(id => [id, element()]));
    for (const id of ['radar-grid-a', 'radar-grid-b']) {
        elements[id].getBoundingClientRect = () => ({ left: 0, top: 0, width: 10, height: 10 });
    }
    const ship = { name: 'Target', fact: 'Target fact.', source: 'https://example.com/target', cells: ['A1', 'A2', 'A3'] };
    const c = {
        document: {
            getElementById: id => elements[id],
            createElement: element,
            createTextNode: text => ({ textContent: text }),
        },
        gameState: {
            turn: 'A', successfulHits: 0,
            fleets: {
                A: { ships: [{ cells: ['B1', 'B2', 'B3'] }], shots: {} },
                B: { ships: [ship], shots: {} },
            },
        },
        revealAllShips: false,
        parseStudentNumber: Number, playSound() {}, triggerExplosion() {}, addStoryLog() {},
        checkVictoryCondition() {}, renderBattleBoards() {}, publishLiveState() {}, countryForTeam: team => team,
    };
    vm.runInNewContext(`${shotLogic}\n${factLogic}\n${launchLogic}`, c);
    function fire(targetTeam, coord, answer) {
        c.gameState.pendingShot = {
            targetTeam, coord, eqObj: { eq: 'x = 2', ans: 2 },
            cellEl: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }) },
        };
        elements['answer-input'].value = String(answer);
        c.handleShotSubmission();
    }
    fire('B', 'G7', 2);
    fire('A', 'G7', 3);
    assert.equal(c.gameState.successfulHits, 0);
    assert.match(c.gameState.answerFeedback, /incorrect answer/i);
    assert.match(c.gameState.answerFeedback, /Team 2/);
    assert.match(c.gameState.answerFeedback, /x = 2/);
    assert.equal(Object.values(c.gameState.fleets.B.shots).filter(shot => shot === 'hit').length, 1);
    fire('B', ship.cells[0], 2);
    assert.equal(c.gameState.answerFeedback, '');
    for (const coord of ship.cells.slice(1)) fire('B', coord, 2);
    assert.equal(c.gameState.successfulHits, 3);
    assert.equal(elements['story-entries'].children.length, 1);
    c.gameState.answerFeedback = 'Previous answer was incorrect.';
    c.launchBattle();
    assert.equal(c.gameState.successfulHits, 0);
    assert.equal(c.gameState.answerFeedback, '');
    assert.equal(elements['story-entries'].children.length, 0);
    fire('B', 'A1', 2);
    fire('B', 'A2', 2);
    assert.equal(elements['story-entries'].children.length, 0);
});
