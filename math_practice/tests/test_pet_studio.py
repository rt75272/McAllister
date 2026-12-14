import json
from unittest.mock import patch

import app as app_module


class StudioDatabase:
    def __init__(self):
        self.profiles = {}
        self.inventory = {}

    def cursor(self):
        return StudioCursor(self)

    def commit(self):
        pass

    def close(self):
        pass


class StudioCursor:
    def __init__(self, database):
        self.database = database
        self.rows = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def execute(self, query, params):
        query = ' '.join(query.split())
        if query.startswith('SELECT item_key FROM account_character_inventory'):
            self.rows = [(item,) for item in self.database.inventory.get(params[0], set())]
        elif query.startswith('INSERT INTO account_pet_studio'):
            self.database.profiles[params[0]] = json.loads(params[1])
        elif query.startswith('SELECT appearance FROM account_pet_studio'):
            profile = self.database.profiles.get(params[0])
            self.rows = [(profile,)] if profile else []
        elif query.startswith('SELECT appearance, account_id ='):
            self.rows = [
                (profile, account_id == params[0])
                for account_id, profile in sorted(self.database.profiles.items())
                if profile['section'] == params[1]
            ]
        else:
            raise AssertionError(f'Unexpected query: {query}')

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def fetchall(self):
        return self.rows


def appearance(section='Section 1'):
    return {
        'species': 'cat', 'color': '#abcdef', 'eyeStyle': 'button',
        'noseStyle': 'triangle', 'mouthStyle': 'smile', 'section': section,
        'morph': dict.fromkeys(app_module.PET_STUDIO_MORPHS, 1),
        'gear': dict.fromkeys(app_module.PET_STUDIO_GEAR),
    }


def signed_in_client(account_id):
    client = app_module.app.test_client()
    with client.session_transaction() as state:
        state['account_id'] = account_id
        state['account_name'] = 'Test Learner'
        state['csrf_token'] = 'test-token'
    return client


def test_studio_profiles_are_account_backed_anonymous_and_validate_ownership():
    database = StudioDatabase()
    first = signed_in_client(1)
    second = signed_in_client(2)
    with patch.object(app_module, 'ensure_account_tables'), \
            patch.object(app_module, 'get_db_connection', return_value=database):
        data = appearance()
        data['gear']['hat'] = 'rookie-cap'
        data['meadowGrid'] = {'2_3': {'type': 'tree', 'rotY': 1.5707963267948966}}
        payload = {'csrf_token': 'test-token', 'appearance': json.dumps(data)}
        assert first.post('/api/pet-studio/profile', data=payload).status_code == 403
        database.inventory[1] = {'rookie-cap'}
        assert first.post('/api/pet-studio/profile', data=payload).status_code == 200
        assert first.get('/api/pet-studio/profile').json['appearance'] == data
        assert second.get('/api/pet-studio/profile').json['appearance'] is None
        assert second.post('/api/pet-studio/profile', data={
            'csrf_token': 'test-token', 'appearance': json.dumps(appearance('Section 2')),
        }).status_code == 200
        meadow = second.get('/api/pet-studio/meadow?section=Section+1').json['pets']
        assert meadow == [{'appearance': data, 'mine': False}]
        assert second.get('/api/pet-studio/meadow?section=other').status_code == 400
        data['morph']['headScale'] = 999
        assert first.post('/api/pet-studio/profile', data={
            'csrf_token': 'test-token', 'appearance': json.dumps(data),
        }).status_code == 400
        assert first.post('/api/pet-studio/profile', data={
            'csrf_token': 'wrong', 'appearance': json.dumps(appearance()),
        }).status_code == 400
        assert first.get('/api/pet-studio/profile').json['appearance']['morph']['headScale'] == 1
        malformed_grid = appearance()
        malformed_grid['meadowGrid'] = {'8_0': {'type': 'bed', 'rotY': 0}}
        assert first.post('/api/pet-studio/profile', data={
            'csrf_token': 'test-token', 'appearance': json.dumps(malformed_grid),
        }).status_code == 400
        malformed_grid['meadowGrid'] = {'0_0': {'type': 'unknown', 'rotY': 0}}
        assert first.post('/api/pet-studio/profile', data={
            'csrf_token': 'test-token', 'appearance': json.dumps(malformed_grid),
        }).status_code == 400
        malformed = appearance()
        malformed['gear']['hat'] = ['rookie-cap']
        assert first.post('/api/pet-studio/profile', data={
            'csrf_token': 'test-token', 'appearance': json.dumps(malformed),
        }).status_code == 400


def test_studio_api_requires_login():
    client = app_module.app.test_client()
    assert client.get('/api/pet-studio/profile').status_code == 302
    assert client.get('/api/pet-studio/meadow?section=Section+1').status_code == 302


def test_new_companion_gear_requires_ownership_and_round_trips():
    database = StudioDatabase()
    client = signed_in_client(1)
    data = appearance()
    data['gear'].update({
        'hat': 'pet-wizard-hat', 'eyes': 'pet-rainbow-visor',
        'body': 'pet-astronaut-pack', 'mutation': 'pet-aurora-coat',
    })
    payload = {'csrf_token': 'test-token', 'appearance': json.dumps(data)}
    with patch.object(app_module, 'ensure_account_tables'), \
            patch.object(app_module, 'get_db_connection', return_value=database):
        assert client.post('/api/pet-studio/profile', data=payload).status_code == 403
        database.inventory[1] = set(data['gear'].values())
        assert client.post('/api/pet-studio/profile', data=payload).status_code == 200
        assert client.get('/api/pet-studio/profile').json['appearance'] == data


class MathDatabase:
    def __init__(self):
        self.challenges = {}
        self.balances = {1: 10, 2: 10}

    def cursor(self):
        return MathCursor(self)

    def commit(self):
        pass

    def close(self):
        pass


class MathCursor:
    def __init__(self, database):
        self.database = database
        self.row = None

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def execute(self, query, params):
        query = ' '.join(query.split())
        self.row = None
        if query.startswith('INSERT INTO account_pet_math_challenges'):
            self.database.challenges[params[0]] = (params[1], params[2], True)
        elif query.startswith('DELETE FROM account_pet_math_challenges'):
            challenge = self.database.challenges.get(params[0])
            if challenge and challenge == (params[1], params[2], True):
                del self.database.challenges[params[0]]
                self.row = (params[0],)
        elif query.startswith('SELECT 1 FROM account_pet_math_challenges'):
            challenge = self.database.challenges.get(params[0])
            if challenge and challenge[0] == params[1] and challenge[2]:
                self.row = (1,)
        elif query.startswith('UPDATE learning_accounts SET coin_balance'):
            self.database.balances[params[1]] += params[0]
            self.row = (self.database.balances[params[1]],)
        else:
            raise AssertionError(f'Unexpected query: {query}')

    def fetchone(self):
        return self.row


def test_math_reward_is_account_bound_one_use_and_expires():
    database = MathDatabase()
    first = signed_in_client(1)
    second = signed_in_client(2)
    with patch.object(app_module, 'ensure_account_tables'), \
            patch.object(app_module, 'get_db_connection', return_value=database):
        new = first.post('/api/pet-studio/math', data={'csrf_token': 'test-token', 'action': 'new'})
        assert new.status_code == 200
        token = new.json['token']
        correct = database.challenges[1][1]
        payload = {'csrf_token': 'test-token', 'action': 'answer', 'token': token, 'answer': str(correct)}
        assert second.post('/api/pet-studio/math', data=payload).status_code == 409
        assert first.post('/api/pet-studio/math', data={**payload, 'answer': str(correct + 1)}).status_code == 400
        assert database.balances[1] == 10
        reward = first.post('/api/pet-studio/math', data=payload)
        assert reward.json == {'coin_balance': 15, 'coins_awarded': 5}
        assert first.post('/api/pet-studio/math', data=payload).status_code == 409
        assert database.balances[1] == 15
        first.post('/api/pet-studio/math', data={'csrf_token': 'test-token', 'action': 'new'})
        expired_token, answer, _ = database.challenges[1]
        database.challenges[1] = (expired_token, answer, False)
        assert first.post('/api/pet-studio/math', data={**payload, 'token': expired_token, 'answer': str(answer)}).status_code == 409
        assert first.post('/api/pet-studio/math', data={**payload, 'csrf_token': 'wrong'}).status_code == 400
        assert first.post('/api/pet-studio/math', data={**payload, 'answer': '999999999999999999999'}).status_code == 400


class GemDatabase:
    def __init__(self):
        self.day = 1
        self.gems = {}
        self.balances = {1: 10, 2: 10}

    def cursor(self):
        return GemCursor(self)

    def commit(self):
        pass

    def close(self):
        pass


class GemCursor:
    def __init__(self, database):
        self.database = database
        self.rows = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def execute(self, query, params):
        query = ' '.join(query.split())
        self.rows = []
        if query.startswith('SELECT gem_key FROM account_pet_meadow_gems'):
            self.rows = [(gem,) for (account, gem), day in self.database.gems.items()
                         if account == params[0] and day == self.database.day]
        elif query.startswith('INSERT INTO account_pet_meadow_gems'):
            key = tuple(params)
            if self.database.gems.get(key, 0) < self.database.day:
                self.database.gems[key] = self.database.day
                self.rows = [(params[1],)]
        elif query.startswith('UPDATE learning_accounts SET coin_balance'):
            self.database.balances[params[1]] += params[0]
            self.rows = [(self.database.balances[params[1]],)]
        else:
            raise AssertionError(f'Unexpected query: {query}')

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def fetchall(self):
        return self.rows


def test_meadow_gems_credit_wallet_once_per_account_per_day():
    database = GemDatabase()
    first, second = signed_in_client(1), signed_in_client(2)
    payload = {'csrf_token': 'test-token', 'gem': 'sunrise'}
    with patch.object(app_module, 'ensure_account_tables'), \
            patch.object(app_module, 'get_db_connection', return_value=database):
        assert first.get('/api/pet-studio/gems').json == {'collected': []}
        assert first.post('/api/pet-studio/gems', data=payload).json == {'coins_awarded': 1, 'coin_balance': 11}
        assert first.post('/api/pet-studio/gems', data=payload).json == {'coins_awarded': 0, 'coin_balance': 11}
        assert second.post('/api/pet-studio/gems', data=payload).json == {'coins_awarded': 1, 'coin_balance': 11}
        assert first.get('/api/pet-studio/gems').json == {'collected': ['sunrise']}
        assert first.post('/api/pet-studio/gems', data={**payload, 'gem': 'invalid'}).status_code == 400
        assert first.post('/api/pet-studio/gems', data={**payload, 'csrf_token': 'wrong'}).status_code == 400
        for gem in app_module.PET_MEADOW_GEMS - {'sunrise'}:
            assert first.post('/api/pet-studio/gems', data={**payload, 'gem': gem}).json['coins_awarded'] == 1
        assert database.balances[1] == 16
        database.day += 1
        assert first.get('/api/pet-studio/gems').json == {'collected': []}
        assert first.post('/api/pet-studio/gems', data=payload).json == {'coins_awarded': 1, 'coin_balance': 17}
    assert app_module.app.test_client().post('/api/pet-studio/gems', data=payload).status_code == 302


class PresenceDatabase:
    def __init__(self):
        self.players = {}
        self.now = 0

    def cursor(self):
        return PresenceCursor(self)

    def commit(self):
        pass

    def close(self):
        pass


class PresenceCursor:
    def __init__(self, database):
        self.database = database
        self.rows = []

    def __enter__(self):
        return self

    def __exit__(self, *args):
        pass

    def execute(self, query, params=None):
        query = ' '.join(query.split())
        self.rows = []
        if query.startswith('DELETE FROM account_pet_meadow_presence WHERE last_seen'):
            self.database.players = {
                key: value for key, value in self.database.players.items()
                if self.database.now - value['time'] <= 45
            }
        elif query.startswith('INSERT INTO account_pet_meadow_presence'):
            account, presence_id, name, section, x, z, heading, color = params
            self.database.players[account] = {
                'id': presence_id, 'name': name, 'section': section,
                'x': x, 'z': z, 'heading': heading, 'color': color, 'time': self.database.now,
            }
        elif query.startswith('UPDATE account_pet_meadow_presence'):
            section, x, z, heading, color, action, account, presence_id = params
            player = self.database.players.get(account)
            if player and player['id'] == presence_id:
                player.update(section=section, x=x, z=z, heading=heading, color=color, time=self.database.now)
                if action == 'wave':
                    player['wave_until'] = self.database.now + 5
                self.rows = [(presence_id,)]
        elif query.startswith('DELETE FROM account_pet_meadow_presence WHERE account_id'):
            account, presence_id = params
            if account in self.database.players and self.database.players[account]['id'] == presence_id:
                del self.database.players[account]
        elif query.startswith('SELECT presence_id, first_name'):
            section, account = params
            self.rows = [
                (player['id'], player['name'], player['x'], player['z'], player['heading'], player['color'],
                 player.get('wave_until', 0) > self.database.now)
                for key, player in self.database.players.items()
                if key != account and player['section'] == section
            ]
        else:
            raise AssertionError(f'Unexpected query: {query}')

    def fetchone(self):
        return self.rows[0] if self.rows else None

    def fetchall(self):
        return self.rows


def test_live_meadow_is_opt_in_first_name_only_section_scoped_and_expires():
    database = PresenceDatabase()
    first, second = signed_in_client(1), signed_in_client(2)
    with first.session_transaction() as state:
        state['account_name'] = 'Alex Smith'
    with second.session_transaction() as state:
        state['account_name'] = 'Sam Jones'
    payload = {
        'csrf_token': 'test-token', 'action': 'join', 'section': 'Section 1',
        'x': '0', 'z': '10', 'heading': '0', 'color': '#277c97',
    }
    with patch.object(app_module, 'ensure_account_tables'), \
            patch.object(app_module, 'get_db_connection', return_value=database):
        assert first.post('/api/pet-studio/presence', data={**payload, 'csrf_token': 'wrong'}).status_code == 400
        assert first.post('/api/pet-studio/presence', data={**payload, 'x': 'NaN'}).status_code == 400
        assert first.post('/api/pet-studio/presence', data={**payload, 'section': 'other'}).status_code == 400
        a = first.post('/api/pet-studio/presence', data=payload).json
        assert a['players'] == []
        b = second.post('/api/pet-studio/presence', data=payload).json
        assert len(b['players']) == 1
        assert b['players'][0]['name'] == 'Alex'
        assert set(b['players'][0]) == {'id', 'name', 'x', 'z', 'heading', 'color', 'waving'}
        update = {**payload, 'action': 'update', 'presence_id': a['presence_id']}
        assert first.post('/api/pet-studio/presence', data=update).json['players'][0]['name'] == 'Sam'
        assert first.post('/api/pet-studio/presence', data={**update, 'action': 'wave'}).status_code == 200
        update_b = {**payload, 'action': 'update', 'presence_id': b['presence_id']}
        assert second.post('/api/pet-studio/presence', data=update_b).json['players'][0]['waving'] is True
        assert first.post('/api/pet-studio/presence', data={**update, 'section': 'Section 2'}).json['players'] == []
        assert first.post('/api/pet-studio/presence', data={**payload, 'action': 'leave', 'presence_id': a['presence_id']}).json == {'ok': True}
        assert first.post('/api/pet-studio/presence', data=update).status_code == 409
        database.now += 46
        assert second.post('/api/pet-studio/presence', data=update_b).status_code == 409
    assert app_module.app.test_client().post('/api/pet-studio/presence', data=payload).status_code == 302
