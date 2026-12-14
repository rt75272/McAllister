from html.parser import HTMLParser
from pathlib import Path
import re
from urllib.parse import urlsplit

import pytest

from app import app


class LocalAssets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = set()

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == 'script':
            url = attributes.get('src', '')
        elif tag == 'link':
            url = attributes.get('href', '')
        else:
            return
        if url.startswith('/static/'):
            self.urls.add(urlsplit(url).path)


@pytest.mark.parametrize('signed_in', [False, True])
def test_landing_navigation_links_to_about(signed_in):
    client = app.test_client()
    if signed_in:
        with client.session_transaction() as state:
            state['account_id'] = 1
            state['account_name'] = 'Space L.'
    page = client.get('/', follow_redirects=True).get_data(as_text=True)
    navigation = page.split('<nav id="account-navigation"', 1)[1].split('</nav>', 1)[0]

    assert '<a href="/about">About</a>' in navigation
    if signed_in:
        assert navigation.index('>Leaderboards</a>') < navigation.index('>About</a>') < navigation.index('>Log out</button>')


def test_about_page_explains_site_and_links_to_requested_resources():
    response = app.test_client().get('/about')
    assert response.status_code == 200
    page = response.get_data(as_text=True)
    for heading in ('About the Website', 'How to Play', 'About Mrs. McAllister', 'Links'):
        assert f'<h2>{heading}</h2>' in page
    for url in (
        'https://artificial-intelligence-giqh.onrender.com/',
        'https://github.com/rt75272',
        'https://www.linkedin.com/in/ryan42-p42-t42/',
        'https://mcallister2.onrender.com/',
        'https://www.strava.com/athletes/174640473',
    ):
        assert f'href="{url}"' in page


@pytest.mark.parametrize('path', [
    '/quest-map', '/orientation', '/math-games', '/math-practice', '/math_adventure', '/galactic-animal-rescue',
    '/expression-comparison', '/earth-science-planet', '/ela-games',
    '/game-planet', '/pet-planet', '/pet-planet-meadow-builder.html', '/about', '/semester-1/planet-6', '/dnd-planet',
    '/solar-system', '/fable-quest', '/starlight-maze',
    '/planet6-song-studio.html', '/star-bridge-puzzle-quest.html', '/star-fleet-battleship.html', '/cosmic-defense.html', '/planet-polus-studio.html', '/planet-polus',
    *[f'/quest-map/planet/{planet}' for planet in range(1, 11)],
])
def test_public_pages_render_and_load_local_scripts_and_styles(path):
    client = app.test_client()
    response = client.get(path)

    assert response.status_code == 200
    assert response.mimetype == 'text/html'
    assets = LocalAssets()
    assets.feed(response.get_data(as_text=True))
    for url in assets.urls:
        asset_response = client.get(url)
        assert asset_response.status_code == 200, f'{path} references missing asset {url}'


@pytest.mark.parametrize(('path', 'script'), [
    ('/context-clues', '/static/context_clues.js'),
    ('/sentence-fixer', '/static/js/sentence_fixer.js'),
    ('/word-match', '/static/js/word_match.js'),
    ('/expression-comparison', '/static/js/expression_comparison.js'),
])
def test_practice_games_load_shared_progress_before_their_controller(path, script):
    client = app.test_client()
    response = client.get(path)
    assert response.status_code == 200
    page = response.get_data(as_text=True)
    shared = '/static/js/games/practice_progress.js'
    assert page.index(shared) < page.index(script)
    assert client.get(shared).status_code == 200
    for element in ('score', 'streak', 'correct', 'total', 'accuracy'):
        assert page.count(f'id="{element}"') == 1


@pytest.mark.parametrize('path', ['/context-clues', '/sentence-fixer', '/word-match', '/verb-detective'])
def test_ela_games_load_navigation_layout(path):
    client = app.test_client()
    page = client.get(path).get_data(as_text=True)
    assert '<body class="ela-practice">' in page
    stylesheet = '/static/css/ela_game_navigation.css'
    assert f'href="{stylesheet}"' in page
    assert client.get(stylesheet).status_code == 200


@pytest.mark.parametrize('path', [
    '/context-clues', '/dino-arcade', '/exponent-power', '/exponent-rules',
    '/exponent-world', '/expression-comparison', '/fraction-master',
    '/galactic-animal-rescue', '/grand-finale', '/math_adventure', '/math-blast',
    '/math-memory', '/math-race', '/pinball-arcade', '/planet6-song-studio.html',
    '/planet-polus-studio.html', '/pong-arcade', '/sentence-fixer',
    '/snake-arcade', '/tetris', '/verb-detective', '/word-match',
])
def test_standalone_pages_show_shared_account_navigation(path):
    client = app.test_client()
    guest = client.get(path)
    assert guest.status_code == 200
    assert b'id="account-navigation"' in guest.data
    assert b'>Log in</a>' in guest.data
    with client.session_transaction() as state:
        state['account_id'] = 1
        state['account_name'] = 'Space L.'
    signed_in = client.get(path)
    assert signed_in.status_code == 200
    assert b'id="account-navigation"' in signed_in.data
    assert b'Space L.' in signed_in.data
    assert b'>Log out</button>' in signed_in.data


def test_dnd_planet_links_existing_games_and_rescue_return():
    client = app.test_client()
    hub = client.get('/dnd-planet').get_data(as_text=True)
    for path in ('/galactic-animal-rescue?return_to=/dnd-planet', '/d20', '/fable-quest', '/percentage_quest'):
        assert f'href="{path}"' in hub
        assert client.get(path).status_code == 200
    rescue = client.get('/galactic-animal-rescue?return_to=/dnd-planet').get_data(as_text=True)
    assert 'href="/dnd-planet"' in rescue
    assert 'id="read-hub"' in hub and 'id="stop-reading"' in hub
    assert '—' not in hub


@pytest.mark.parametrize('planet', [0, 11, 999])
def test_unknown_planets_return_to_quest_map(planet):
    response = app.test_client().get(f'/quest-map/planet/{planet}')
    assert response.status_code == 302
    assert response.headers['Location'] == '/quest-map'


def test_quest_map_flight_hud_keeps_navigation_and_controls_grouped():
    page = app.test_client().get('/quest-map').get_data(as_text=True)

    assert '<header class="space-topbar">' in page
    assert 'id="flight-actions" aria-label="Space navigation"' in page
    assert 'id="open-planet-directory"' in page
    assert 'id="scan-nearby-planets"' in page
    assert '<details class="hud-element wood-hud-panel controls-panel">' in page
    assert 'class="console-quick">WASD · Space · Shift · Enter' in page
    assert 'aria-label="Touch flight controls"' in page
    assert 'id="speed-meter"' in page


@pytest.mark.parametrize('signed_in', [False, True])
def test_orientation_account_navigation_precedes_page_content(signed_in):
    client = app.test_client()
    if signed_in:
        with client.session_transaction() as state:
            state['account_id'] = 1
            state['account_name'] = 'Space L.'
    page = client.get('/orientation').get_data(as_text=True)
    assert page.count('id="account-navigation"') == 1
    assert page.index('id="account-navigation"') < page.index('class="main-container"')
    assert ('Space L.' if signed_in else '>Log in</a>') in page
    assert 'id="quiz-container"' in page


def test_song_studio_station_navigation():
    client = app.test_client()
    station = client.get('/semester-1/planet-6').get_data(as_text=True)
    studio = client.get('/planet6-song-studio.html').get_data(as_text=True)

    assert '"/planet6-song-studio.html"' in station
    assert 'planet_six_stations.js' in station
    assert 'href="/semester-1/planet-6"' in studio
    assert 'id="line10"' in studio
    assert '</script>' in studio and '</html>' in studio
    assert 'Read Page Aloud' not in studio
    assert 'Listen to Steps' not in studio
    assert 'Listen to My Song' not in studio
    assert 'id="beat-select"' in studio
    assert 'Step 1 of 7' in studio
    assert 'id="rules-pledge-checkbox"' in studio
    assert 'id="final-originality-checkbox"' in studio
    assert 'id="student-section-select"' not in studio
    assert 'Class Section' not in studio
    assert '📖 Read Step Text' in studio
    assert '🔊 Read This Step Aloud' not in studio
    assert 'Option A: Built-In Music Video Studio' in studio
    assert 'Option B: Use Another Video Tool' in studio
    assert 'MediaRecorder' in studio
    assert 'Canvas Turn-In: Submit Two Things' in studio
    assert 'File Upload or Canvas Studio' in studio
    assert 'Download .txt Lyrics File' in studio
    assert 'Read My Song Aloud' in studio
    assert '—' not in studio
    assert '–' not in studio


def test_star_fleet_launcher_and_return_navigation():
    client = app.test_client()
    hub = client.get('/semester-1/planet-6').get_data(as_text=True)
    assert 'href="/star-fleet-battleship.html"' in hub
    assert 'href="/star-fleet-battleship.html"' not in client.get('/quest-map/planet/1').get_data(as_text=True)
    game = client.get('/star-fleet-battleship.html').get_data(as_text=True)
    assert 'href="/quest-map" class="nav-btn">Planet Hub</a>' in game
    assert client.get('/quest-map').status_code == 200
    assert '—' not in game and '–' not in game


def test_cosmic_defense_launcher_and_return_navigation():
    client = app.test_client()
    hub = client.get('/semester-1/planet-6').get_data(as_text=True)
    assert 'href="/cosmic-defense.html"' in hub
    assert 'href="/cosmic-defense.html"' not in client.get('/quest-map/planet/1').get_data(as_text=True)
    game = client.get('/cosmic-defense.html').get_data(as_text=True)
    assert 'href="/quest-map"' in game
    assert '—' not in game and '–' not in game


def test_pet_land_legacy_route_and_new_builder_route_share_one_destination():
    client = app.test_client()
    legacy = client.get('/pet-land')
    assert legacy.status_code == 302
    assert legacy.headers['Location'] == '/pet-planet-meadow-builder.html?view=shop'
    guest_builder = client.get('/pet-planet-meadow-builder.html')
    assert guest_builder.status_code == 200
    assert b'id="guest-pet-viewport"' in guest_builder.data
    assert b'id="guest-meadow-grid"' in guest_builder.data
    assert b'pet_studio_guest.js' in guest_builder.data
    with client.session_transaction() as state:
        state['account_id'] = 1
        state['account_name'] = 'Space L.'
    builder = client.get('/pet-planet-meadow-builder.html').get_data(as_text=True)
    assert 'Pet Planet: 3D Animal Avatar &amp; Cozy Meadow Builder' in builder
    assert 'id="meadow-decorate-toggle"' in builder
    assert 'id="meadow-decor-item"' in builder
    assert 'href="/quest-map"' in builder


def test_vault_guide_displays_equations_without_formatting_markers():
    class GuideText(HTMLParser):
        def __init__(self):
            super().__init__()
            self.depth = 0
            self.parts = []

        def handle_starttag(self, tag, attrs):
            if self.depth:
                self.depth += 1
            elif 'help-box' in dict(attrs).get('class', '').split():
                self.depth = 1

        def handle_endtag(self, tag):
            if self.depth:
                self.depth -= 1

        def handle_data(self, data):
            if self.depth:
                self.parts.append(data)

    response = app.test_client().get('/vault-solver')
    assert response.status_code == 200
    guide = GuideText()
    guide.feed(response.get_data(as_text=True))
    text = ' '.join(guide.parts)
    assert '3x = 12' in text and 'x = 4' in text
    assert '$' not in text and '**' not in text


@pytest.mark.parametrize('station', [1, 2, 3, 4, 5, 6, 7])
def test_planet_six_practice_missions_render(station):
    response = app.test_client().get(f'/semester-1/planet-6/mission/{station}')
    assert response.status_code == 200
    assert b'planet_six_stations.js' in response.data
    assert b'href="/semester-1/planet-6"' in response.data


@pytest.mark.parametrize('station', [8, 10])
def test_planet_six_review_missions_redirect_to_star_bridge(station):
    response = app.test_client().get(f'/semester-1/planet-6/mission/{station}')
    assert response.status_code == 302
    assert response.headers['Location'] == '/star-bridge-puzzle-quest.html'


@pytest.mark.parametrize('station', [0, 9, 11])
def test_invalid_planet_six_practice_missions_are_not_found(station):
    assert app.test_client().get(f'/semester-1/planet-6/mission/{station}').status_code == 404


def test_polus_paint_studio_navigation():
    client = app.test_client()
    hub = client.get('/planet-polus').get_data(as_text=True)
    studio = client.get('/planet-polus-studio.html').get_data(as_text=True)

    assert 'href="/planet-polus-studio.html"' in hub
    assert 'href="/planet-polus"' in studio
    assert 'paint-canvas' in studio
    assert 'not password-protected' in studio
    assert 'Paint This Character' in hub
    assert 'planetPolusPaintCharacterV1' in studio
    assert 'customizer-character-select' in studio
    assert 'studio-customizer-color' in studio
    assert 'Apply Design to Canvas' in studio


def test_site_audio_playback_is_limited_to_requested_features():
    root = Path(__file__).resolve().parents[1]
    sources = list((root / 'templates').rglob('*.html')) + list((root / 'static').rglob('*.js'))
    song_studio = root / 'templates/planet6-song-studio.html'
    star_fleet = root / 'templates/star-fleet-battleship.html'
    cosmic_defense = root / 'templates/cosmic-defense.html'
    playback = re.compile(
        r'<audio\b|new\s+Audio\s*\(|\b(?:webkitAudioContext|AudioContext|'
        r'createOscillator|createBufferSource)\b',
        re.IGNORECASE,
    )
    for source in sources:
        text = source.read_text(encoding='utf-8')
        if source in {star_fleet, cosmic_defense}:
            continue
        if source == song_studio:
            assert 'MediaRecorder' in text
            assert 'startSongVideoRecording()' in text
            assert 'new Audio(' not in text
            assert '<audio' not in text
            continue
        assert not playback.search(text), str(source)
        if source not in {
            root / 'static/js/pet/pet_studio.js',
            root / 'templates/dnd_planet.html',
            root / 'static/js/games/star_bridge_page.js',
            root / 'templates/star-fleet-join.html',
            song_studio,
        }:
            assert not re.search(r'\b(?:speechSynthesis|SpeechSynthesisUtterance)\b', text), str(source)

    client = app.test_client()
    for path in ['/math_adventure', '/planet-polus-studio.html', '/quest-map/planet/4']:
        page = client.get(path).get_data(as_text=True)
        assert not re.search(r'<audio\b|read[-_ ]aloud|mute-toggle', page, re.IGNORECASE), path

