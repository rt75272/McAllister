from html.parser import HTMLParser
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
    '/game-planet', '/pet-planet', '/about',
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

