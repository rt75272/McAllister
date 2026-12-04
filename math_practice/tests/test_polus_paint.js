const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../templates/planet-polus-studio.html'), 'utf8');

test('paint bucket fills an enclosed area without changing the outline', () => {
    const start = source.indexOf('function hexToRgb(');
    const end = source.indexOf('function getPointerPos(', start);
    assert.ok(start >= 0 && end > start);
    const width = 5, height = 5;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const border = x === 1 || x === 3 || y === 1 || y === 3;
            data.set(border ? [30, 41, 59, 255] : [255, 255, 255, 255], (y * width + x) * 4);
        }
    }
    const context = {
        canvas: { width, height },
        ctx: {
            getImageData: () => ({ data }),
            putImageData() {}
        }
    };
    vm.runInNewContext(`${source.slice(start, end)}\nfloodFillAt(2, 2, '#ef4444');`, context);
    assert.deepEqual([...data.slice(48, 52)], [239, 68, 68, 255]);
    assert.deepEqual([...data.slice(44, 48)], [30, 41, 59, 255]);
    assert.deepEqual([...data.slice(0, 4)], [255, 255, 255, 255]);
});

test('failed roster writes report an error instead of succeeding', () => {
    const start = source.indexOf('function saveSectionRoster(');
    const end = source.indexOf('function getPickedIds(', start);
    assert.ok(start >= 0 && end > start);
    const messages = [];
    const context = {
        STORAGE_KEY_PREFIX: 'test_',
        localStorage: { setItem() { throw new Error('Storage full'); } },
        console: { error() {} },
        showToast: (message) => messages.push(message)
    };
    const result = vm.runInNewContext(`${source.slice(start, end)}\nsaveSectionRoster('Section 1', []);`, context);
    assert.equal(result, false);
    assert.match(messages[0], /Could not save/);
});

test('customized explorer handoff loads into the paint canvas and is consumed', () => {
    const start = source.indexOf('function loadCharacterImport()');
    const end = source.indexOf('// MS PAINT TOOLS:', start);
    assert.ok(start >= 0 && end > start);

    const handoffKey = 'planetPolusPaintCharacterV1';
    const storage = new Map([[handoffKey, JSON.stringify({
        version: 1,
        avatar: 'data:image/png;base64,cG5n',
        name: 'Alex M.',
        section: 'Section 2'
    })]]);
    const elements = {
        'student-section': { value: 'Section 1' },
        'student-name': { value: '' }
    };
    const importedCharacters = [];

    const context = {
        CHARACTER_IMPORT_KEY: handoffKey,
        namePattern: /^(\p{L}+(?:['’-]\p{L}+)*)\s+(\p{L})\.?$/u,
        localStorage: {
            getItem: key => storage.get(key) ?? null,
            removeItem: key => storage.delete(key)
        },
        document: { getElementById: id => elements[id] },
        drawCharacterOnCanvas: (...args) => importedCharacters.push(args),
        showToast() {},
        console: { error() {} }
    };

    vm.runInNewContext(`${source.slice(start, end)}\nloadCharacterImport();`, context);

    assert.equal(storage.has(handoffKey), false);
    assert.deepEqual(importedCharacters[0], ['data:image/png;base64,cG5n', 'Alex M.', 'Section 2']);
    assert.equal(importedCharacters.length, 1);
});

test('saved Planet Polus characters can be selected and painted in the studio', () => {
    const start = source.indexOf('function loadSavedPolusCharacter()');
    const end = source.indexOf('function paintStudioCustomizer(', start);
    assert.ok(start >= 0 && end > start);

    const character = {
        id: 'crew-1',
        name: 'Sam R.',
        section: 'Section 3',
        color: 'Blue',
        hat: 'none',
        passes: 0
    };
    const loadedCharacters = [];
    const drawnImages = [];
    const context = {
        document: {
            getElementById: id => id === 'customizer-character-select' ? { value: character.id } : null
        },
        readCustomizerCharacters: () => [character],
        setStudioCustomizerValues: person => loadedCharacters.push(person),
        createStudioCustomizerImageUrl: person => {
            assert.equal(person.id, character.id);
            return 'blob:saved-character';
        },
        drawCharacterOnCanvas: (...args) => drawnImages.push(args),
        selectedCustomizerCharacterId: null,
        showToast() {}
    };

    vm.runInNewContext(`${source.slice(start, end)}\nloadSavedPolusCharacter();`, context);

    assert.equal(context.selectedCustomizerCharacterId, character.id);
    assert.equal(loadedCharacters[0], character);
    assert.deepEqual(drawnImages[0], ['blob:saved-character', character.name, character.section, true]);
    assert.equal(drawnImages.length, 1);
});
