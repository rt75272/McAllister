const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('semester planets stay on the correct side of the belt and keep their destinations', () => {
    const template = fs.readFileSync(path.join(__dirname, '../templates/quest_map.html'), 'utf8');
    const start = template.indexOf('const allPlanetsData = [');
    const end = template.indexOf('const spaceJunkData = [', start);
    assert.ok(start >= 0 && end > start);
    const script = template.slice(start, end)
        .replace("{{ url_for('semester_one_planet_six') }}", '/semester-1/planet-6');
    const planets = vm.runInNewContext(`${script}\nallPlanetsData`);
    const byId = (id) => planets.find((planet) => planet.id === id);
    const newPlanet = byId(26);

    assert.equal(newPlanet.specialRoute, '/semester-1/planet-6');
    assert.match(newPlanet.unitLabel, /Semester 1 - Planet 6: Unit 6/);
    assert.ok(byId(5).radius + byId(5).size < newPlanet.radius - 1.21);
    assert.ok(newPlanet.radius + 1.21 < 28 - 0.8 - 0.24 * 1.55);
    for (let id = 6; id <= 10; id++) {
        const planet = byId(id);
        assert.equal(planet.unitLabel, `Semester 2 - Planet ${id - 5}: Unit ${id - 5}`);
        assert.equal(planet.specialRoute, undefined);
        assert.ok(planet.radius - planet.size > 28 + 0.8 + 0.24 * 1.55);
    }
    assert.equal(byId(23).specialRoute, '/planet-polus');
    assert.equal(byId(23).radius, 202);
});
