import json

import pytest

import app as fleet_app


class FleetDatabase:
    def __init__(self):
        self.rooms = {}

    def cursor(self):
        return FleetCursor(self.rooms)

    def commit(self):
        pass

    def close(self):
        pass


class FleetCursor:
    def __init__(self, rooms):
        self.rooms = rooms
        self.result = None

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def execute(self, query, params=None):
        query = ' '.join(query.split())
        if query.startswith('INSERT INTO star_fleet_rooms'):
            room_id, host_id, state = params
            self.rooms[room_id] = (host_id, json.loads(state))
        elif query.startswith('SELECT host_id, state'):
            room = self.rooms.get(params[0])
            self.result = (room[0], json.loads(json.dumps(room[1]))) if room else None
        elif query.startswith('UPDATE star_fleet_rooms'):
            state, room_id = params
            self.rooms[room_id] = (self.rooms[room_id][0], json.loads(state))

    def fetchone(self):
        return self.result


def post(client, path, **data):
    with client.session_transaction() as state:
        token = state['csrf_token']
    return client.post(path, data={'csrf_token': token, **data})


@pytest.fixture
def classroom(monkeypatch):
    database = FleetDatabase()
    monkeypatch.setattr(fleet_app, 'get_db_connection', lambda: database)
    host, a1, a2, b, outsider = [fleet_app.app.test_client() for _ in range(5)]
    host.get('/star-fleet-battleship.html')
    room_id = post(host, '/api/star-fleet/rooms').get_json()['id']
    for student in (a1, a2, b, outsider):
        student.get('/star-fleet-join/' + room_id)
    return database, '/api/star-fleet/rooms/' + room_id, host, a1, a2, b, outsider


def board():
    return {
        'turn': 'Team 1 fires',
        'feedback': 'Incorrect answer for Team 1. The correct answer is x = 2.',
        'teams': {
            'A': {'name': 'Blue', 'country': 'Canada', 'shots': [''] * 49, 'ships': ['SECRET']},
            'B': {'name': 'Red', 'country': 'Japan', 'shots': ['hit'] + [''] * 48},
        },
        'secret_fleet': 'SECRET',
    }


def question(team='A', question_id='one'):
    return {'id': question_id, 'team': team, 'text': 'x + 2 = 4', 'choices': ['1', '2', '3', '4']}


def sync(host, path, question_value, board_value=None):
    return post(host, path, action='sync', state=json.dumps({'question': question_value, 'board': board_value}))


def test_team_votes_are_private_unique_and_reset(classroom):
    database, path, host, a1, a2, b, outsider = classroom
    assert outsider.get(path).status_code == 403
    for player, team in ((a1, 'A'), (a2, 'A'), (b, 'B')):
        assert post(player, path, action='join', team=team).get_json()['team'] == team
    assert post(a1, path, action='join', team='B').status_code == 409
    assert post(a1, path, action='sync', state='{}').status_code == 403
    assert sync(host, path, question(), board()).status_code == 200
    other_team = b.get(path).get_json()
    assert other_team['question'] is None
    assert other_team['active_team'] == 'A'
    state = a1.get(path).get_json()
    assert state['question'] == question()
    assert 'SECRET' not in json.dumps(state)
    assert 'SECRET' not in json.dumps(next(iter(database.rooms.values()))[1]['board'])
    assert state['board']['teams']['B']['shots'][0] == 'hit'
    assert state['board']['feedback'] == 'Incorrect answer for Team 1. The correct answer is x = 2.'
    assert b.get(path).get_json()['board']['feedback'] == state['board']['feedback']
    assert post(b, path, action='vote', question_id='one', choice='2').status_code == 403
    assert post(a1, path, action='vote', question_id='wrong', choice='2').status_code == 409
    assert post(a1, path, action='vote', question_id='one', choice='5').status_code == 400
    assert post(a1, path, action='vote', question_id='one', choice='1').status_code == 200
    assert post(a1, path, action='vote', question_id='one', choice='2').get_json()['vote'] == '2'
    assert post(a2, path, action='vote', question_id='one', choice='1').status_code == 200
    assert host.get(path).get_json()['counts'] == {'1': 1, '2': 1, '3': 0, '4': 0}
    assert sync(host, path, question(), board()).get_json()['counts']['2'] == 1
    changed = question()
    changed['text'] = 'different'
    assert sync(host, path, changed, board()).status_code == 409
    assert sync(host, path, None, board()).status_code == 200
    closed = a1.get(path).get_json()
    assert closed['question'] is None and closed['active_team'] is None
    assert post(a1, path, action='vote', question_id='one', choice='1').status_code == 409
    assert sync(host, path, question('B', 'two'), board()).get_json()['counts']['1'] == 0
    assert a1.get(path).get_json()['active_team'] == 'B'
    assert a1.get(path).get_json()['question'] is None
    assert b.get(path).get_json()['question']['id'] == 'two'


def test_team_labels_and_older_board_updates(classroom):
    _, path, host, a1, _, _, _ = classroom
    game = host.get('/star-fleet-battleship.html').get_data(as_text=True)
    student = a1.get('/star-fleet-join/' + path.rsplit('/', 1)[-1]).get_data(as_text=True)
    for page in (game, student):
        assert 'Team 1' in page and 'Team 2' in page
        assert 'Team A' not in page and 'Team B' not in page
    assert post(a1, path, action='join', team='A').status_code == 200
    old_board = board()
    del old_board['feedback']
    assert sync(host, path, None, old_board).status_code == 200
    assert a1.get(path).get_json()['board']['feedback'] == ''


def test_invalid_room_inputs_and_unavailable_database(classroom, monkeypatch):
    _, path, host, a1, _, _, _ = classroom
    assert host.post(path).status_code == 400
    assert host.get('/api/star-fleet/rooms/bad').status_code == 404
    assert post(a1, path, action='join', team='C').status_code == 400
    assert post(host, path, action='sync', state='[]').status_code == 400
    bad_question = question()
    bad_question['choices'] = ['2'] * 4
    assert sync(host, path, bad_question, board()).status_code == 400
    bad_board = board()
    bad_board['teams']['A']['shots'] = ['secret'] * 49
    assert sync(host, path, question(), bad_board).status_code == 400
    bad_board = board()
    bad_board['feedback'] = 'x' * 301
    assert sync(host, path, question(), bad_board).status_code == 400

    def unavailable():
        raise RuntimeError('No database')

    monkeypatch.setattr(fleet_app, 'get_db_connection', unavailable)
    assert post(host, '/api/star-fleet/rooms').status_code == 503
    assert host.get(path).get_json()['error'] == 'Live class is temporarily unavailable.'


def test_host_can_preview_student_view_without_losing_host_access(classroom):
    _, path, host, _, _, _, _ = classroom
    student_path = path + '?view=student'
    assert host.get(student_path).status_code == 403
    assert post(host, student_path, action='join', team='A').get_json()['team'] == 'A'
    assert host.get(student_path).get_json()['team'] == 'A'
    assert 'teams' in host.get(path).get_json()


def test_class_capacity_does_not_block_existing_players(classroom):
    database, path, _, a1, a2, _, _ = classroom
    assert post(a1, path, action='join', team='A').status_code == 200
    state = next(iter(database.rooms.values()))[1]
    state['participants'].update({f'other-{i}': 'B' for i in range(99)})
    assert post(a2, path, action='join', team='B').status_code == 409
    assert post(a1, path, action='join', team='A').status_code == 200
