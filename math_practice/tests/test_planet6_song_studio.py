from unittest.mock import patch

import app as app_module


class SongDatabase:
    def __init__(self):
        self.inserted = None

    def cursor(self):
        return SongCursor(self)

    def commit(self):
        pass

    def close(self):
        pass


class SongCursor:
    def __init__(self, database):
        self.database = database
        self.rows = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def execute(self, query, params=None):
        normalized_query = ' '.join(query.split())
        if normalized_query.startswith('INSERT INTO planet6_song_submissions'):
            self.database.inserted = params
            self.rows = [(41,)]
        elif normalized_query.startswith('SELECT id, student_name'):
            self.rows = []
        else:
            raise AssertionError(f'Unexpected query: {normalized_query}')

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def fetchall(self):
        return self.rows


def signed_in_client(account_id):
    client = app_module.app.test_client()
    with client.session_transaction() as state:
        state['account_id'] = account_id
        state['csrf_token'] = 'test-token'
    return client


def valid_submission():
    return {
        'csrf_token': 'test-token',
        'student_name': 'Alex M.',
        'topic_key': 'equations',
        'song_title': 'Balance Both Sides',
        'lyrics': '\n'.join(f'Math lyric line number {line}.' for line in range(1, 9)),
        'rules_pledged': 'true',
        'originality_checked': 'true',
        'telemetry': '{"typedPct": 100, "pastedPct": 0, "largePastes": 0, "startersUsed": 0, "activeSeconds": 60}',
    }


def test_song_submission_requires_account_pledges_and_valid_8_to_10_lines():
    client = signed_in_client(11)
    database = SongDatabase()
    with patch.object(app_module, 'ensure_account_tables'), \
            patch.object(app_module, 'get_db_connection', return_value=database):
        data = valid_submission()
        data['rules_pledged'] = 'false'
        assert client.post('/api/planet6-song-submissions', data=data).status_code == 400
        data = valid_submission()
        data['lyrics'] = 'Only one line.'
        assert client.post('/api/planet6-song-submissions', data=data).status_code == 400
        data = valid_submission()
        response = client.post('/api/planet6-song-submissions', data=data)

    assert response.status_code == 201
    assert response.json == {'ok': True, 'id': 41}
    assert database.inserted[0] == 11
    assert database.inserted[1:5] == ('Alex M.', None, 'equations', 'Balance Both Sides')


def test_teacher_sandbox_requires_teacher_account_pin_and_active_unlock(monkeypatch):
    monkeypatch.setenv('TEACHER_ACCOUNT_ID', '12')
    monkeypatch.setenv('PLANET6_TEACHER_SANDBOX_PIN', '482619')
    teacher = signed_in_client(12)
    student = signed_in_client(13)
    database = SongDatabase()

    with patch.object(app_module, 'ensure_account_tables'), \
            patch.object(app_module, 'get_db_connection', return_value=database):
        assert student.post('/api/planet6-song-sandbox/unlock', data={
            'csrf_token': 'test-token', 'pin': '482619'
        }).status_code == 403
        assert teacher.get('/api/planet6-song-sandbox/submissions').status_code == 403
        wrong_pin = teacher.post('/api/planet6-song-sandbox/unlock', data={
            'csrf_token': 'test-token', 'pin': '000000'
        })
        assert wrong_pin.status_code == 401
        assert teacher.post('/api/planet6-song-sandbox/unlock', data={
            'csrf_token': 'test-token', 'pin': '482619'
        }).status_code == 200
        assert teacher.get('/api/planet6-song-sandbox/submissions').json == {'submissions': []}
