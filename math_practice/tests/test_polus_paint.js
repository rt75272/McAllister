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
