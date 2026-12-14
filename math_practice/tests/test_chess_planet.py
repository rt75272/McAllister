import json

import pytest

import app as chess_app


class ChessDatabase:
    def __init__(self):
        self.games = {}

    def cursor(self):
        return ChessCursor(self.games)

    def commit(self):
        pass

    def close(self):
        pass


class ChessCursor:
    def __init__(self, games):
        self.games = games
        self.result = None

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def execute(self, query, params=None):
        query = ' '.join(query.split())
        if query.startswith('INSERT INTO chess_games'):
            game_id, white = params
            self.games[game_id] = [white, None, []]
        elif query.startswith('SELECT white_player'):
            game = self.games.get(params[0])
            self.result = (game[0], game[1], list(game[2])) if game else None
        elif query.startswith('UPDATE chess_games SET black_player'):
            black, game_id = params
            self.games[game_id][1] = black
        elif query.startswith('UPDATE chess_games SET moves'):
            moves, game_id = params
            self.games[game_id][2] = json.loads(moves)

    def fetchone(self):
        return self.result


@pytest.fixture
def players(monkeypatch):
    database = ChessDatabase()
    monkeypatch.setattr(chess_app, 'get_db_connection', lambda: database)
    clients = [chess_app.app.test_client() for _ in range(3)]
    for client in clients:
        client.get('/chess-planet')
    return clients


def post(client, path, **data):
    with client.session_transaction() as state:
        token = state['csrf_token']
    return client.post(path, data={'csrf_token': token, **data})


def test_chess_planet_shows_strengths_and_piece_instructions(players):
    page = players[0].get('/chess-planet').get_data(as_text=True)
    for level in ('easy', 'medium', 'hard'):
        assert f'data-difficulty="{level}"' in page
    assert '<h2>How to play chess</h2>' in page
    for piece in ('Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'):
        assert f'<strong>{piece}:</strong>' in page
    for rule in ('en passant', 'castle', 'Checkmate', 'Stalemate'):
        assert rule in page


def test_live_game_seats_turns_and_legal_moves(players):
    white, black, stranger = players
    created = post(white, '/api/chess/games').get_json()
    path = '/api/chess/games/' + created['id']
    assert created['color'] == 'w' and not created['joined']
    assert post(white, path, action='move', move='e2e4').status_code == 409
    assert stranger.get(path).status_code == 403
    assert post(black, path, action='join').get_json()['color'] == 'b'
    assert post(stranger, path, action='join').status_code == 409
    assert post(black, path, action='move', move='e7e5').status_code == 409
    assert post(white, path, action='move', move='e2e5').status_code == 400
    assert post(white, path, action='move', move='e2e4').get_json()['moves'] == ['e2e4']
    assert post(white, path, action='move', move='d2d4').status_code == 409
    assert post(black, path, action='move', move='e7e5').get_json()['moves'] == ['e2e4', 'e7e5']
    assert white.get(path).get_json()['moves'] == ['e2e4', 'e7e5']
    assert post(black, path, action='join').get_json()['color'] == 'b'


def test_live_game_rejects_bad_requests_and_moves_after_mate(players):
    white, black, _ = players
    assert white.post('/api/chess/games').status_code == 400
    path = '/api/chess/games/' + post(white, '/api/chess/games').get_json()['id']
    assert post(black, path, action='join').status_code == 200
    for client, move in ((white, 'f2f3'), (black, 'e7e5'), (white, 'g2g4'), (black, 'd8h4')):
        assert post(client, path, action='move', move=move).status_code == 200
    assert post(white, path, action='move', move='e2e4').status_code == 409
    assert white.get('/api/chess/games/not-a-game').status_code == 404


def test_live_game_requires_promotion_choice(players):
    white, black, _ = players
    path = '/api/chess/games/' + post(white, '/api/chess/games').get_json()['id']
    post(black, path, action='join')
    for client, move in (
        (white, 'a2a4'), (black, 'h7h5'), (white, 'a4a5'), (black, 'h5h4'),
        (white, 'a5a6'), (black, 'h4h3'), (white, 'a6b7'), (black, 'h3g2'),
    ):
        assert post(client, path, action='move', move=move).status_code == 200
    assert post(white, path, action='move', move='b7a8').status_code == 400
    assert post(white, path, action='move', move='b7a8n').get_json()['moves'][-1] == 'b7a8n'


def test_live_game_reports_database_unavailable(monkeypatch):
    def unavailable():
        raise RuntimeError('No database')

    monkeypatch.setattr(chess_app, 'get_db_connection', unavailable)
    client = chess_app.app.test_client()
    client.get('/chess-planet')
    response = post(client, '/api/chess/games')
    assert response.status_code == 503
    assert response.get_json()['error'] == 'Live chess is temporarily unavailable.'
