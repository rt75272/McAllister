from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

from flask import template_rendered

import app as app_module


class FakeDatabase:
    def __init__(self):
        self.accounts = {}
        self.attempts = []
        self.scores = []
        self.game_coin_rewards = set()
        self.boss_completions = set()
        self.legacy_boss_completions = set()
        self.quest_coin_rewards = set()
        self.unit_unlocks = set()
        self.character_inventory = []
        self.planet_pets = []
        self.next_account_id = 1


class FakeCursor:
    def __init__(self, database):
        self.database = database
        self.result = None
        self.rowcount = -1

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def execute(self, query, params=None):
        normalized = ' '.join(query.split()).upper()
        self.result = None
        self.rowcount = -1
        if normalized.startswith(('CREATE TABLE', 'CREATE INDEX', 'CREATE UNIQUE INDEX', 'ALTER TABLE')):
            return
        if normalized.startswith('INSERT INTO LEARNING_ACCOUNTS'):
            login_name, display_name, password_hash, coin_balance = params
            normalized_name = login_name.casefold()
            if normalized_name not in self.database.accounts:
                account_id = self.database.next_account_id
                self.database.next_account_id += 1
                now = datetime.now(timezone.utc)
                self.database.accounts[normalized_name] = {
                    'id': account_id,
                    'login_name': login_name,
                    'display_name': display_name,
                    'password_hash': password_hash,
                    'bio': '',
                    'favorite_subject': 'not_set',
                    'learning_goal': 'general',
                    'profile_color': 'sage',
                    'profile_public': False,
                    'favorite_planet': 'not_set',
                    'favorite_pet': 'not_set',
                    'coin_balance': coin_balance,
                    'prize_tickets': 0,
                    'last_daily_bonus_date': now.date(),
                    'created_at': now,
                    'last_login_at': now,
                }
                self.result = (account_id, display_name)
        elif normalized.startswith(
            "SELECT LAST_DAILY_BONUS_DATE = (NOW() AT TIME ZONE 'UTC')::DATE"
        ):
            account = next(
                (item for item in self.database.accounts.values() if item['id'] == params[0]),
                None,
            )
            if account:
                self.result = (
                    account['last_daily_bonus_date'] == datetime.now(timezone.utc).date(),
                )
        elif normalized.startswith('UPDATE LEARNING_ACCOUNTS SET COIN_BALANCE = COIN_BALANCE + CASE'):
            bonus, account_id = params
            for account in self.database.accounts.values():
                if account['id'] == account_id:
                    today = datetime.now(timezone.utc).date()
                    if account['last_daily_bonus_date'] != today:
                        account['coin_balance'] += bonus
                    account['last_daily_bonus_date'] = today
                    account['last_login_at'] = datetime.now(timezone.utc)
        elif normalized.startswith('SELECT COIN_BALANCE, PRIZE_TICKETS FROM LEARNING_ACCOUNTS'):
            account = next(
                (item for item in self.database.accounts.values() if item['id'] == params[0]),
                None,
            )
            if account:
                self.result = (account['coin_balance'], account['prize_tickets'])
        elif normalized.startswith('SELECT PRIZE_TICKETS FROM LEARNING_ACCOUNTS'):
            account = next(
                (item for item in self.database.accounts.values() if item['id'] == params[0]),
                None,
            )
            if account:
                self.result = (account['prize_tickets'],)
        elif normalized.startswith('SELECT COIN_BALANCE FROM LEARNING_ACCOUNTS'):
            account = next(
                (item for item in self.database.accounts.values() if item['id'] == params[0]),
                None,
            )
            if account:
                self.result = (account['coin_balance'],)
        elif normalized.startswith('UPDATE LEARNING_ACCOUNTS SET COIN_BALANCE = COIN_BALANCE -') and 'RETURNING COIN_BALANCE' in normalized:
            amount, account_id, minimum = params
            account = next((item for item in self.database.accounts.values() if item['id'] == account_id), None)
            if account and account['coin_balance'] >= minimum:
                account['coin_balance'] -= amount
                self.result = (account['coin_balance'],)
        elif normalized.startswith('UPDATE LEARNING_ACCOUNTS SET COIN_BALANCE = COIN_BALANCE -'):
            amount, account_id = params
            for account in self.database.accounts.values():
                if account['id'] == account_id:
                    account['coin_balance'] -= amount
        elif normalized.startswith('UPDATE LEARNING_ACCOUNTS SET COIN_BALANCE = COIN_BALANCE +'):
            amount, account_id = params
            for account in self.database.accounts.values():
                if account['id'] == account_id:
                    account['coin_balance'] += amount
                    if 'PRIZE_TICKETS = PRIZE_TICKETS + 1' in normalized:
                        account['prize_tickets'] += 1
        elif normalized.startswith('UPDATE LEARNING_ACCOUNTS SET PRIZE_TICKETS = PRIZE_TICKETS -'):
            amount, account_id = params
            for account in self.database.accounts.values():
                if account['id'] == account_id:
                    account['prize_tickets'] -= amount
        elif normalized.startswith('INSERT INTO ACCOUNT_CHARACTER_INVENTORY'):
            if len(params) == 3:
                account_id, item_key, is_equipped = params
                item_type, slot = 'character', 'character'
            else:
                account_id, item_type, item_key, slot = params
                is_equipped = False
            if not any(
                row['account_id'] == account_id
                and row['item_type'] == item_type
                and row['item_key'] == item_key
                for row in self.database.character_inventory
            ):
                self.database.character_inventory.append({
                    'account_id': account_id,
                    'item_type': item_type,
                    'item_key': item_key,
                    'slot': slot,
                    'is_equipped': is_equipped,
                })
        elif normalized.startswith('SELECT ITEM_TYPE, ITEM_KEY, SLOT, IS_EQUIPPED'):
            account_id = params[0]
            self.result = [
                (row['item_type'], row['item_key'], row['slot'], row['is_equipped'])
                for row in self.database.character_inventory
                if row['account_id'] == account_id
            ]
        elif normalized.startswith('SELECT 1 FROM ACCOUNT_CHARACTER_INVENTORY'):
            account_id, item_type, item_key = params
            if any(
                row['account_id'] == account_id
                and row['item_type'] == item_type
                and row['item_key'] == item_key
                for row in self.database.character_inventory
            ):
                self.result = (1,)
        elif normalized.startswith('UPDATE ACCOUNT_CHARACTER_INVENTORY SET IS_EQUIPPED = FALSE'):
            account_id, slot = params
            for row in self.database.character_inventory:
                if row['account_id'] == account_id and row['slot'] == slot:
                    row['is_equipped'] = False
        elif normalized.startswith('UPDATE ACCOUNT_CHARACTER_INVENTORY SET IS_EQUIPPED ='):
            is_equipped, account_id, item_type, item_key = params
            for row in self.database.character_inventory:
                if (
                    row['account_id'] == account_id
                    and row['item_type'] == item_type
                    and row['item_key'] == item_key
                ):
                    row['is_equipped'] = is_equipped
        elif normalized.startswith('INSERT INTO PET_PLANET_PETS'):
            for item in self.database.character_inventory:
                if item['item_type'] == 'pet' and not any(
                    pet['account_id'] == item['account_id'] and pet['kind'] == item['item_key']
                    for pet in self.database.planet_pets
                ):
                    self.database.planet_pets.append({
                        'id': len(self.database.planet_pets) + 1,
                        'account_id': item['account_id'], 'kind': item['item_key'],
                        'color': 'mint', 'pats': 0, 'plays': 0, 'treats': 0, 'toys': 0,
                    })
        elif normalized.startswith('SELECT P.ID, P.ITEM_KEY, P.COLOR'):
            self.result = [
                (pet['id'], pet['kind'], pet['color'], pet['pats'], pet['plays'],
                 pet['treats'], pet['toys'], pet['account_id'] == params[0])
                for pet in self.database.planet_pets
            ]
        elif normalized.startswith('SELECT P.ACCOUNT_ID FROM PET_PLANET_PETS'):
            pet = next((pet for pet in self.database.planet_pets if pet['id'] == params[0]), None)
            if pet:
                self.result = (pet['account_id'],)
        elif normalized.startswith('UPDATE PET_PLANET_PETS SET COLOR'):
            color, pet_id = params
            next(pet for pet in self.database.planet_pets if pet['id'] == pet_id)['color'] = color
        elif normalized.startswith('UPDATE PET_PLANET_PETS SET'):
            column = normalized.split()[3].lower()
            pet = next(pet for pet in self.database.planet_pets if pet['id'] == params[0])
            pet[column] += 1
        elif normalized.startswith('INSERT INTO ACCOUNT_GAME_COIN_REWARDS'):
            account_id, game_key, coins_awarded = params
            reward_key = (account_id, game_key, datetime.now(timezone.utc).date())
            if reward_key not in self.database.game_coin_rewards:
                self.database.game_coin_rewards.add(reward_key)
                self.result = (account_id,)
        elif normalized.startswith('INSERT INTO ACCOUNT_QUEST_COIN_REWARDS'):
            account_id, topic_id, coins_awarded = params
            reward_key = (account_id, topic_id)
            if reward_key not in self.database.quest_coin_rewards:
                self.database.quest_coin_rewards.add(reward_key)
                self.result = (account_id,)
        elif normalized.startswith('SELECT 1 FROM ACCOUNT_MAP_UNIT_UNLOCKS'):
            account_id, unit_id = params
            if (account_id, unit_id) in self.database.unit_unlocks:
                self.result = (1,)
        elif normalized.startswith('INSERT INTO ACCOUNT_MAP_UNIT_UNLOCKS'):
            account_id, unit_id, coins_spent = params
            self.database.unit_unlocks.add((account_id, unit_id))
        elif normalized.startswith('SELECT ID, DISPLAY_NAME, PASSWORD_HASH'):
            account = next(
                (
                    item for item in self.database.accounts.values()
                    if item['login_name'].casefold() == params[0].casefold()
                ),
                None,
            )
            if account:
                self.result = (
                    account['id'],
                    account['display_name'],
                    account['password_hash'],
                )
        elif normalized.startswith('SELECT 1 FROM LEARNING_ACCOUNTS WHERE ID'):
            if any(account['id'] == params[0] for account in self.database.accounts.values()):
                self.result = (1,)
        elif normalized.startswith('SELECT A.ID, A.DISPLAY_NAME, A.LAST_LOGIN_AT'):
            self.result = []
            for account in sorted(self.database.accounts.values(), key=lambda item: (item['display_name'].lower(), item['id'])):
                if account['id'] == params[0]:
                    continue
                attempts = [item for item in self.database.attempts if item['account_id'] == account['id']]
                scores = [item for item in self.database.scores if item['account_id'] == account['id']]
                self.result.append((
                    account['id'], account['display_name'], account['last_login_at'],
                    len(attempts), sum(item['was_correct'] for item in attempts),
                    max((item['created_at'] for item in attempts), default=None), len(scores),
                ))
        elif normalized.startswith('SELECT ACCOUNT_ID, GAME_KEY, SCORE, CREATED_AT FROM ACCOUNT_GAME_SCORES'):
            self.result = [
                (item['account_id'], item['game_key'], item['score'], item['created_at'])
                for item in self.database.scores if item['account_id'] != params[0]
            ]
        elif normalized.startswith('UPDATE LEARNING_ACCOUNTS SET FAVORITE_SUBJECT'):
            favorite_subject, learning_goal, profile_color, profile_public, favorite_planet, favorite_pet, account_id = params
            account = next(
                (item for item in self.database.accounts.values() if item['id'] == account_id),
                None,
            )
            self.rowcount = 1 if account else 0
            if account:
                account.update(
                    favorite_subject=favorite_subject,
                    learning_goal=learning_goal,
                    profile_color=profile_color,
                    profile_public=profile_public,
                )
                if favorite_planet is not None:
                    account['favorite_planet'] = favorite_planet
                if favorite_pet is not None:
                    account['favorite_pet'] = favorite_pet
        elif normalized.startswith('UPDATE LEARNING_ACCOUNTS'):
            account_id = params[0]
            for account in self.database.accounts.values():
                if account['id'] == account_id:
                    account['last_login_at'] = datetime.now(timezone.utc)
        elif normalized.startswith('SELECT ID, DISPLAY_NAME, CREATED_AT'):
            account_id = params[0]
            account = next(
                (item for item in self.database.accounts.values() if item['id'] == account_id),
                None,
            )
            if account:
                self.result = (
                    account['id'],
                    account['display_name'],
                    account['created_at'],
                    account['last_login_at'],
                    account['favorite_subject'],
                    account['learning_goal'],
                    account['profile_color'],
                    account['profile_public'],
                    account['coin_balance'],
                    account['last_daily_bonus_date'],
                    account['favorite_planet'],
                    account['favorite_pet'],
                )
        elif normalized.startswith('SELECT GAME_KEY FROM ACCOUNT_BOSS_AUTOMATIC_COMPLETIONS'):
            self.result = [(key,) for account_id, key in self.database.boss_completions if account_id == params[0]]
        elif normalized.startswith('INSERT INTO ACCOUNT_BOSS_AUTOMATIC_COMPLETIONS'):
            self.database.boss_completions.add((params[0], params[1]))
        elif normalized.startswith('SELECT GAME_KEY FROM ACCOUNT_BOSS_COMPLETIONS'):
            self.result = [(key,) for account_id, key in self.database.legacy_boss_completions if account_id == params[0]]
        elif normalized.startswith('INSERT INTO ACCOUNT_BOSS_COMPLETIONS'):
            self.database.legacy_boss_completions.add((params[0], params[1]))
        elif normalized.startswith('DELETE FROM ACCOUNT_BOSS_COMPLETIONS'):
            self.database.legacy_boss_completions.discard((params[0], params[1]))
        elif normalized.startswith('INSERT INTO ACCOUNT_GAME_SCORES'):
            account_id, game_key, score = params
            existing = next(
                (row for row in self.database.scores
                 if row['account_id'] == account_id and row['game_key'] == game_key),
                None,
            )
            if existing:
                existing['score'] = max(existing['score'], score)
                existing['created_at'] = datetime.now(timezone.utc)
            else:
                self.database.scores.append(
                    {'account_id': account_id, 'game_key': game_key, 'score': score,
                     'created_at': datetime.now(timezone.utc)}
                )
        elif normalized.startswith('SELECT S.ACCOUNT_ID, A.DISPLAY_NAME, A.PROFILE_PUBLIC'):
            game_key = params[0]
            matching_accounts = {
                account['id']: account
                for account in self.database.accounts.values()
            }
            grouped_scores = {}
            for score_row in self.database.scores:
                if score_row['game_key'] == game_key:
                    account = matching_accounts[score_row['account_id']]
                    grouped_scores[score_row['account_id']] = max(
                        grouped_scores.get(score_row['account_id'], 0),
                        score_row['score'],
                    )
            self.result = [
                (account_id, matching_accounts[account_id]['display_name'],
                 matching_accounts[account_id]['profile_public'], score)
                for account_id, score in sorted(
                    grouped_scores.items(), key=lambda item: -item[1]
                )
            ][:50]
        elif normalized.startswith('SELECT A.ID, A.DISPLAY_NAME, A.PROFILE_PUBLIC'):
            grouped_scores = {}
            for attempt in self.database.attempts:
                if attempt['was_correct']:
                    grouped_scores[attempt['account_id']] = grouped_scores.get(attempt['account_id'], 0) + 1
            matching_accounts = {
                account['id']: account
                for account in self.database.accounts.values()
            }
            self.result = [
                (account_id, matching_accounts[account_id]['display_name'],
                 matching_accounts[account_id]['profile_public'], score)
                for account_id, score in sorted(
                    grouped_scores.items(), key=lambda item: -item[1]
                )
            ][:50]
        elif normalized.startswith('SELECT ID, DISPLAY_NAME, FAVORITE_SUBJECT'):
            if 'WHERE ID = %S AND PROFILE_PUBLIC = TRUE' in normalized:
                account = next(
                    (item for item in self.database.accounts.values()
                     if item['id'] == params[0] and item['profile_public']),
                    None,
                )
                if account:
                    self.result = (
                        account['id'], account['display_name'],
                        account['favorite_subject'], account['learning_goal'],
                        account['profile_color'], account['favorite_planet'], account['favorite_pet'],
                    )
            else:
                self.result = [
                    (
                        account['id'], account['display_name'],
                        account['favorite_subject'], account['learning_goal'],
                        account['profile_color'], account['favorite_planet'], account['favorite_pet'],
                    )
                    for account in self.database.accounts.values()
                    if account['profile_public']
                ]
        elif normalized.startswith('INSERT INTO ACCOUNT_MATH_ATTEMPTS'):
            account_id, difficulty, was_correct, ability_after, ability_peak = params
            self.database.attempts.append(
                {
                    'account_id': account_id,
                    'difficulty': difficulty,
                    'was_correct': was_correct,
                    'ability_after': ability_after,
                    'ability_peak': ability_peak,
                    'created_at': datetime.now(timezone.utc),
                }
            )
        elif normalized.startswith('SELECT ABILITY_AFTER'):
            matches = [
                attempt for attempt in self.database.attempts
                if attempt['account_id'] == params[0]
            ]
            if matches:
                self.result = (matches[-1]['ability_after'],)
        elif normalized.startswith('SELECT COUNT(*)'):
            account_id = params[1]
            matches = [
                attempt for attempt in self.database.attempts
                if attempt['account_id'] == account_id
            ]
            self.result = (
                len(matches),
                sum(attempt['was_correct'] for attempt in matches),
                max(
                    (attempt['ability_peak'] for attempt in matches),
                    default=params[0],
                ),
                matches[-1]['ability_after'] if matches else None,
                matches[-1]['created_at'] if matches else None,
            )
        elif normalized.startswith('SELECT DIFFICULTY, WAS_CORRECT, CREATED_AT'):
            account_id = params[0]
            matches = [
                attempt for attempt in reversed(self.database.attempts)
                if attempt['account_id'] == account_id
            ][:10]
            self.result = [
                (attempt['difficulty'], attempt['was_correct'], attempt['created_at'])
                for attempt in matches
            ]
        else:
            raise AssertionError(f'Unexpected database query: {normalized}')

    def fetchone(self):
        return self.result

    def fetchall(self):
        return self.result


class FakeConnection:
    def __init__(self, database):
        self.database = database

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def cursor(self):
        return FakeCursor(self.database)

    def commit(self):
        pass

    def close(self):
        pass


def csrf_token(client):
    with client.session_transaction() as session:
        return session['csrf_token']


def test_password_hashing_uses_unique_salts_and_verifies_password():
    first_hash = app_module.hash_account_password('a-long-example-password')
    second_hash = app_module.hash_account_password('a-long-example-password')

    assert first_hash != second_hash
    assert app_module.verify_account_password('a-long-example-password', first_hash)
    assert not app_module.verify_account_password('wrong-password', first_hash)
    assert not app_module.verify_account_password('a-long-example-password', 'invalid')


def test_quest_map_boss_meter_handles_guest_progress_unlock_and_database_failure():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        assert b'Sign in to track progress' in client.get('/quest-map').data
        with client.session_transaction() as state:
            state['account_id'] = 1
            state['account_name'] = 'Boss Learner'
        keys = list(app_module.BOSS_GAMES)
        required = (len(keys) * app_module.BOSS_UNLOCK_PERCENT + 99) // 100
        for key in ('math-blast', 'math-race'):
            response = client.post('/api/final-boss/completion', data={
                'csrf_token': csrf_token(client), 'game_key': key, 'action': 'complete',
            })
            assert response.status_code == 200
        page = client.get('/quest-map').get_data(as_text=True)
        assert f'2 / {required} goals' in page
        assert f'value="2" max="{required}"' in page
        database.boss_completions.update((1, key) for key in keys[:required + 1])
        page = client.get('/quest-map').get_data(as_text=True)
        assert 'Unlocked!' in page
        assert f'value="{required}" max="{required}"' in page
    with patch.object(app_module, 'get_db_connection', side_effect=RuntimeError('database unavailable')):
        page = client.get('/quest-map')
        assert page.status_code == 200
        assert b'Progress unavailable' in page.data


def test_final_boss_gate_ignores_old_reports_and_disallows_manual_checkoffs():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        assert client.get('/final-boss-arena').status_code == 302
        assert b'not independently verified' in client.get('/final-boss-planet').data
        with client.session_transaction() as state:
            state['account_id'] = 1
            state['account_name'] = 'Boss Learner'
        page = client.get('/final-boss-planet')
        assert page.status_code == 200
        assert b'I completed this goal' not in page.data
        assert b'Pinball Arcade' not in page.data
        token = csrf_token(client)
        assert client.get('/final-boss-arena').location.endswith('/final-boss-planet')
        assert client.post('/api/final-boss/completion', data={
            'csrf_token': token, 'game_key': 'not-a-game', 'action': 'complete',
        }).status_code == 400
        assert client.post('/api/final-boss/completion', data={
            'csrf_token': 'bad', 'game_key': 'math-practice', 'action': 'complete',
        }).status_code == 400
        assert client.post('/api/final-boss/completion', data={
            'csrf_token': token, 'game_key': 'math-practice', 'action': 'complete',
        }).status_code == 400
        assert client.post('/api/final-boss/completion', data={
            'csrf_token': token, 'game_key': 'dino-arcade', 'action': 'complete',
        }).status_code == 400
        keys = list(app_module.BOSS_GAMES)
        required = (len(keys) * app_module.BOSS_UNLOCK_PERCENT + 99) // 100
        database.legacy_boss_completions.update((1, key) for key in keys)
        assert client.get('/final-boss-arena').location.endswith('/final-boss-planet')
        database.boss_completions.update((1, key) for key in keys[:required - 1])
        database.boss_completions.add((1, 'obsolete-game'))
        database.boss_completions.add((2, keys[required]))
        assert client.get('/final-boss-arena').location.endswith('/final-boss-planet')
        payload = {'csrf_token': token, 'game_key': keys[required - 1], 'action': 'complete'}
        result = client.post('/api/final-boss/completion', data=payload)
        assert result.json == {'completed': required, 'required': required, 'unlocked': True}
        assert client.post('/api/final-boss/completion', data=payload).json['completed'] == required
        assert b'The Eclipse Guardian' in client.get('/final-boss-arena').data
        payload['action'] = 'remove'
        assert client.post('/api/final-boss/completion', data=payload).status_code == 400
        assert b'The Eclipse Guardian' in client.get('/final-boss-arena').data


def test_math_practice_boss_goal_counts_correct_answers_without_legacy_session_credit():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        with client.session_transaction() as state:
            state['account_id'] = 1
            state['account_name'] = 'Boss Learner'
            state['boss_math_account'] = 1
            state['boss_math_correct'] = 10
            state['boss_math_reported'] = True
        client.get('/math-practice')

        def answer(correct):
            with client.session_transaction() as state:
                expected = float(state['current_answer'])
            response = client.post('/math-practice', data={
                'csrf_token': csrf_token(client),
                'answer': str(expected if correct else expected + 1),
            })
            assert response.status_code == 200

        for _ in range(9):
            answer(True)
        answer(False)
        assert (1, 'math-practice') not in database.boss_completions
        answer(True)
        assert (1, 'math-practice') in database.boss_completions

        answer(True)
        assert len(database.boss_completions) == 1


def test_final_boss_progress_database_errors_do_not_unlock():
    client = app_module.app.test_client()
    with client.session_transaction() as state:
        state['account_id'] = 1
        state['account_name'] = 'Boss Learner'
    with patch.object(app_module, 'get_db_connection', side_effect=RuntimeError('database unavailable')):
        assert client.get('/final-boss-planet').status_code == 503
        assert client.get('/final-boss-arena').status_code == 503


def test_final_boss_winning_score_has_daily_reward():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        register_test_account(client)
        payload = {'csrf_token': csrf_token(client), 'game_key': 'final-boss', 'score': 1}
        assert client.post('/api/leaderboards/scores', data=payload).status_code == 403
        account_id = database.accounts['wallet learner']['id']
        required = (len(app_module.BOSS_GAMES) * app_module.BOSS_UNLOCK_PERCENT + 99) // 100
        database.boss_completions.update((account_id, key) for key in list(app_module.BOSS_GAMES)[:required])
        assert client.post('/api/leaderboards/scores', data=payload).json['coins_awarded'] == 25
        assert client.post('/api/leaderboards/scores', data=payload).json['coins_awarded'] == 0


def test_student_display_names_abbreviate_every_later_component():
    assert app_module.student_display_name('Alex Morgan') == 'Alex M.'
    assert app_module.student_display_name('Ana María del Mar') == 'Ana M. D. M.'
    assert app_module.student_display_name("Jean-Luc O'Brien") == 'Jean L. O.'
    assert app_module.student_display_name('Sam') == 'Sam'
    assert app_module.student_display_name('student@example.com') == 'Learner'


def test_existing_names_are_shortened_and_legacy_bios_not_displayed():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        register_test_account(client, 'Alex Morgan')
        legacy_bio = 'BIO_PRIVATE_MARKER: Alex Morgan and another person.'
        database.accounts['alex morgan']['bio'] = legacy_bio
        database.accounts['alex morgan']['profile_public'] = True
        account_id = database.accounts['alex morgan']['id']
        with client.session_transaction() as state:
            state['account_name'] = 'Alex Morgan'
        for path in ('/account', '/community', f'/users/{account_id}'):
            response = client.get(path)
            assert response.status_code == 200
            assert b'Alex M.' in response.data
            assert b'Alex Morgan' not in response.data
            assert b'BIO_PRIVATE_MARKER' not in response.data
            assert b'profile-bio' not in response.data
        assert database.accounts['alex morgan']['bio'] == legacy_bio
        with client.session_transaction() as state:
            assert state['account_name'] == 'Alex M.'


def test_star360_names_are_shortened_when_saved_and_read():
    now = datetime.now(timezone.utc)
    connection = MagicMock()
    cursor = connection.cursor.return_value.__enter__.return_value
    cursor.fetchone.return_value = (1, now)
    cursor.fetchall.return_value = [(1, 'Alex Morgan', 'BOY', 'NONE', 'EOY', 10, now)]
    with patch.object(app_module, 'ensure_star360_checkins_table'), \
            patch.object(app_module, 'get_db_connection', return_value=connection), \
            patch.dict(app_module.os.environ, {'TEACHER_DASHBOARD_TOKEN': 'test-token'}):
        client = app_module.app.test_client()
        response = client.post('/api/star360-checkin', json={
            'student_name': 'Alex Morgan', 'boy_status': 'BOY', 'moy_status': 'NONE',
            'eoy_status': 'EOY', 'earned_points': 10,
        })
        assert response.status_code == 200
        assert cursor.execute.call_args.args[1][0] == 'Alex M.'
        response = client.get('/api/teacher/star360-checkins', headers={'X-Teacher-Token': 'test-token'})
        assert response.get_json()['items'][0]['student_name'] == 'Alex M.'


def test_account_lifecycle_and_math_progress_are_private_and_persisted():
    database = FakeDatabase()
    with patch.object(
        app_module,
        'get_db_connection',
        side_effect=lambda: FakeConnection(database),
    ):
        client = app_module.app.test_client()

        assert client.get('/account').status_code == 302
        registration_page = client.get('/account/register')
        assert b'name="email"' not in registration_page.data
        assert b'name="password_confirm"' in registration_page.data
        assert registration_page.status_code == 200
        response = client.post(
            '/account/register',
            data={
                'csrf_token': csrf_token(client),
                'display_name': 'Learner One',
                'password': 'a-long-example-password',
                'password_confirm': 'a-long-example-password',
            },
            follow_redirects=True,
        )
        assert response.status_code == 200
        assert b'Learner O.' in response.data
        assert b'Learner One' not in response.data
        assert b'0%' in response.data
        assert b'id="profile-bio"' not in response.data
        assert b'id="favorite-planet"' in response.data
        assert b'id="favorite-pet"' in response.data
        assert b'id="profile-public"' in response.data
        assert b'appearance:checkbox' in response.data
        assert '🪙 25'.encode() in response.data
        assert database.accounts['learner one']['coin_balance'] == 25
        assert b'name="last_name"' not in response.data
        game_page = client.get('/math-blast')
        assert b'window.learningAccountContext' in game_page.data
        assert b'"gameKey": "math-blast"' in game_page.data
        assert b'leaderboard_tracking.js' in game_page.data
        assert b'"gameKey": "math-adventure"' in client.get('/math_adventure').data
        assert b'"gameKey": "grand-finale"' in client.get('/grand-finale-planet').data

        profile_update = client.post(
            '/account/profile',
            data={
                'csrf_token': csrf_token(client),
                'bio': 'I enjoy puzzles and science.',
                'favorite_subject': 'science',
                'learning_goal': 'science_exploration',
                'profile_color': 'teal',
                'profile_public': 'yes',
                'favorite_planet': 'pet',
                'favorite_pet': 'otter',
            },
            follow_redirects=True,
        )
        assert profile_update.status_code == 200
        assert b'id="profile-public" type="checkbox" name="profile_public" value="yes" checked' in profile_update.data
        assert b'I enjoy puzzles and science.' not in profile_update.data
        assert b'Favorite planet:</strong> Pet Planet' in profile_update.data
        assert b'Favorite pet:</strong> Orbit Otter' in profile_update.data
        assert b'Explore science' in profile_update.data
        saved_profile = database.accounts['learner one']
        assert saved_profile['bio'] == ''
        assert saved_profile['favorite_planet'] == 'pet'
        assert saved_profile['favorite_pet'] == 'otter'
        assert saved_profile['profile_color'] == 'teal'
        assert saved_profile['profile_public'] is True
        client.post('/account/profile', data={
            'csrf_token': csrf_token(client),
            'favorite_subject': 'science',
            'learning_goal': 'science_exploration',
            'profile_color': 'teal',
            'profile_public': 'yes',
        })
        assert saved_profile['favorite_planet'] == 'pet'
        assert saved_profile['favorite_pet'] == 'otter'

        assert client.get('/math-practice').status_code == 200
        with client.session_transaction() as session:
            expected_answer = session['current_answer']
        answer = str(float(expected_answer) + 1)
        response = client.post(
            '/math-practice',
            data={
                'csrf_token': csrf_token(client),
                'answer': answer,
                'correct_answer': answer,
                'current_question': 'forged question',
            },
            headers={'X-Requested-With': 'XMLHttpRequest'},
        )
        assert response.status_code == 200
        assert response.json['previous_question']['was_correct'] is False
        assert response.json['previous_question']['question'] != 'forged question'
        assert len(database.attempts) == 1
        assert database.attempts[0]['was_correct'] is False
        saved_ability = database.attempts[0]['ability_after']

        dashboard = client.get('/account')
        assert dashboard.status_code == 200
        assert b'Questions answered</span><strong>1' in dashboard.data
        assert b'Accuracy</span><strong>0%' in dashboard.data

        logout = client.post(
            '/account/logout',
            data={'csrf_token': csrf_token(client)},
        )
        assert logout.status_code == 302
        assert client.get('/account').status_code == 302
        client.get('/account/login')
        login = client.post(
            '/account/login',
            data={
                'csrf_token': csrf_token(client),
                'login_name': 'learner one',
                'password': 'a-long-example-password',
            },
            follow_redirects=True,
        )
        assert login.status_code == 200
        assert b'Learner O.' in login.data
        score_response = client.post(
            '/api/leaderboards/scores',
            data={
                'csrf_token': csrf_token(client),
                'game_key': 'math-blast',
                'score': '120',
            },
        )
        assert score_response.status_code == 200
        assert score_response.json['coins_awarded'] == app_module.DAILY_GAME_COIN_BONUS
        assert score_response.json['coin_balance'] == 30
        board_response = client.get('/leaderboards?game=math-blast')
        assert board_response.status_code == 200
        assert b'Learner O.' in board_response.data
        assert b'Learner One' not in board_response.data
        assert b'>120</td>' in board_response.data
        public_profile_response = client.get(
            f"/users/{database.accounts['learner one']['id']}"
        )
        assert public_profile_response.status_code == 200
        assert b'I enjoy puzzles and science.' not in public_profile_response.data
        assert b'Favorite pet:</strong> Orbit Otter' in public_profile_response.data
        assert client.get('/math-practice').status_code == 200
        with client.session_transaction() as session:
            assert session['ability'] == saved_ability


def test_account_actions_reject_requests_without_csrf_token():
    client = app_module.app.test_client()

    assert client.post('/account/logout').status_code == 400
    assert client.post('/math-practice').status_code == 400
    assert client.post('/skip').status_code == 400
    assert client.post(
        '/account/register',
        data={
            'display_name': 'Learner',
            'password': 'a-long-example-password',
            'password_confirm': 'a-long-example-password',
        },
    ).status_code == 400
    assert client.post('/account/profile').status_code == 302


def test_profile_updates_reject_invalid_values():
    database = FakeDatabase()
    with patch.object(
        app_module,
        'get_db_connection',
        side_effect=lambda: FakeConnection(database),
    ):
        client = app_module.app.test_client()
        client.get('/account/register')
        client.post(
            '/account/register',
            data={
                'csrf_token': csrf_token(client),
                'display_name': 'Profile Learner',
                'password': 'a-long-example-password',
                'password_confirm': 'a-long-example-password',
            },
        )
        client.get('/account')
        response = client.post(
            '/account/profile',
            data={
                'csrf_token': csrf_token(client),
                'favorite_subject': 'math',
                'learning_goal': 'general',
                'profile_color': 'sage',
                'favorite_planet': 'a private address',
            },
            follow_redirects=True,
        )
        assert response.status_code == 200
        assert b'Choose a valid favorite planet.' in response.data
        assert database.accounts['profile learner']['favorite_planet'] == 'not_set'

        response = client.post(
            '/account/profile',
            data={
                'csrf_token': csrf_token(client),
                'favorite_subject': 'math',
                'learning_goal': 'general',
                'profile_color': 'sage',
                'favorite_pet': 'a private name',
            },
            follow_redirects=True,
        )
        assert b'Choose a valid favorite pet.' in response.data
        assert database.accounts['profile learner']['favorite_pet'] == 'not_set'

        response = client.post(
            '/account/profile',
            data={
                'csrf_token': csrf_token(client),
                'favorite_subject': 'unapproved-value',
                'learning_goal': 'general',
                'profile_color': 'sage',
            },
            follow_redirects=True,
        )
        assert b'Choose a valid favorite subject.' in response.data


def test_leaderboard_score_requires_login_csrf_and_valid_game():
    anonymous = app_module.app.test_client()
    assert anonymous.post(
        '/api/leaderboards/scores',
        data={'game_key': 'math-blast', 'score': 10},
    ).status_code == 302

    database = FakeDatabase()
    with patch.object(
        app_module,
        'get_db_connection',
        side_effect=lambda: FakeConnection(database),
    ):
        client = app_module.app.test_client()
        client.get('/account/register')
        client.post(
            '/account/register',
            data={
                'csrf_token': csrf_token(client),
                'display_name': 'Board Tester',
                'password': 'a-long-example-password',
                'password_confirm': 'a-long-example-password',
            },
        )
        client.get('/account')
        token = csrf_token(client)
        assert client.post(
            '/api/leaderboards/scores',
            data={'game_key': 'not-a-game', 'score': 10, 'csrf_token': token},
        ).status_code == 400
        assert client.post(
            '/api/leaderboards/scores',
            data={'game_key': 'math-blast', 'score': 10, 'csrf_token': 'bad-token'},
        ).status_code == 400
        for score in (10, 8):
            response = client.post(
                '/api/leaderboards/scores',
                data={'game_key': 'math-blast', 'score': score, 'csrf_token': token},
            )
            assert response.status_code == 200
        assert len(database.scores) == 1
        assert database.scores[0]['score'] == 10
        assert database.accounts['board tester']['coin_balance'] == 30


def test_game_rewards_and_prize_redemption_are_account_bound():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        player = app_module.app.test_client()
        other = app_module.app.test_client()
        register_test_account(player, 'Prize Player')
        register_test_account(other, 'Other Player')
        token = csrf_token(player)
        def score(game):
            return player.post('/api/leaderboards/scores', data={
                'csrf_token': token, 'game_key': game, 'score': 1,
            })
        first = score('pet-meadow-dash')
        assert first.json['coins_awarded'] == 8
        assert first.json['tickets_awarded'] == 1
        duplicate = score('pet-meadow-dash')
        assert duplicate.json['coins_awarded'] == 0
        assert duplicate.json['tickets_awarded'] == 0
        assert score('pet-toy-hunt').json['coins_awarded'] == 5
        assert score('pet-follow-paw').json['coins_awarded'] == 6
        payload = {'csrf_token': token, 'item_key': 'pet-star-visor'}
        assert player.post('/api/account/character/prize', data={**payload, 'csrf_token': 'bad'}).status_code == 400
        assert player.post('/api/account/character/prize', data={**payload, 'item_key': 'invalid'}).status_code == 400
        assert other.post('/api/account/character/prize', data={
            'csrf_token': csrf_token(other), 'item_key': 'pet-star-visor',
        }).status_code == 400
        redeemed = player.post('/api/account/character/prize', data=payload)
        assert redeemed.status_code == 200
        assert redeemed.json['prize_tickets'] == 0
        assert 'pet-star-visor' in redeemed.json['owned']['gear']
        assert player.post('/api/account/character/prize', data=payload).status_code == 409
        assert player.get('/api/account/character').json['prize_tickets'] == 0


def test_cosmic_defense_daily_reward_reaches_pet_planet_wallet():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        register_test_account(client)
        game = client.get('/cosmic-defense.html').get_data(as_text=True)
        assert '"gameKey": "cosmic-defense"' in game
        reward = {'csrf_token': csrf_token(client), 'game_key': 'cosmic-defense', 'score': 1}
        first = client.post('/api/leaderboards/scores', data=reward)
        second = client.post('/api/leaderboards/scores', data=reward)
        assert first.json['coins_awarded'] == 5
        assert second.json['coins_awarded'] == 0
        assert client.get('/api/account/coins').json['coin_balance'] == app_module.SIGNUP_COIN_BONUS + 5
        assert client.get('/api/account/character').json['coins'] == app_module.SIGNUP_COIN_BONUS + 5


def test_reward_tracker_is_available_on_activity_and_meadow_routes():
    client = app_module.app.test_client()
    with client.session_transaction() as state:
        state['account_id'] = 1
        state['account_name'] = 'Test Learner'
    for path, key in (
        ('/pet-planet', 'pet-planet'),
        ('/pet-planet-meadow-builder.html', 'pet-planet'),
        ('/d20', 'd20'),
        ('/plot-points', 'plot-points'),
        ('/town-planner', 'town-planner'),
    ):
        page = client.get(path).get_data(as_text=True)
        assert 'leaderboard_tracking.js' in page
        assert f'"gameKey": "{key}"' in page


def test_new_companion_items_use_persistent_wallet_and_reject_insufficient_funds():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        register_test_account(client)
        data = {'csrf_token': csrf_token(client), 'item_type': 'gear', 'action': 'buy_only'}
        assert client.post('/api/account/character/action', data={**data, 'item_key': 'pet-aurora-coat'}).status_code == 400
        database.accounts['wallet learner']['coin_balance'] = 128
        for item, balance in (
            ('pet-wizard-hat', 110), ('pet-rainbow-visor', 85),
            ('pet-astronaut-pack', 50), ('pet-aurora-coat', 0),
        ):
            result = client.post('/api/account/character/action', data={**data, 'item_key': item})
            assert result.status_code == 200
            assert result.json['coins'] == balance
            assert item in result.json['owned']['gear']
            assert client.post('/api/account/character/action', data={**data, 'item_key': item}).json['coins'] == balance
        assert set(client.get('/api/account/character').json['owned']['gear']) >= {
            'pet-wizard-hat', 'pet-rainbow-visor', 'pet-astronaut-pack', 'pet-aurora-coat',
        }


def test_customization_planet_purchases_and_equips_ship_items():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        assert b'Sign in' in client.get('/customization-planet').data
        register_test_account(client)
        assert b'Nebula Hull' in client.get('/customization-planet').data
        assert b'/customization-planet' in client.get('/quest-map').data
        data = {'csrf_token': csrf_token(client), 'item_type': 'gear'}
        assert client.post('/api/account/character/action', data={
            **data, 'item_key': 'ship-aurora-trail', 'action': 'buy',
        }).status_code == 400
        first = client.post('/api/account/character/action', data={
            **data, 'item_key': 'ship-nebula-hull', 'action': 'buy',
        })
        assert first.json['coins'] == 10
        assert first.json['equipped']['gear']['ship:finish'] == 'ship-nebula-hull'
        database.accounts['wallet learner']['coin_balance'] = 40
        second = client.post('/api/account/character/action', data={
            **data, 'item_key': 'ship-aurora-trail', 'action': 'buy',
        })
        assert second.json['coins'] == 0
        assert second.json['equipped']['gear']['ship:trail'] == 'ship-aurora-trail'
        assert client.get('/api/account/character').json['equipped']['gear']['ship:finish'] == 'ship-nebula-hull'
        removed = client.post('/api/account/character/action', data={
            **data, 'item_key': 'ship-aurora-trail', 'action': 'unequip',
        })
        assert 'ship:trail' not in removed.json['equipped']['gear']
        assert 'ship-aurora-trail' in removed.json['owned']['gear']


def test_free_explorer_appearance_options_persist_without_spending_coins():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        register_test_account(client)
        data = {'csrf_token': csrf_token(client), 'item_type': 'gear', 'action': 'buy'}
        for item, slot in (
            ('explorer-face-deep', 'character:face'),
            ('explorer-hair-curly', 'character:hair'),
            ('explorer-eyes-starry', 'character:eyes'),
            ('explorer-suit-rose', 'character:color'),
        ):
            result = client.post('/api/account/character/action', data={**data, 'item_key': item})
            assert result.status_code == 200
            assert result.json['coins'] == app_module.SIGNUP_COIN_BONUS
            assert result.json['equipped']['gear'][slot] == item
        state = client.get('/api/account/character').json
        assert state['equipped']['gear']['character:hair'] == 'explorer-hair-curly'
        assert state['equipped']['gear']['character:eyes'] == 'explorer-eyes-starry'


def test_public_profiles_are_opt_in_and_require_login():
    database = FakeDatabase()
    with patch.object(
        app_module,
        'get_db_connection',
        side_effect=lambda: FakeConnection(database),
    ):
        owner = app_module.app.test_client()
        owner.get('/account/register')
        owner.post(
            '/account/register',
            data={
                'csrf_token': csrf_token(owner),
                'display_name': 'Private Learner',
                'password': 'a-long-example-password',
                'password_confirm': 'a-long-example-password',
            },
        )
        owner.get('/account')
        owner_id = database.accounts['private learner']['id']
        assert not database.accounts['private learner']['profile_public']
        assert owner.get(f'/users/{owner_id}').status_code == 404

        other_learner = app_module.app.test_client()
        other_learner.get('/account/register')
        other_learner.post(
            '/account/register',
            data={
                'csrf_token': csrf_token(other_learner),
                'display_name': 'Another Learner',
                'password': 'a-long-example-password',
                'password_confirm': 'a-long-example-password',
            },
        )
        owner.post(
            '/account/profile',
            data={
                'csrf_token': csrf_token(owner),
                'favorite_subject': 'math',
                'learning_goal': 'general',
                'profile_color': 'sage',
                'profile_public': 'yes',
                'favorite_planet': 'science',
                'favorite_pet': 'mooncat',
            },
        )
        owner_community = owner.get('/community')
        assert owner_community.status_code == 200
        assert b'Private L.' in owner_community.data
        assert b'Private Learner' not in owner_community.data

        response = other_learner.get(f'/users/{owner_id}')
        assert response.status_code == 200
        assert b'Private L.' in response.data
        assert b'Science Planet' in response.data
        assert b'Mochi Mooncat' in response.data
        assert b'last_login_at' not in response.data
        community = other_learner.get('/community')
        assert community.status_code == 200
        assert b'Private L.' in community.data
        assert b'Science Planet' in community.data
        assert b'Mochi Mooncat' in community.data

        anonymous = app_module.app.test_client()
        assert anonymous.get(f'/users/{owner_id}').status_code == 302


def test_signup_rejects_duplicate_names_case_insensitively():
    database = FakeDatabase()
    with patch.object(
        app_module,
        'get_db_connection',
        side_effect=lambda: FakeConnection(database),
    ):
        for name in ('Learner One', 'LEARNER ONE'):
            client = app_module.app.test_client()
            client.get('/account/register')
            response = client.post(
                '/account/register',
                data={
                    'csrf_token': csrf_token(client),
                    'display_name': name,
                    'password': 'a-long-example-password',
                    'password_confirm': 'a-long-example-password',
                },
            )
        assert response.status_code == 200
        assert b'already in use' in response.data


def test_signup_rejects_profanity_obfuscation_and_disallowed_characters():
    for name in ('badword fuck', 'f.u.c.k', 'sh1t', 'name<script>'):
        client = app_module.app.test_client()
        client.get('/account/register')
        response = client.post(
            '/account/register',
            data={
                'csrf_token': csrf_token(client),
                'display_name': name,
                'password': 'a-long-example-password',
                'password_confirm': 'a-long-example-password',
            },
        )
        assert response.status_code == 200
        assert b'Please choose a respectful name' in response.data or (
            b'Names may use letters' in response.data
        )


def test_signup_accepts_respectful_names():
    for name in ('Learner One', "O'Neil", 'Mia-Rose', 'Zoë'):
        assert app_module.username_is_appropriate(name)


def test_signup_rejects_password_confirmation_mismatch():
    client = app_module.app.test_client()
    client.get('/account/register')

    response = client.post(
        '/account/register',
        data={
            'csrf_token': csrf_token(client),
            'display_name': 'Learner One',
            'password': 'a-long-example-password',
            'password_confirm': 'a-different-example-password',
        },
    )

    assert response.status_code == 200
    assert b'The passwords do not match.' in response.data


def test_skip_replaces_the_session_question():
    client = app_module.app.test_client()

    assert client.get('/math-practice').status_code == 200
    response = client.post(
        '/skip',
        data={'csrf_token': csrf_token(client)},
        headers={'X-Requested-With': 'XMLHttpRequest'},
    )

    assert response.status_code == 200
    with client.session_transaction() as session:
        assert session['current_question'] == response.json['question']


def register_test_account(client, name='Wallet Learner'):
    client.get('/account/register')
    response = client.post(
        '/account/register',
        data={
            'csrf_token': csrf_token(client),
            'display_name': name,
            'password': 'a-long-example-password',
            'password_confirm': 'a-long-example-password',
        },
    )
    client.get('/account')
    return response


def test_teacher_dashboard_only_allows_configured_account_and_reports_saved_progress():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        teacher = app_module.app.test_client()
        learner = app_module.app.test_client()
        other = app_module.app.test_client()
        register_test_account(teacher, 'Teacher Account')
        register_test_account(learner, 'First Learner')
        register_test_account(other, 'Second Learner')
        learner_id = database.accounts['first learner']['id']
        app_module.save_account_math_attempt(learner_id, 'easy', True, 0.1, 0.1)
        app_module.save_account_math_attempt(learner_id, 'medium', False, 0.2, 0.2)
        assert learner.post('/api/leaderboards/scores', data={
            'csrf_token': csrf_token(learner), 'game_key': 'math-blast', 'score': 15,
        }).status_code == 200
        assert learner.post('/api/leaderboards/scores', data={
            'csrf_token': csrf_token(learner), 'game_key': 'math-blast', 'score': 8,
        }).status_code == 200

        with patch.dict(app_module.os.environ, {'TEACHER_ACCOUNT_ID': str(database.accounts['teacher account']['id'])}):
            with learner.session_transaction() as state:
                state['account_name'] = 'Teacher Account'
            denied = learner.get('/teacher/students')
            assert denied.status_code == 403
            assert b'First Learner' not in denied.data
            assert b'Teacher View' not in learner.get('/account').data
            assert b'Teacher View' in teacher.get('/account').data

            captured = []
            def record_template(sender, template, context, **kwargs):
                if template.name == 'teacher_students.html':
                    captured.append(context)

            with template_rendered.connected_to(record_template, app_module.app):
                response = teacher.get('/teacher/students')
            assert response.status_code == 200
            assert response.headers['Cache-Control'] == 'no-store'
            assert b'First L.' in response.data
            assert b'Second L.' in response.data
            assert b'First Learner' not in response.data
            assert b'Math Blast' in response.data
            students = captured[0]['students']
            assert len(students) == 2
            first = next(student for student in students if student['name'] == 'First L.')
            assert (first['attempts'], first['correct'], first['incorrect'], first['accuracy']) == (2, 1, 1, 50)
            assert first['game_count'] == 1
            assert first['games'][0]['score'] == 15
            second = next(student for student in students if student['name'] == 'Second L.')
            assert second['attempts'] == 0
            assert second['accuracy'] is None
            assert second['games'] == []


def test_teacher_dashboard_fails_closed_without_valid_configuration():
    client = app_module.app.test_client()
    assert client.get('/teacher/students').status_code == 302
    with client.session_transaction() as state:
        state['account_id'] = 1
        state['account_name'] = 'Teacher Account'
    with patch.object(app_module, 'get_db_connection') as connection:
        for configured in ('', '01', 'teacher', '-1', '2', '1 '):
            with patch.dict(app_module.os.environ, {'TEACHER_ACCOUNT_ID': configured}):
                assert client.get('/teacher/students').status_code == 403
        connection.assert_not_called()


def test_teacher_dashboard_rejects_deleted_teacher_account():
    database = FakeDatabase()
    client = app_module.app.test_client()
    with client.session_transaction() as state:
        state['account_id'] = 1
        state['account_name'] = 'Teacher Account'
    with patch.dict(app_module.os.environ, {'TEACHER_ACCOUNT_ID': '1'}), \
            patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        response = client.get('/teacher/students')
    assert response.status_code == 302
    assert response.location.endswith('/account/login')
    with client.session_transaction() as state:
        assert 'account_id' not in state


def test_teacher_dashboard_reports_database_failure():
    client = app_module.app.test_client()
    with client.session_transaction() as state:
        state['account_id'] = 1
        state['account_name'] = 'Teacher Account'
    with patch.dict(app_module.os.environ, {'TEACHER_ACCOUNT_ID': '1'}), \
            patch.object(app_module, 'get_db_connection', side_effect=RuntimeError('database unavailable')):
        response = client.get('/teacher/students')
    assert response.status_code == 503
    assert response.headers['Cache-Control'] == 'no-store'
    assert b'Could not load student progress' in response.data


def test_pet_planet_shared_meadow_and_owner_actions():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        owner = app_module.app.test_client()
        visitor = app_module.app.test_client()
        register_test_account(owner, 'Meadow Owner')
        register_test_account(visitor, 'Meadow Visitor')
        owner_token = csrf_token(owner)
        visitor_token = csrf_token(visitor)
        for client, token, pet in (
            (owner, owner_token, 'pixel-pup'),
            (visitor, visitor_token, 'mochi-mooncat'),
        ):
            assert client.post('/api/account/character/action', data={
                'csrf_token': token, 'item_type': 'pet', 'item_key': pet, 'action': 'buy',
            }).status_code == 200

        state = owner.get('/api/pet-planet').get_json()
        assert state['coins'] == 22
        assert len(state['pets']) == 2
        assert set(state['pets'][0]) == {'id', 'kind', 'color', 'pats', 'plays', 'treats', 'toys', 'mine'}
        mine = next(pet for pet in state['pets'] if pet['mine'])
        other = next(pet for pet in state['pets'] if not pet['mine'])
        assert visitor.get('/api/pet-planet').get_json()['pets'][0]['mine'] is False

        def action(client, token, pet, name, **extra):
            return client.post(f"/api/pet-planet/pets/{pet['id']}", data={
                'csrf_token': token, 'action': name, **extra,
            })

        assert action(owner, owner_token, other, 'pat').status_code == 200
        assert action(owner, owner_token, other, 'play').status_code == 200
        assert action(owner, owner_token, other, 'treat').status_code == 403
        assert action(owner, owner_token, other, 'color', color='sky').status_code == 403
        assert action(owner, owner_token, mine, 'color', color='invalid').status_code == 400
        assert action(owner, owner_token, mine, 'color', color='sky').status_code == 200
        assert action(owner, owner_token, mine, 'treat').status_code == 200
        assert action(owner, owner_token, mine, 'toy').status_code == 200
        updated = owner.get('/api/pet-planet').get_json()
        assert updated['coins'] == 16
        assert updated['pets'][0]['color'] == 'sky'
        assert (updated['pets'][0]['treats'], updated['pets'][0]['toys']) == (1, 1)
        assert (updated['pets'][1]['pats'], updated['pets'][1]['plays']) == (1, 1)
        database.accounts['meadow owner']['coin_balance'] = 1
        assert action(owner, owner_token, mine, 'treat').status_code == 400
        assert owner.get('/api/pet-planet').get_json()['pets'][0]['treats'] == 1
        assert action(owner, 'wrong', mine, 'pat').status_code == 400
        assert owner.post('/api/pet-planet/pets/999', data={
            'csrf_token': owner_token, 'action': 'pat',
        }).status_code == 404


def test_pet_planet_guest_page_and_api_require_login():
    client = app_module.app.test_client()
    page = client.get('/pet-planet')
    assert page.status_code == 200
    assert b'Customize an animal and decorate a meadow on this device' in page.data
    assert b'pet-land-shell' not in page.data
    assert client.get('/api/pet-planet').status_code == 302
    assert client.post('/api/pet-planet/pets/1').status_code == 302


def test_pet_planet_sign_in_returns_to_meadow_and_allows_legacy_passwords():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        register_test_account(client)
        database.accounts['wallet learner']['password_hash'] = app_module.hash_account_password('short')
        client.post('/account/logout', data={'csrf_token': csrf_token(client)})

        page = client.get('/pet-planet')
        assert b'/account/login?next=pet-planet' in page.data
        login_page = client.get('/account/login?next=pet-planet')
        assert b'action="/account/login?next=pet-planet"' in login_page.data
        assert b'/account/register?next=pet-planet' in login_page.data
        password_input = login_page.data.split(b'id="password"', 1)[1].split(b'>', 1)[0]
        assert b'minlength' not in password_input
        error = client.post('/account/login?next=pet-planet', data={
            'csrf_token': csrf_token(client), 'login_name': 'Wallet Learner', 'password': 'wrong',
        })
        assert error.status_code == 401
        assert b'action="/account/login?next=pet-planet"' in error.data
        login = client.post('/account/login?next=pet-planet', data={
            'csrf_token': csrf_token(client), 'login_name': 'Wallet Learner', 'password': 'short',
        })
        assert login.location == '/pet-planet-meadow-builder.html'
        assert b'3D Companion Meadow' in client.get(login.location).data
        assert client.get('/account/login?next=pet-planet').location == '/pet-planet-meadow-builder.html'
        assert client.get('/account/login?next=https://example.com').location == '/account'


def test_pet_planet_registration_keeps_return_destination():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        page = client.get('/account/register?next=pet-planet')
        assert b'action="/account/register?next=pet-planet"' in page.data
        assert b'/account/login?next=pet-planet' in page.data
        password_input = page.data.split(b'id="password"', 1)[1].split(b'>', 1)[0]
        assert b'minlength="10"' in password_input
        response = client.post('/account/register?next=pet-planet', data={
            'csrf_token': csrf_token(client), 'display_name': 'Meadow Learner',
            'password': 'a-long-example-password', 'password_confirm': 'a-long-example-password',
        })
        assert response.location == '/pet-planet-meadow-builder.html'


def test_account_navigation_returns_to_current_page_and_survives_navigation():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        page = client.get('/math-blast')
        assert b'id="account-navigation"' in page.data
        assert b'/account/register?next=/math-blast' in page.data
        client.get('/account/register?next=/math-blast')
        response = client.post('/account/register?next=/math-blast', data={
            'csrf_token': csrf_token(client), 'display_name': 'Space Learner',
            'password': 'a-long-example-password', 'password_confirm': 'a-long-example-password',
        })
        assert response.location == '/math-blast'
        for path in ('/math-blast', '/quest-map', '/pet-planet', '/planet6-song-studio.html'):
            page = client.get(path)
            assert page.status_code == 200
            assert b'id="account-navigation"' in page.data
            assert b'Space L.' in page.data
        assert client.get('/api/pet-planet').status_code == 200
        client.post('/account/logout', data={'csrf_token': csrf_token(client)})
        client.get('/account/login?next=/pet-planet')
        login = client.post('/account/login?next=/pet-planet', data={
            'csrf_token': csrf_token(client), 'login_name': 'Space Learner',
            'password': 'a-long-example-password',
        })
        assert login.location == '/pet-planet'
        assert b'3D Companion Meadow' in client.get(login.location).data


def test_read_only_requests_do_not_reissue_authenticated_session_cookie():
    client = app_module.app.test_client()
    with client.session_transaction() as state:
        state.permanent = True
        state['account_id'] = 1
        state['account_name'] = 'Space L.'
        state['csrf_token'] = 'test-token'

    for path in ('/quest-map', '/pet-planet', '/static/css/style.css'):
        assert 'Set-Cookie' not in client.get(path).headers


def test_account_return_destination_rejects_external_and_auth_urls():
    client = app_module.app.test_client()
    with client.session_transaction() as state:
        state['account_id'] = 1
        state['account_name'] = 'Learner'
    for target in ('//example.com', '/\\example.com', '/%2fexample.com',
                   'https://example.com', '/account/login', '/account/../account/login'):
        assert client.get('/account/login', query_string={'next': target}).location == '/account'
    assert client.get('/account/login', query_string={'next': '/pet-planet?view=shop'}).location == '/pet-planet?view=shop'


def test_pet_playground_is_available_to_signed_in_visitors():
    client = app_module.app.test_client()
    with client.session_transaction() as state:
        state['account_id'] = 1
        state['account_name'] = 'Meadow Visitor'

    page = client.get('/pet-planet')
    assert page.status_code == 200
    assert b'Toy Hunt' in page.data
    assert b'Follow the Paw' in page.data
    scripts = [
        '/static/js/pet/pet_studio_models.js',
        '/static/js/pet/pet_studio.js',
        '/static/js/pet/pet_playground.js',
        '/static/js/pet/pet_planet.js',
        '/static/js/pet/pet_rewards.js',
    ]
    html = page.get_data(as_text=True)
    positions = [html.index(script) for script in scripts]
    assert positions == sorted(positions)
    for script in scripts:
        assert client.get(script).status_code == 200


def test_signup_and_daily_login_coin_bonuses_are_once_per_day():
    database = FakeDatabase()
    with patch.object(
        app_module,
        'get_db_connection',
        side_effect=lambda: FakeConnection(database),
    ):
        client = app_module.app.test_client()
        response = register_test_account(client)
        assert response.status_code == 302
        account = database.accounts['wallet learner']
        assert account['coin_balance'] == app_module.SIGNUP_COIN_BONUS

        client.post('/account/logout', data={'csrf_token': csrf_token(client)})
        account['last_daily_bonus_date'] -= timedelta(days=1)
        client.get('/account/login')
        response = client.post(
            '/account/login',
            data={
                'csrf_token': csrf_token(client),
                'login_name': 'Wallet Learner',
                'password': 'a-long-example-password',
            },
            follow_redirects=True,
        )
        assert response.status_code == 200
        assert b'daily login coins' in response.data
        assert account['coin_balance'] == (
            app_module.SIGNUP_COIN_BONUS + app_module.DAILY_LOGIN_COIN_BONUS
        )

        client.post('/account/logout', data={'csrf_token': csrf_token(client)})
        client.get('/account/login')
        client.post(
            '/account/login',
            data={
                'csrf_token': csrf_token(client),
                'login_name': 'Wallet Learner',
                'password': 'a-long-example-password',
            },
        )
        assert account['coin_balance'] == (
            app_module.SIGNUP_COIN_BONUS + app_module.DAILY_LOGIN_COIN_BONUS
        )


def test_character_port_purchases_and_equipment_use_the_account_wallet():
    database = FakeDatabase()
    with patch.object(
        app_module,
        'get_db_connection',
        side_effect=lambda: FakeConnection(database),
    ):
        client = app_module.app.test_client()
        register_test_account(client)
        token = csrf_token(client)

        pet_port = client.get('/pet-land', follow_redirects=True)
        assert pet_port.status_code == 200
        assert b'Companion Gear &amp; Mutations' in pet_port.data
        assert b'pet-land-shell' not in pet_port.data

        inventory = client.get('/api/account/character')
        assert inventory.status_code == 200
        assert inventory.json['coins'] == app_module.SIGNUP_COIN_BONUS
        assert set(inventory.json['owned']['character']) == {
            'nova-cadet', 'rover-scout', 'alien-explorer',
        }
        assert client.get('/api/account/coins').json['coin_balance'] == (
            app_module.SIGNUP_COIN_BONUS
        )

        purchase = client.post(
            '/api/account/character/action',
            data={
                'csrf_token': token,
                'item_type': 'gear',
                'item_key': 'crystal-skin',
                'action': 'buy',
            },
        )
        assert purchase.status_code == 200
        assert purchase.json['coins'] == app_module.SIGNUP_COIN_BONUS - 12
        assert purchase.json['equipped']['gear']['character:skin'] == 'crystal-skin'

        too_expensive = client.post(
            '/api/account/character/action',
            data={
                'csrf_token': token,
                'item_type': 'gear',
                'item_key': 'cosmic-crown',
                'action': 'buy',
            },
        )
        assert too_expensive.status_code == 400
        assert database.accounts['wallet learner']['coin_balance'] == 13

        unequip = client.post(
            '/api/account/character/action',
            data={
                'csrf_token': token,
                'item_type': 'gear',
                'item_key': 'crystal-skin',
                'action': 'unequip',
            },
        )
        assert unequip.status_code == 200
        assert 'character:skin' not in unequip.json['equipped']['gear']


def test_companion_purchase_does_not_change_character_equipment():
    database = FakeDatabase()
    with patch.object(app_module, 'get_db_connection', side_effect=lambda: FakeConnection(database)):
        client = app_module.app.test_client()
        register_test_account(client)
        data = {'csrf_token': csrf_token(client), 'item_type': 'gear'}
        first = client.post('/api/account/character/action', data={
            **data, 'item_key': 'sun-spex', 'action': 'buy',
        })
        assert first.status_code == 200
        second = client.post('/api/account/character/action', data={
            **data, 'item_key': 'orbit-helmet', 'action': 'buy_only',
        })
        assert second.status_code == 200
        assert second.json['equipped']['gear']['character:hat'] == 'sun-spex'
        assert 'orbit-helmet' in second.json['owned']['gear']
        assert second.json['coins'] == app_module.SIGNUP_COIN_BONUS - 12


def test_quest_coins_and_unit_unlocks_are_idempotent_and_csrf_protected():
    database = FakeDatabase()
    with patch.object(
        app_module,
        'get_db_connection',
        side_effect=lambda: FakeConnection(database),
    ):
        client = app_module.app.test_client()
        register_test_account(client)
        token = csrf_token(client)

        topic_reward = {
            'csrf_token': token,
            'topic_id': '1_1',
        }
        first_reward = client.post('/api/account/coins/quest-topic', data=topic_reward)
        duplicate_reward = client.post('/api/account/coins/quest-topic', data=topic_reward)
        assert first_reward.json['coins_awarded'] == 10
        assert duplicate_reward.json['coins_awarded'] == 0
        assert duplicate_reward.json['coin_balance'] == app_module.SIGNUP_COIN_BONUS + 10

        unit_unlock = {
            'csrf_token': token,
            'unit_id': 2,
        }
        first_unlock = client.post('/api/account/coins/unit-unlock', data=unit_unlock)
        duplicate_unlock = client.post('/api/account/coins/unit-unlock', data=unit_unlock)
        assert first_unlock.json['coins_spent'] == app_module.QUEST_UNIT_UNLOCK_COST
        assert duplicate_unlock.json['coins_spent'] == 0
        assert duplicate_unlock.json['coin_balance'] == (
            app_module.SIGNUP_COIN_BONUS + 10 - app_module.QUEST_UNIT_UNLOCK_COST
        )
        assert client.post('/api/account/coins/quest-topic', data={
            'csrf_token': 'bad-token',
            'topic_id': '1_2',
        }).status_code == 400
