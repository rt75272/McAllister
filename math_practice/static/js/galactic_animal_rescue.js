(function () {
    'use strict';

    const stageEl = document.getElementById('stage');
    const centerEl = document.getElementById('center-panel');
    const sideEl = document.getElementById('side-panel');
    const mapEl = document.getElementById('constellation');
    const d20Btn = document.getElementById('d20-btn');
    const overlay = document.getElementById('d20-overlay');
    const imgBase = stageEl.dataset.imgBase;

    const CREATURES = {
        leopard: { name: 'Star-Leopard', icon: '🐆' },
        tiger: { name: 'Cosmic Sky-Tiger', icon: '🐅' },
        pangolizard: { name: 'Crystal-Spiked Pangolizard', icon: '🦎' },
        wolf: { name: 'Nebula Frost-Wolf', icon: '🐺' },
        behemoth: { name: 'Magma-Spiked Behemoth', icon: '🦏' },
        dragon: { name: 'Nova Void-Dragon', icon: '🐉' }
    };

    const GENERIC_HINT = 'Not quite. Evaluate both sanctuaries step by step, then compare them.';
    const ch = (text, correct, hint) => ({ text, correct: !!correct, hint: hint || GENERIC_HINT });

    // Each stage builds a fresh problem from a pool of values, so no two plays look the same.
    // `wrong` lists typical student mistakes, used to build believable value choices.
    const PROBLEMS = {
        s1: { v: 'b', values: [4, 5, 6, 7, 8, 9],
            a: { text: '4b + 12', f: v => 4 * v + 12, wrong: v => [4 * (v + 12), 4 * v - 12] },
            b: { text: '5(b + 1)', f: v => 5 * (v + 1), wrong: v => [5 * v + 1, 5 + v + 1] },
            tip: 'Check your distribution. Did you multiply 5 by both b and 1?' },
        s2: { v: 'x', values: [3, 4, 5], 
            a: { text: '3x² − 5', f: v => 3 * v * v - 5, wrong: v => [(3 * v) ** 2 - 5, 6 * v - 5] },
            b: { text: '2(3x + 10)', f: v => 2 * (3 * v + 10), wrong: v => [6 * v + 10, 3 * v + 20] },
            tip: 'PEMDAS check! Square x first before multiplying by 3, and distribute the 2 to both 3x and +10.' },
        s3: { v: 'y', values: [2, 3, 4, 5, 6],
            a: { text: '2(y + 8) + 3y', f: v => 2 * (v + 8) + 3 * v, wrong: v => [5 * v + 8, 2 * (v + 8)] },
            b: { text: '6y + 11', f: v => 6 * v + 11, wrong: v => [6 * v - 11, 6 + v + 11] },
            tip: "Distribute the 2 to both y and +8, and don't forget to add + 3y at the end of Sanctuary A!" },
        s4: { v: 'x', values: [6, 7, 8, 9],
            a: { text: '12 + 4x', f: v => 12 + 4 * v, wrong: v => [16 * v, 16 + v] },
            b: { text: '6x − 5', f: v => 6 * v - 5, wrong: v => [6 * v + 5, 6 * (v - 5)] },
            tip: "Order of operations! Multiply 4 · x before adding 12, and don't forget to subtract 5 in Sanctuary B." },
        s5: { v: 'y', values: [3, 4, 5, 6, 7],
            a: { text: '4(2y + 3) − 2', f: v => 4 * (2 * v + 3) - 2, wrong: v => [8 * v + 3 - 2, 4 * (2 * v + 3) + 2] },
            b: { text: '10y', f: v => 10 * v, wrong: v => [10 + v] },
            tip: "Distribute the 4 to both 2y and +3, and don't forget to subtract 2 at the end of Sanctuary A!" },
        s6: { v: 'x', values: [2, 3, 4],
            a: { text: '4 · 2ˣ − 5', f: v => 4 * 2 ** v - 5, wrong: v => [8 ** v - 5, 8 * v - 5] },
            b: { text: '3(x² + 1)', f: v => 3 * (v * v + 1), wrong: v => [3 * v * v + 1, 3 * (2 * v + 1)] },
            tip: 'Exponents come before multiplication! Solve 2ˣ first, then multiply by 4, and square x before adding 1.' }
    };

    const shuffle = list => {
        for (let i = list.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
    };

    function valueChoices(answer, mistakes) {
        const options = new Set();
        mistakes.concat([answer + 1, answer - 1, answer + 2, answer - 2, answer + 10]).forEach(n => {
            if (n > 0 && n !== answer && options.size < 3) options.add(n);
        });
        return shuffle([answer, ...options]);
    }

    function makeProblem(s, avoid) {
        const def = s.problem;
        const pool = def.values.filter(v => v !== avoid);
        const value = pool[Math.floor(Math.random() * pool.length)];
        const aVal = def.a.f(value);
        const bVal = def.b.f(value);
        const answer = aVal > bVal ? '>' : aVal < bVal ? '<' : '=';
        return {
            stage: s.id, value, answer, tip: def.tip, step: 0,
            checks: [
                { who: 'A', answer: aVal, choices: valueChoices(aVal, def.a.wrong(value)) },
                { who: 'B', answer: bVal, choices: valueChoices(bVal, def.b.wrong(value)) }
            ]
        };
    }

    function problemFor(s) {
        if (!state.problem || state.problem.stage !== s.id) state.problem = makeProblem(s);
        return state.problem;
    }

    function storyFor(s) {
        if (!s.problem) return s.story;
        const v = s.problem.v;
        return s.story.replace(new RegExp(`\\b${v} = \\d+`), `${v} = ${problemFor(s).value}`);
    }

    const STAGES = {
        intro: { id: 'intro', bg: '1_jungle_leopard.jpg', type: 'intro', node: 0 },
        s1: {
            id: 's1', bg: '1_jungle_leopard.jpg', type: 'challenge', creature: 'leopard', node: 0, target: 10, next: 's2',
            title: 'The Luminous Jungle Canopy',
            story: "A storm scattered Planet 4's wildlife, and a Star-Leopard is stuck in the canopy! Each sanctuary runs on glow-vine energy, and b is the number of vines connected. The beam locks onto the stronger one. With b = 6 vines, which wins?",
            problem: PROBLEMS.s1
        },
        s2: {
            id: 's2', bg: '2_highlands_tiger.jpg', type: 'challenge', creature: 'tiger', node: 1, target: 10, next: 'split',
            title: 'The Glowing Highlands',
            story: "High in the neon peaks, the Sky-Tiger's shield is flickering! Each sanctuary charges from storm crystals, and x is how many pylons are online. With x = 4 pylons lit, will the shield hold?",
            problem: PROBLEMS.s2
        },
        split: {
            id: 'split', bg: '2b_split_path.jpg', type: 'split', node: 2,
            title: 'Choose Your Own Path',
            story: 'The trail splits into two dangerous regions! Discuss with your party and click which endangered animal you want to rescue next.'
        },
        s3: {
            id: 's3', bg: '3_caverns_pangolizard.jpg', type: 'challenge', creature: 'pangolizard', node: 3, target: 10, next: 's5',
            title: 'The Crystal Caverns',
            story: "Deep in the crystal caves, a Pangolizard is cornered behind a barrier! Each reading adds extra energy, and y is the number of shards you tune. With y = 3 shards, which sanctuary reading breaks the barrier?",
            problem: PROBLEMS.s3
        },
        s4: {
            id: 's4', bg: '4_tundra_wolf.jpg', type: 'challenge', creature: 'wolf', node: 4, target: 12, next: 's5',
            title: 'The Frozen Tundra',
            story: "Blizzards howl across the ice fields where a Frost-Wolf is stranded! Each sanctuary runs heat lamps, and x is how many you set up. With x = 8 lamps, which shield warms the wolf's den more?",
            problem: PROBLEMS.s4
        },
        s5: {
            id: 's5', bg: '5_volcano_behemoth.jpg', type: 'challenge', creature: 'behemoth', node: 5, target: 10, next: 's6',
            title: 'The Volcanic Caldera',
            story: "Both paths meet at the molten cliffs! The Behemoth stays calm only when its cooling vents are perfectly balanced, and y is the number of vents you open. With y = 5 vents, will they balance?",
            problem: PROBLEMS.s5
        },
        s6: {
            id: 's6', bg: '6_nebula_dragon.jpg', type: 'challenge', creature: 'dragon', node: 6, target: 10, next: 'victory',
            title: 'The Void Nebula Finale',
            story: "Final rescue on the orbital platform! The Void-Dragon's star-matter doubles with every pulse, and x is the number of pulses. With x = 3 pulses, can you calm it and save Planet 4?",
            problem: PROBLEMS.s6
        },
        victory: {
            id: 'victory', bg: '4_tundra_wolf.jpg', type: 'victory', node: 6,
            title: 'Mission Complete: Planet 4 Saved!',
            story: 'Every rescued creature is safe, and Planet 4 is glowing again. Amazing teamwork, Rescue Crew!'
        }
    };

    const SIDE_QUESTS = [
        {
            prompt: 'Compare 2³ and 3²',
            choices: ['>', '<', '='].map(op => ch(op, op === '<')),
            symbols: true,
            hint: '2³ means 2 · 2 · 2, and 3² means 3 · 3. Work out both, then compare.'
        },
        {
            prompt: 'Evaluate 20 − 3 · 4 + 2',
            choices: [ch('70'), ch('10', true), ch('2'), ch('22')],
            hint: 'Multiply first (3 · 4 = 12), then work left to right.'
        },
        {
            prompt: 'Which expression equals 4(x + 3)?',
            choices: [ch('4x + 3'), ch('7x'), ch('4x + 12', true), ch('4x + 7')],
            hint: 'Distribute the 4 to both x and +3.'
        }
    ];

    // Node centers on the constellation artwork, as % of the stage (x/2000, y/1116).
    const NODES = [
        { x: 527, y: 947 }, { x: 609, y: 965 }, { x: 679, y: 921 },
        { x: 757, y: 960 }, { x: 766, y: 875 }, { x: 833, y: 934 }, { x: 838, y: 1018 }
    ];
    const NODE_NAMES = ['Jungle Canopy', 'Glowing Highlands', 'Path Split', 'Path A: Crystal Caverns', 'Path B: Frozen Tundra', 'Volcanic Caldera', 'Void Nebula'];

    const state = {
        stage: 'intro', rescued: [], path: null, answered: false, problem: null, symbolDone: false, checkWrong: new Set(), cooling: false, coolToken: 0, locked: false, rescuedNow: false,
        quest: null, questIndex: 0, hint: '', wrong: new Set(), lastRoll: null
    };

    /* ---------- DOM helpers ---------- */
    function el(tag, className, text) {
        const e = document.createElement(tag);
        if (className) e.className = className;
        if (text !== undefined) e.textContent = text;
        return e;
    }

    function currentStage() { return STAGES[state.stage]; }

    function rescueTarget() {
        const s = currentStage();
        return s.type === 'challenge' ? s.target : null;
    }

    /* ---------- Rendering ---------- */
    function render() {
        const s = currentStage();
        stageEl.style.backgroundImage = `url("${imgBase}${s.bg}")`;
        renderCenter(s);
        renderSide(s);
        renderMap(s);
        d20Btn.classList.toggle('attn', s.type === 'challenge' && state.answered && !state.rescuedNow);
        centerEl.scrollTop = 0;
    }

    function renderCenter(s) {
        centerEl.replaceChildren();
        if (state.quest) return renderQuest();
        if (s.type === 'intro') {
            centerEl.append(el('h2', '', 'The Great Galactic Animal Rescue'));
            centerEl.append(el('p', '', 'A cosmic storm scattered the wildlife of Planet 4. Solve each expression comparison, then click the D20 dice icon on the left to roll for the rescue.'));
            const row = el('div', 'row');
            const go = el('button', 'btn primary', 'Begin Rescue Mission');
            go.type = 'button';
            go.addEventListener('click', () => goTo('s1'));
            row.append(go);
            centerEl.append(row);
        } else if (s.type === 'challenge') {
            renderChallenge(s);
        } else if (s.type === 'split') {
            renderSplit(s);
        } else {
            renderVictory(s);
        }
    }

    function renderChallenge(s) {
        const pr = problemFor(s);
        const def = s.problem;
        centerEl.append(el('h2', '', `📍 ${s.title}`));
        const prob = el('p', 'problem');
        prob.innerHTML = `Compare <b>Sanctuary A:</b> ${def.a.text} and <b>Sanctuary B:</b> ${def.b.text} when <b>${def.v} = ${pr.value}</b>.`;
        centerEl.append(prob);

        const grid = el('div', 'choices compare');
        ['>', '<', '='].forEach(op => {
            const b = el('button', 'choice', op);
            b.type = 'button';
            if (state.wrong.has(op)) b.classList.add('wrong');
            if (state.symbolDone && op === pr.answer) b.classList.add('right');
            b.disabled = state.symbolDone || state.cooling;
            b.addEventListener('click', () => pickSymbol(s, op));
            grid.append(b);
        });
        centerEl.append(grid);

        // Value questions make a lucky symbol guess worthless: both sanctuaries must be evaluated.
        if (state.symbolDone) {
            pr.checks.slice(0, pr.step).forEach(done => {
                centerEl.append(el('p', 'done-check', `✔ Sanctuary ${done.who} = ${done.answer}`));
            });
            if (pr.step < pr.checks.length) {
                const check = pr.checks[pr.step];
                centerEl.append(el('p', 'problem', `Check your work: what is the value of Sanctuary ${check.who}?`));
                const checkGrid = el('div', 'choices check');
                check.choices.forEach(value => {
                    const b = el('button', 'choice', String(value));
                    b.type = 'button';
                    if (state.checkWrong.has(value)) b.classList.add('wrong');
                    b.disabled = state.cooling;
                    b.addEventListener('click', () => pickCheck(s, check, value));
                    checkGrid.append(b);
                });
                centerEl.append(checkGrid);
            }
        }

        if (state.hint && !state.answered) centerEl.append(el('div', 'hint', '💡 ' + state.hint + (state.cooling ? ' ⏳ Take a moment to read this…' : '')));
        if (state.answered && !state.rescuedNow) {
            centerEl.append(el('div', 'banner', '✅ Shield frequency locked! Click the D20 dice icon on the left to roll for the rescue!'));
        }
        if (state.rescuedNow) {
            const c = CREATURES[s.creature];
            const banner = el('div', 'banner', `🎉 ${c.name} rescued!`);
            centerEl.append(banner);
            const next = el('button', 'btn primary', s.next === 'victory' ? 'Finish the Mission ▶' : 'Continue ▶');
            next.type = 'button';
            next.style.marginTop = '0.6em';
            next.addEventListener('click', () => goTo(s.next));
            centerEl.append(next);
        }
    }

    // After a wrong answer, buttons pause briefly so the hint gets read before the next try.
    function coolDown() {
        const token = ++state.coolToken;
        state.cooling = true;
        setTimeout(() => {
            if (state.coolToken === token) {
                state.cooling = false;
                render();
            }
        }, 3000);
    }

    function pickSymbol(s, op) {
        const pr = state.problem;
        if (op === pr.answer) {
            state.symbolDone = true;
            state.hint = '';
        } else {
            // A wrong symbol swaps in a fresh problem, so the answer cannot be found by elimination.
            state.problem = makeProblem(s, pr.value);
            state.wrong.clear();
            state.hint = `${pr.tip} A new problem is ready, so read it again!`;
            coolDown();
        }
        render();
    }

    function pickCheck(s, check, value) {
        const pr = state.problem;
        if (value === check.answer) {
            pr.step += 1;
            state.checkWrong.clear();
            state.hint = '';
            if (pr.step >= pr.checks.length) state.answered = true;
        } else {
            state.checkWrong.add(value);
            state.hint = `Re-check Sanctuary ${check.who} step by step. ${pr.tip}`;
            coolDown();
        }
        render();
    }

    function renderSplit(s) {
        centerEl.append(el('h2', '', '🔀 Choose Your Own Path'));
        const intro = 'The trail splits into two dangerous regions! Click a path card below or a glowing node on the constellation map.';
        centerEl.append(el('p', '', intro));
        const cards = el('div', 'path-cards');
        [
            { key: 's3', label: 'Path A: Crystal Caverns', desc: 'Rescue the Crystal-Spiked Pangolizard', target: '10+' },
            { key: 's4', label: 'Path B: Frozen Tundra', desc: 'Rescue the Nebula Frost-Wolf', target: '12+' }
        ].forEach(p => {
            const card = el('div', 'path-card');
            card.append(el('h3', '', p.label), el('p', '', p.desc), el('span', 'target-chip', `D20 target: ${p.target}`));
            const r = el('div', 'row');
            const go = el('button', 'btn primary', 'Choose this path');
            go.type = 'button';
            go.addEventListener('click', () => choosePath(p.key));
            r.append(go);
            card.append(r);
            cards.append(card);
        });
        centerEl.append(cards);
    }

    function choosePath(key) {
        state.path = key;
        goTo(key);
    }

    function renderVictory(s) {
        centerEl.append(el('h2', '', '🏆 Mission Complete: Planet 4 Saved!'));
        const msg = 'Mission Complete: Planet 4 Saved! ' + state.rescued.map(k => CREATURES[k].name).join(', ') + ' are safe. Show your completed paper Adventure Log to your teacher.';
        centerEl.append(el('p', '', s.story));
        const list = el('ul', 'tracker');
        state.rescued.forEach(k => {
            const li = el('li', 'saved');
            li.append(el('span', 'em', CREATURES[k].icon), document.createTextNode(CREATURES[k].name));
            list.append(li);
        });
        centerEl.append(list);
        centerEl.append(el('div', 'banner', '📖 Show your completed paper Adventure Log to your teacher!'));
    }

    function renderQuest() {
        const q = SIDE_QUESTS[state.questIndex];
        centerEl.append(el('h2', '', '🔦 Scouting Side-Quest'));
        const intro = 'The creature slipped into the shadows! Solve this quick Scouting Side-Quest to track it down and complete the rescue:';
        centerEl.append(el('p', '', intro));
        centerEl.append(el('p', 'problem', q.prompt));
        const grid = el('div', q.symbols ? 'choices compare' : 'choices');
        q.choices.forEach((c, i) => {
            const b = el('button', 'choice', q.symbols ? c.text : `${'ABCD'[i]}) ${c.text}`);
            b.type = 'button';
            if (state.wrong.has(i)) b.classList.add('wrong');
            b.addEventListener('click', () => {
                if (c.correct) {
                    state.quest = null;
                    state.questIndex = (state.questIndex + 1) % SIDE_QUESTS.length;
                    state.hint = '';
                    state.wrong.clear();
                    completeRescue();
                } else {
                    state.wrong.add(i);
                    state.hint = q.hint;
                    render();
                }
            });
            grid.append(b);
        });
        centerEl.append(grid);
        if (state.hint) centerEl.append(el('div', 'hint', '💡 ' + state.hint));
    }

    function renderSide(s) {
        sideEl.replaceChildren();
        const quest = state.quest;
        const title = quest ? 'Scouting Side-Quest' : (s.type === 'intro' ? 'Rescue Briefing' : s.title);
        const story = quest ? 'You rolled below the target, so the creature is hiding. Solve the quest in the center panel to find it!' :
            (s.type === 'intro' ? "A cosmic storm scattered Planet 4's wildlife. Rescue every endangered creature to save the planet!" : storyFor(s));
        sideEl.append(el('h3', '', title), el('p', '', story));
        const target = rescueTarget();
        if (target) sideEl.append(el('div', 'target-chip', `🎲 Roll ${target} or higher`));
        sideEl.append(el('h3', '', 'Rescued Creatures'));
        const list = el('ul', 'tracker');
        Object.entries(CREATURES).forEach(([k, c]) => {
            const li = el('li', state.rescued.includes(k) ? 'saved' : '');
            li.append(el('span', 'em', c.icon), document.createTextNode(c.name));
            li.title = state.rescued.includes(k) ? 'Rescued' : 'Not rescued yet';
            list.append(li);
        });
        sideEl.append(list);
    }

    function renderMap(s) {
        mapEl.replaceChildren();
        const visited = visitedNodes();
        NODES.forEach((n, i) => {
            const b = el('button', 'node');
            b.type = 'button';
            b.style.left = (n.x / 20) + '%';
            b.style.top = (n.y / 11.16) + '%';
            b.title = NODE_NAMES[i];
            b.setAttribute('aria-label', NODE_NAMES[i]);
            const isChoice = s.type === 'split' && (i === 3 || i === 4);
            if (isChoice) {
                b.classList.add('choice-node');
                b.addEventListener('click', () => choosePath(i === 3 ? 's3' : 's4'));
            } else {
                b.tabIndex = -1;
                if (visited.has(i) && i !== s.node) b.classList.add('done');
                if (i === s.node || (s.type === 'victory' && i === 6)) b.classList.add('current');
                if ((i === 3 || i === 4) && state.path && !visited.has(i)) b.classList.add('skipped');
            }
            mapEl.append(b);
        });
    }

    function visitedNodes() {
        const set = new Set();
        const order = ['s1', 's2', 'split', 's3', 's4', 's5', 's6'];
        const idx = { s1: 0, s2: 1, split: 2, s3: 3, s4: 4, s5: 5, s6: 6 };
        const cur = state.stage === 'victory' ? 's6' : state.stage;
        const curIdx = order.indexOf(cur);
        order.forEach(k => {
            if (curIdx >= 0 && order.indexOf(k) < curIdx) {
                if ((k === 's3' || k === 's4') && state.path !== k) return;
                set.add(idx[k]);
            }
        });
        if (state.stage === 'victory') set.add(6);
        return set;
    }

    /* ---------- Flow ---------- */
    function goTo(id) {
        state.stage = id;
        if (id === 'victory' && window.reportBossCompletion) window.reportBossCompletion('galactic-animal-rescue');
        if (id === 'victory' && window.submitLeaderboardScore) window.submitLeaderboardScore(1, 'galactic-animal-rescue');
        state.answered = false;
        state.problem = null;
        state.symbolDone = false;
        state.checkWrong.clear();
        state.cooling = false;
        state.coolToken += 1;
        state.rescuedNow = false;
        state.quest = null;
        state.hint = '';
        state.wrong.clear();
        render();
    }

    function completeRescue() {
        const s = currentStage();
        if (!state.rescued.includes(s.creature)) state.rescued.push(s.creature);
        state.rescuedNow = true;
        render();
    }

    /* ---------- D20 ---------- */
    const dieEl = document.getElementById('d20-die');
    const faceEl = document.getElementById('d20-face');
    const resultEl = document.getElementById('d20-result');
    const targetEl = document.getElementById('d20-target');
    const manualEl = document.getElementById('d20-manual');

    function openD20() {
        const s = currentStage();
        const t = rescueTarget();
        targetEl.textContent = t ? `Target: roll ${t} or higher to rescue the ${CREATURES[s.creature].name}.` : 'Roll anytime. Rescue rolls count once you lock in a shield frequency.';
        resultEl.replaceChildren();
        faceEl.textContent = '?';
        overlay.hidden = false;
        document.getElementById('d20-roll').focus();
    }

    function closeD20() { overlay.hidden = true; }

    function showRoll(n) {
        const s = currentStage();
        const t = rescueTarget();
        faceEl.textContent = String(n);
        resultEl.replaceChildren();
        if (!t) {
            resultEl.append(el('span', 'badge win', `🎲 ${n}`), el('p', '', 'Nice roll! There is nothing to rescue on this screen yet.'));
            return;
        }
        if (!state.answered) {
            resultEl.append(el('span', 'badge miss', `🎲 ${n}`), el('p', '', 'Lock in the shield frequency first by choosing the correct answer. Then roll again!'));
            return;
        }
        if (state.rescuedNow) {
            resultEl.append(el('span', 'badge win', `🎲 ${n}`), el('p', '', 'This creature is already rescued. Continue to the next stage!'));
            return;
        }
        if (n >= t) {
            resultEl.append(el('span', 'badge win', `🎲 ${n} · Target cleared!`), el('p', '', `${CREATURES[s.creature].name} rescued!`));
            const ok = el('button', 'btn primary', 'Continue');
            ok.type = 'button';
            ok.addEventListener('click', () => { closeD20(); completeRescue(); });
            resultEl.append(ok);
        } else {
            resultEl.append(el('span', 'badge miss', `🎲 ${n} · Below ${t}`), el('p', '', 'The creature slipped into the shadows! Time for a Scouting Side-Quest.'));
            const go = el('button', 'btn primary', 'Start Side-Quest');
            go.type = 'button';
            go.addEventListener('click', () => {
                closeD20();
                state.quest = true;
                state.hint = '';
                state.wrong.clear();
                render();
            });
            resultEl.append(go);
        }
    }

    document.getElementById('d20-roll').addEventListener('click', () => {
        dieEl.classList.remove('rolling');
        void dieEl.offsetWidth;
        dieEl.classList.add('rolling');
        const n = 1 + Math.floor(Math.random() * 20);
        let ticks = 0;
        const timer = setInterval(() => {
            faceEl.textContent = String(1 + Math.floor(Math.random() * 20));
            if (++ticks >= 8) { clearInterval(timer); showRoll(n); }
        }, 100);
        resultEl.replaceChildren();
    });
    document.getElementById('d20-use').addEventListener('click', () => {
        const n = parseInt(manualEl.value, 10);
        if (!(n >= 1 && n <= 20)) {
            resultEl.replaceChildren(el('p', '', 'Please enter a whole number from 1 to 20.'));
            return;
        }
        showRoll(n);
    });
    d20Btn.addEventListener('click', openD20);
    document.getElementById('d20-close').addEventListener('click', closeD20);
    overlay.addEventListener('click', e => { if (e.target === overlay) closeD20(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeD20(); });

    render();
})();
