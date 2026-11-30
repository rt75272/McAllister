const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const vm = require('node:vm');
const express = require('../quest_logs_backend/node_modules/express');

async function startBackend() {
    let app;
    const calls = [];
    let queryResult = { rows: [] };
    let queryError = null;
    class Pool {
        async query(...args) {
            calls.push(args);
            if (queryError) throw queryError;
            return queryResult;
        }
    }
    function expressWithoutListener() {
        app = express();
        app.listen = () => {};
        return app;
    }
    expressWithoutListener.json = express.json;
    const script = fs.readFileSync(path.join(__dirname, '../quest_logs_backend/server.js'), 'utf8');
    vm.runInNewContext(script, {
        require(name) {
            if (name === 'express') return expressWithoutListener;
            if (name === 'pg') return { Pool };
            if (name === 'dotenv') return { config() {} };
            throw new Error(`Unexpected dependency: ${name}`);
        },
        process: { env: {} },
        console: { log() {}, error() {} },
    });

    const server = http.createServer(app);
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    const base = `http://127.0.0.1:${server.address().port}`;
    return {
        calls,
        setResult(result) { queryResult = result; queryError = null; },
        setError(error) { queryError = error; },
        request(url, options) { return fetch(base + url, options); },
        close() { return new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); },
    };
}

const validLog = {
    student_id: 17,
    operation: ' Addition ',
    problem_asked: ' 2 + 3 ',
    student_answer: ' 5 ',
    is_correct: true,
    time_to_solve_seconds: 4.5,
};

function post(backend, data) {
    return backend.request('/api/logs/quest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
}

test('quest log API validates, normalizes, and inserts an attempt', async (t) => {
    const backend = await startBackend();
    t.after(() => backend.close());
    backend.setResult({ rows: [{ log_id: 5, student_id: 17, operation: 'addition', is_correct: true, time_to_solve_seconds: 4.5 }] });

    const response = await post(backend, validLog);
    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.log.operation, 'addition');
    assert.match(backend.calls[0][0], /INSERT INTO quest_logs/);
    assert.deepEqual(Array.from(backend.calls[0][1]), [17, 'addition', '2 + 3', '5', true, 4.5]);

    for (const changes of [
        { student_id: 0 }, { operation: 'unknown' }, { problem_asked: ' ' },
        { student_answer: '' }, { is_correct: 'true' }, { time_to_solve_seconds: -1 },
    ]) {
        const invalid = await post(backend, { ...validLog, ...changes });
        assert.equal(invalid.status, 400, JSON.stringify(changes));
        assert.ok((await invalid.json()).error);
    }
    assert.equal(backend.calls.length, 1, 'invalid attempts must not reach the database');
});

test('health and database errors return explicit API responses', async (t) => {
    const backend = await startBackend();
    t.after(() => backend.close());
    let response = await backend.request('/health');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true, db: 'connected' });

    backend.setError(Object.assign(new Error('missing student'), { code: '23503' }));
    response = await post(backend, validLog);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, 'student_id does not exist.');

    backend.setError(new Error('database offline'));
    response = await post(backend, validLog);
    assert.equal(response.status, 500);
    assert.equal((await response.json()).error, 'Internal server error.');
    response = await backend.request('/health');
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { ok: false, db: 'disconnected' });
});
