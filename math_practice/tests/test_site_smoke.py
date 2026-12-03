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


@pytest.mark.parametrize('path', [
    '/quest-map', '/math-games', '/math-practice', '/math_adventure', '/galactic-animal-rescue',
    '/expression-comparison', '/earth-science-planet', '/ela-games',
    '/game-planet', '/pet-planet', '/about', '/semester-1/planet-6',
    '/planet6-song-studio.html', '/planet-polus-studio.html', '/planet-polus',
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


@pytest.mark.parametrize('planet', [0, 11, 999])
def test_unknown_planets_return_to_quest_map(planet):
    response = app.test_client().get(f'/quest-map/planet/{planet}')
    assert response.status_code == 302
    assert response.headers['Location'] == '/quest-map'


def test_song_studio_station_navigation():
    client = app.test_client()
    station = client.get('/semester-1/planet-6').get_data(as_text=True)
    studio = client.get('/planet6-song-studio.html').get_data(as_text=True)

    assert 'href="/planet6-song-studio.html"' in station
    assert 'href="/semester-1/planet-6"' in studio
    assert 'id="line10"' in studio
    assert '</script>' in studio and '</html>' in studio
    assert 'Read Page Aloud' not in studio
    assert 'Listen to Steps' not in studio
    assert 'Listen to My Song' not in studio
    assert 'id="beat-select"' not in studio


def test_polus_paint_studio_navigation():
    client = app.test_client()
    hub = client.get('/planet-polus').get_data(as_text=True)
    studio = client.get('/planet-polus-studio.html').get_data(as_text=True)

    assert 'href="/planet-polus-studio.html"' in hub
    assert 'href="/planet-polus"' in studio
    assert 'paint-canvas' in studio
    assert 'not password-protected' in studio


def test_site_sources_only_offer_requested_math_read_aloud():
    root = Path(__file__).resolve().parents[1]
    sources = list((root / 'templates').rglob('*.html')) + list((root / 'static').rglob('*.js'))
    playback = re.compile(
        r'<audio\b|new\s+Audio\s*\(|\b(?:webkitAudioContext|AudioContext|'
        r'createOscillator|createBufferSource)\b',
        re.IGNORECASE,
    )
    for source in sources:
        text = source.read_text(encoding='utf-8')
        assert not playback.search(text), str(source)
        if source != root / 'static/js/pet_studio.js':
            assert not re.search(r'\b(?:speechSynthesis|SpeechSynthesisUtterance)\b', text), str(source)

    client = app.test_client()
    for path in ['/math_adventure', '/planet-polus-studio.html', '/quest-map/planet/4']:
        page = client.get(path).get_data(as_text=True)
        assert not re.search(r'<audio\b|read[-_ ]aloud|mute-toggle', page, re.IGNORECASE), path

