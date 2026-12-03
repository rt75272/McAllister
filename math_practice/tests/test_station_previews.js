const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

class Element {
    constructor() {
        this.children = [];
        this.listeners = {};
        this.attributes = {};
        this.style = {};
        this.hidden = false;
        this.textContent = '';
    }
    append(...children) { this.children.push(...children); }
    appendChild(child) { this.append(child); }
    replaceChildren(...children) { this.children = children; }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener(name, callback) { this.listeners[name] = callback; }
    dispatch(name, event = {}) { this.listeners[name]?.(event); }
    getBoundingClientRect() { return { left: 10, top: 20, bottom: 60, width: 40, height: 40 }; }
    matches() { return false; }
}

test('station previews support hover, focus, Escape and accessible descriptions', () => {
    const body = new Element();
    const document = new Element();
    document.body = body;
    document.createElement = () => new Element();
    document.createTextNode = (text) => ({ textContent: text });
    const window = new Element();
    window.innerWidth = 375;
    window.innerHeight = 812;
    const source = fs.readFileSync(path.join(__dirname, '../static/js/station_previews.js'), 'utf8');
    vm.runInNewContext(source, { document, window, clearTimeout, setTimeout });

    const trigger = new Element();
    const hoverTarget = new Element();
    window.StationPreviews.attach(trigger, hoverTarget, 'Station 1: Rock Lab', 'Explore rock formation.');
    const preview = body.children[0];
    assert.equal(preview.hidden, true);
    assert.equal(trigger.attributes['aria-label'], 'Station 1: Rock Lab');
    assert.equal(trigger.attributes['aria-describedby'], trigger.children[0].id);
    assert.equal(trigger.children[0].textContent, 'Explore rock formation.');

    hoverTarget.dispatch('mouseenter');
    assert.equal(preview.hidden, false);
    assert.equal(preview.children[0].textContent, 'Station 1: Rock Lab');
    assert.equal(preview.children[1].textContent, 'Explore rock formation.');
    document.dispatch('keydown', { key: 'Escape' });
    assert.equal(preview.hidden, true);
    trigger.dispatch('focus');
    assert.equal(preview.hidden, false);
    trigger.dispatch('click');
    assert.equal(preview.hidden, true);

    const list = new Element();
    window.StationPreviews.renderList(list, [{ title: 'Station 1: Rock Lab', description: 'Explore rock formation.' }]);
    assert.equal(list.children.length, 1);
    assert.equal(list.children[0].children[0].textContent, 'Station 1: Rock Lab: ');
    assert.equal(list.children[0].children[1].textContent, 'Explore rock formation.');
});
