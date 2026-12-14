"""
Math Practice Web Application.

A Flask web application that powers Mrs. McAllister's Learning Center.
Features comprehensive 6th-grade math and ELA interactive games,
a 3D space flight quest map, curriculum planet stations, Gemini-powered
support chatbot, and student progress/check-in logging.
"""

import json
import math
import base64
import csv
import hashlib
import hmac
import io
import os
import random
import re
import secrets
import time
import unicodedata
from contextlib import closing
from collections import deque
from datetime import datetime, timedelta
from functools import wraps
from urllib import error, request as urllib_request

from flask import Flask, abort, flash, render_template, request, jsonify, session, redirect, url_for
import psycopg2
import chess

import adaptive_difficulty as adaptive

# Flask application setup.
app = Flask(__name__)
configured_secret_key = os.environ.get('SECRET_KEY')
if os.environ.get('RENDER', '').lower() == 'true' and not configured_secret_key:
    raise RuntimeError('SECRET_KEY must be configured for the Render deployment.')
app.secret_key = configured_secret_key or secrets.token_hex(32)
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE='Lax',
    SESSION_COOKIE_SECURE=os.environ.get('RENDER', '').lower() == 'true',
    SESSION_REFRESH_EACH_REQUEST=False,
    PERMANENT_SESSION_LIFETIME=timedelta(days=14),
)

GEMINI_MODEL = 'gemini-2.5-flash'
GEMINI_API_URL = (
    'https://generativelanguage.googleapis.com/v1beta/models/'
    f'{GEMINI_MODEL}:generateContent?key={{api_key}}'
)
CHATBOT_HISTORY_LIMIT = 6
PROFILE_SUBJECTS = {'math', 'ela', 'science', 'not_set'}
PROFILE_GOALS = {'math_practice', 'reading', 'science_exploration', 'general'}
PROFILE_COLORS = {'sage', 'sky', 'lavender', 'coral', 'gold', 'teal'}
PROFILE_PLANETS = {
    'not_set': 'Choose later',
    'pet': 'Pet Planet',
    'math_games': 'Math Games Planet',
    'science': 'Science Planet',
    'golden_algebra': 'Golden Algebra Planet',
    'polus': 'Planet Polus',
}
PROFILE_PETS = {
    'not_set': 'Choose later',
    'pup': 'Pixel Pup',
    'mooncat': 'Mochi Mooncat',
    'otter': 'Orbit Otter',
    'axolotl': 'Nebula Axolotl',
}
SIGNUP_COIN_BONUS = 25
DAILY_LOGIN_COIN_BONUS = 10
DAILY_GAME_COIN_BONUS = 5
PRIZE_TICKET_COST = 3
QUEST_UNIT_UNLOCK_COST = 15
GOLDEN_ALGEBRA_PRESENCE_TTL_SECONDS = 60
GOLDEN_ALGEBRA_AGENT_NAME_PATTERN = re.compile(
    r"[^\W\d_]+(?:['’-][^\W\d_]+)* [^\W\d_]\.",
    re.UNICODE,
)

CHARACTER_SHOP_ITEMS = {
    'nova-cadet': ('character', 'character', 0),
    'rover-scout': ('character', 'character', 0),
    'alien-explorer': ('character', 'character', 0),
    'ion-pilot': ('character', 'character', 8),
    'galaxy-engineer': ('character', 'character', 12),
    'stellar-ninja': ('character', 'character', 22),
}
GEAR_SHOP_ITEMS = {
    'starlight-glow': ('character:aura', 1),
    'sun-spex': ('character:hat', 2),
    'rookie-cap': ('pet:hat', 3),
    'pocket-jetpack': ('character:accessory', 8),
    'orbit-helmet': ('character:hat', 10),
    'particle-trail': ('pet:trail', 12),
    'cosmic-crown': ('character:hat', 25),
    'holo-companion': ('pet:aura', 30),
    'aurora-color': ('character:color', 5),
    'ocean-color': ('character:color', 5),
    'crystal-skin': ('character:skin', 12),
    'comet-tool': ('character:tool', 8),
    'moon-boots': ('character:shoes', 10),
    'pet-sprout-leaf': ('pet:studio-hat', 3),
    'pet-top-hat': ('pet:studio-hat', 8),
    'pet-star-visor': ('pet:studio-eyes', 5),
    'pet-cozy-scarf': ('pet:studio-body', 3),
    'pet-adventurer-vest': ('pet:studio-body', 5),
    'pet-cape': ('pet:studio-body', 10),
    'pet-golden-coat': ('pet:studio-mutation', 12),
    'pet-galaxy-pattern': ('pet:studio-mutation', 15),
    'pet-wizard-hat': ('pet:studio-hat', 18),
    'pet-rainbow-visor': ('pet:studio-eyes', 25),
    'pet-astronaut-pack': ('pet:studio-body', 35),
    'pet-aurora-coat': ('pet:studio-mutation', 50),
    'ship-nebula-hull': ('ship:finish', 15),
    'ship-solar-hull': ('ship:finish', 30),
    'ship-comet-trail': ('ship:trail', 20),
    'ship-aurora-trail': ('ship:trail', 40),
    'explorer-face-warm': ('character:face', 0),
    'explorer-face-deep': ('character:face', 0),
    'explorer-face-mint': ('character:face', 0),
    'explorer-hair-short': ('character:hair', 0),
    'explorer-hair-curly': ('character:hair', 0),
    'explorer-hair-ponytail': ('character:hair', 0),
    'explorer-eyes-happy': ('character:eyes', 0),
    'explorer-eyes-starry': ('character:eyes', 0),
    'explorer-suit-rose': ('character:color', 0),
    'explorer-suit-violet': ('character:color', 0),
}
PET_SHOP_ITEMS = {
    'pixel-pup': ('pet', 3),
    'mochi-mooncat': ('pet', 6),
    'orbit-otter': ('pet', 12),
    'nebula-axolotl': ('pet', 22),
}
PET_PLANET_COLORS = {'mint', 'sky', 'lavender', 'peach', 'gold'}
PET_PLANET_ACTION_COSTS = {'pat': 0, 'play': 0, 'treat': 2, 'toy': 4}
PET_STUDIO_SPECIES = {'cat', 'dog', 'lizard', 'rabbit', 'axolotl'}
PET_STUDIO_EYES = {'button', 'starry', 'sleepy', 'happy', 'googly'}
PET_STUDIO_NOSES = {'triangle', 'round', 'snout', 'heart'}
PET_STUDIO_MOUTHS = {'smile', 'cat3', 'blep', 'fang', 'surprised'}
PET_STUDIO_MORPHS = {'headScale', 'bodyChonk', 'earScale', 'tailScale', 'eyeScale'}
PET_STUDIO_GEAR = {
    'hat': {'rookie-cap', 'orbit-helmet', 'cosmic-crown', 'pet-sprout-leaf', 'pet-top-hat', 'pet-wizard-hat'},
    'eyes': {'sun-spex', 'pet-star-visor', 'pet-rainbow-visor'},
    'body': {'pocket-jetpack', 'pet-cozy-scarf', 'pet-adventurer-vest', 'pet-cape', 'pet-astronaut-pack'},
    'mutation': {'starlight-glow', 'crystal-skin', 'pet-golden-coat', 'pet-galaxy-pattern', 'pet-aurora-coat'},
}
PET_STUDIO_SECTIONS = {'Section 1', 'Section 2', 'Section 3'}
PET_MEADOW_GEMS = {'sunrise', 'clover', 'pond', 'gazebo', 'hill', 'trail'}
QUEST_TOPIC_COIN_REWARDS = {
    f'{unit}_{topic}': (10, 12, 15)[topic - 1]
    for unit in range(1, 11)
    for topic in range(1, 4)
}
LEADERBOARD_GAMES = {
    'math-practice': 'Math Practice',
    'math-blast': 'Math Blast',
    'math-race': 'Math Race',
    'math-memory': 'Math Memory',
    'word-match': 'Word Match',
    'sentence-fixer': 'Sentence Fixer',
    'context-clues': 'Context Clues',
    'verb-detective': 'Verb Detective',
    'fraction-master': 'Fraction Master',
    'decimal-master': 'Decimal Master',
    'exponent-power': 'Exponent Power',
    'exponent-world': 'Exponent World',
    'exponent-rules': 'Exponent Rules',
    'expression-comparison': 'Expression Comparison',
    'area-explorer': 'Area Explorer',
    'coordinate-navigator': 'Coordinate Navigator',
    'ratio-river': 'Ratio River',
    'vault-solver': 'Vault Solver',
    'obstacle-course': 'Math Obstacle Course',
    'snake-arcade': 'Snake Arcade',
    'tetris': 'Tetris',
    'pong-arcade': 'Pong Arcade',
    'pinball-arcade': 'Pinball Arcade',
    'dino-arcade': 'Dino Arcade',
    'natural-selection-planet': 'Beetle Natural Selection',
    'moth-camouflage': 'Moth Camouflage',
    'earth-science-planet': 'Earth Science Stations',
    'orientation': 'Orientation Sun',
    'planet-hub': 'Curriculum Planet Hub',
    'plot-points': 'Plot Points',
    'town-planner': 'Town Planner',
    'd20': 'D20 Dice Challenge',
    'baking-club': 'Baking Club',
    'grand-finale': 'Grand Finale',
    'pet-land': 'Pet Land',
    'solar-system': 'Solar System Explorer',
    'solar-system-study': 'Solar System Study',
    'percentage-quest': 'Percentage Quest',
    'decimal-life': 'Decimal Life',
    'math-adventure': 'Choose Your Own Math Adventure',
    'ela-planet': 'ELA Planet',
    'baking-club-planet': 'Baking Club',
    'grand-finale-planet': 'Grand Finale',
    'game-planet': 'Game Planet',
    'chess-planet': 'Chess Planet',
    'starlight-maze': 'Starlight Maze',
    'golden-algebra': 'Golden Algebra',
    'fable-quest': 'Fable Quest',
    'galactic-animal-rescue': 'Galactic Animal Rescue',
    'star-bridge': 'Star-Bridge Builder',
    'cosmic-defense': 'Cosmic Defense',
    'planet-six-mission': 'Planet 6 Practice Missions',
    'pet-star-hunt': 'Pet Planet Star Hunt',
    'pet-meadow-dash': 'Pet Planet Meadow Dash',
    'pet-toy-hunt': 'Pet Planet Toy Hunt',
    'pet-follow-paw': 'Pet Planet Follow the Paw',
    'pet-trick-training': 'Companion Trick Training',
    'final-boss': 'Final Boss',
}
GAME_COIN_REWARDS = {game: DAILY_GAME_COIN_BONUS for game in LEADERBOARD_GAMES}
GAME_COIN_REWARDS.update({
    'starlight-maze': 7, 'golden-algebra': 10, 'fable-quest': 10,
    'galactic-animal-rescue': 10, 'star-bridge': 8, 'planet-six-mission': 6,
    'pet-star-hunt': 7, 'pet-meadow-dash': 8, 'pet-toy-hunt': 5,
    'pet-follow-paw': 6, 'pet-trick-training': 5, 'final-boss': 25,
})
PRIZE_GEAR = {
    'pet-sprout-leaf': 'Sprout Leaf',
    'pet-star-visor': 'Star Visor',
    'pet-cozy-scarf': 'Cozy Scarf',
    'pet-top-hat': 'Top Hat',
}
LEADERBOARD_TRACKED_GAMES = {
    'math-blast', 'math-race', 'word-match', 'sentence-fixer',
    'math-memory',
    'context-clues', 'verb-detective', 'fraction-master', 'decimal-master',
    'exponent-power', 'exponent-world', 'exponent-rules',
    'expression-comparison', 'area-explorer', 'coordinate-navigator',
    'ratio-river', 'vault-solver', 'obstacle-course', 'snake-arcade',
    'tetris', 'pong-arcade', 'pinball-arcade', 'dino-arcade',
    'natural-selection-planet', 'moth-camouflage', 'earth-science-planet',
    'orientation', 'percentage-quest', 'planet-hub', 'plot-points', 'town-planner', 'd20',
    'baking-club', 'grand-finale', 'game-planet', 'decimal-life',
    'math-adventure', 'math-practice', 'chess-planet', 'starlight-maze', 'golden-algebra',
    'fable-quest', 'galactic-animal-rescue', 'star-bridge', 'cosmic-defense',
    'planet-six-mission', 'pet-planet', 'final-boss',
}

# Most automatic completions are browser-submitted, not independently verified.
# Activities without a natural ending have a concrete session goal.
BOSS_UNLOCK_PERCENT = 70
BOSS_STANDALONE_GAMES = [
    ('math-practice', '/math-practice', 'Answer 10 questions correctly in one session.'),
    ('math-blast', '/math-blast', 'Reach 100 points in one run.'),
    ('math-race', '/math-race', 'Answer 10 questions correctly in one race.'),
    ('math-memory', '/math-memory', 'Match every pair in a game.'),
    ('word-match', '/word-match', 'Answer 10 matches correctly in one session.'),
    ('sentence-fixer', '/sentence-fixer', 'Correct 10 sentences in one session.'),
    ('context-clues', '/context-clues', 'Answer 10 questions correctly in one session.'),
    ('verb-detective', '/verb-detective', 'Answer 10 questions correctly in one session.'),
    ('fraction-master', '/fraction-master', 'Answer every question in a level correctly.'),
    ('decimal-master', '/decimal-master', 'Answer 10 questions correctly in one session.'),
    ('exponent-power', '/exponent-power', 'Answer 10 questions correctly in one session.'),
    ('exponent-world', '/exponent-world', 'Answer 10 questions correctly in one session.'),
    ('exponent-rules', '/exponent-rules', 'Answer 10 questions correctly in one session.'),
    ('expression-comparison', '/expression-comparison', 'Answer 10 questions correctly in one session.'),
    ('area-explorer', '/area-explorer', 'Answer every question in a level correctly.'),
    ('coordinate-navigator', '/coordinate-navigator', 'Secure five targets in one run.'),
    ('ratio-river', '/ratio-river', 'Complete a crossing.'),
    ('vault-solver', '/vault-solver', 'Unlock the vault.'),
    ('obstacle-course', '/obstacle-course', 'Finish the obstacle course.'),
    ('snake-arcade', '/snake-arcade', 'Reach 50 points in one run.'),
    ('tetris', '/tetris', 'Clear 5 lines in one run.'),
    ('pong-arcade', '/pong-arcade', 'Win a match.'),
    ('pinball-arcade', '/pinball-arcade', 'Score 1,000 points in one run.'),
    ('dino-arcade', '/dino-arcade', 'Score 100 points in one run.'),
    ('natural-selection-planet', '/natural-selection-planet', 'Collect 10 beetles in one timed hunt.'),
    ('moth-camouflage', '/moth-camouflage', 'Collect 10 moths in one timed hunt.'),
    ('orientation', '/orientation', 'Score at least 8 out of 10 on the navigation quiz.'),
    ('percentage-quest', '/percentage_quest', 'Win a battle.'),
    ('decimal-life', '/decimal-life', 'Finish a life journey.'),
    ('math-adventure', '/math_adventure', 'Complete an adventure.'),
    ('chess-planet', '/chess-planet', 'Win a game of chess.'),
    ('starlight-maze', '/starlight-maze', 'Clear a maze.'),
    ('golden-algebra', '/golden-algebra', 'Complete the escape mission.'),
    ('fable-quest', '/fable-quest', 'Win an encounter.'),
    ('galactic-animal-rescue', '/galactic-animal-rescue', 'Complete the rescue mission.'),
    ('star-bridge', '/star-bridge-puzzle-quest.html', 'Complete all three levels.'),
    ('pet-star-hunt', '/pet-planet-meadow-builder.html', 'Complete Star Hunt.'),
    ('pet-meadow-dash', '/pet-planet-meadow-builder.html', 'Complete Meadow Dash.'),
    ('pet-toy-hunt', '/pet-planet', 'Complete Toy Hunt.'),
    ('pet-follow-paw', '/pet-planet', 'Complete Follow the Paw.'),
    ('pet-trick-training', '/pet-planet', 'Complete the trick routine.'),
]
BOSS_AUTOMATIC_GAMES = {
    'math-practice', 'math-memory', 'math-blast', 'math-race', 'expression-comparison',
    'fraction-master', 'area-explorer', 'exponent-world', 'exponent-power',
    'exponent-rules', 'decimal-master',
    'golden-algebra', 'galactic-animal-rescue', 'percentage-quest',
    'math-adventure', 'decimal-life', 'star-bridge', 'pet-toy-hunt',
    'pet-follow-paw', 'pet-trick-training', 'pet-star-hunt', 'pet-meadow-dash',
    'fable-quest', 'starlight-maze', 'chess-planet',
    'word-match', 'sentence-fixer', 'context-clues', 'verb-detective',
    'coordinate-navigator', 'ratio-river', 'vault-solver', 'obstacle-course',
    'natural-selection-planet', 'moth-camouflage', 'orientation',
    'snake-arcade', 'tetris', 'pong-arcade',
}
BOSS_GAMES = {
    key: {
        'name': LEADERBOARD_GAMES[key], 'url': url, 'goal': goal,
        'group': 'Website games', 'automatic': key in BOSS_AUTOMATIC_GAMES,
    }
    for key, url, goal in BOSS_STANDALONE_GAMES
    if key in BOSS_AUTOMATIC_GAMES
}
for _planet in list(range(1, 11)) + [26]:
    _label = ('Semester 1 Planet 6' if _planet == 26 else
              f'Semester 1 Planet {_planet}' if _planet <= 5 else
              f'Semester 2 Planet {_planet - 5}')
    _url = '/semester-1/planet-6' if _planet == 26 else f'/quest-map/planet/{_planet}'
    for _station in range(1, 12 if _planet == 3 else 11):
        BOSS_GAMES[f'station-{_planet}-{_station}'] = {
            'name': f'{_label}, Station {_station}', 'url': _url,
            'goal': 'Complete this station’s full activity or checkpoint streak.',
            'group': _label, 'automatic': True,
        }
for _station in range(1, 8):
    BOSS_GAMES[f'planet-six-mission-{_station}'] = {
        'name': f'Planet 6 Practice Mission {_station}',
        'url': f'/semester-1/planet-6/mission/{_station}',
        'goal': 'Complete all four practice questions.',
        'group': 'Semester 1 Planet 6 Missions', 'automatic': True,
    }
for _station in range(1, 11):
    BOSS_GAMES[f'earth-science-{_station}'] = {
        'name': f'Earth Science Station {_station}', 'url': '/earth-science-planet',
        'goal': 'Complete the station’s checkpoint streak.',
        'group': 'Earth Science Stations', 'automatic': True,
    }
BOSS_GAMES['station-2-9']['goal'] = 'Answer every problem in a Fraction Master level correctly.'
BOSS_GAMES['station-4-9']['goal'] = 'Unlock a full sector in Vault Solver.'

CHATBOT_FAQ = {
    'hi': "Hi! I'm your Math Bot! I'm here to help with games on this website, Canvas navigation, and simple learning questions. I can give hints and directions, but you should still do the thinking. Keep personal information private. What do you need help with today?",
    'hello': "Hi! I'm your Math Bot! I'm here to help with games on this website, Canvas navigation, and simple learning questions. I can give hints and directions, but you should still do the thinking. Keep personal information private. What do you need help with today?",
    'hey': "Hi! I'm your Math Bot! I'm here to help with games on this website, Canvas navigation, and simple learning questions. I can give hints and directions, but you should still do the thinking. Keep personal information private. What do you need help with today?",
    'missing class': 'Click Courses > All Courses and click the Star next to your class to see it on your Dashboard.',
    'find class': 'Click Courses > All Courses and click the Star next to your class to see it on your Dashboard.',
    'where is my work': 'Always look in the Modules tab for your weekly assignments.',
    'finding work': 'Always look in the Modules tab for your weekly assignments.',
    'module': 'Always look in the Modules tab for your weekly assignments.',
    'engageli': "Go to your Canvas Calendar. Click the event for today's date to find your Engageli link. If the calendar is empty, make sure your classes are checked on the right side of the screen!",
    'live class': "Go to your Canvas Calendar. Click the event for today's date to find your Engageli link. If the calendar is empty, make sure your classes are checked on the right side of the screen!",
    'meeting': "Go to your Canvas Calendar. Click the event for today's date to find your Engageli link. If the calendar is empty, make sure your classes are checked on the right side of the screen!",
    'link': "Go to your Canvas Calendar. Click the event for today's date to find your Engageli link. If the calendar is empty, make sure your classes are checked on the right side of the screen!",
    'join': "Go to your Canvas Calendar. Click the event for today's date to find your Engageli link. If the calendar is empty, make sure your classes are checked on the right side of the screen!",
    'online class': "Go to your Canvas Calendar. Click the event for today's date to find your Engageli link. If the calendar is empty, make sure your classes are checked on the right side of the screen!",
    'empty calendar': 'Check the boxes next to your class names on the right side of the Calendar screen to make them appear.',
    'not load': "1. Refresh the page. 2. Use Google Chrome. 3. Try an Incognito Window. 4. Message your teacher in the Canvas Inbox if you still can't get in.",
    'broken': "1. Refresh the page. 2. Use Google Chrome. 3. Try an Incognito Window. 4. Message your teacher in the Canvas Inbox if you still can't get in.",
    "can't get into class": "1. Refresh the page. 2. Use Google Chrome. 3. Try an Incognito Window. 4. Message your teacher in the Canvas Inbox if you still can't get in.",
    'loading forever': "1. Refresh the page. 2. Use Google Chrome. 3. Try an Incognito Window. 4. Message your teacher in the Canvas Inbox if you still can't get in.",
    'technical difficulties': 'Call Stride Tech Support at 866-512-2273 or visit help.k12.com. They are open 7 days a week!',
    'late': "Check the assignment details in Canvas for the due date and submission status. Late-work rules can vary, so ask Mrs. McAllister if you are unsure.",
    'due date': "Check the assignment details in Canvas for the due date and submission status. Late-work rules can vary, so ask Mrs. McAllister if you are unsure.",
    '2 weeks': "Check the assignment details in Canvas for the due date and submission status. Late-work rules can vary, so ask Mrs. McAllister if you are unsure.",
    'turn in': "Click the big Submit Assignment button at the top right. Select your file and click Submit again. Look for the confetti!",
    'submit': "Click the big Submit Assignment button at the top right. Select your file and click Submit again. Look for the confetti!",
    'upload': "Click the big Submit Assignment button at the top right. Select your file and click Submit again. Look for the confetti!",
    'hand in': "Click the big Submit Assignment button at the top right. Select your file and click Submit again. Look for the confetti!",
    'grades': "Click View Grades on your Dashboard, or the Grades tab inside a course. You can even type in 'What-If' scores to see how a grade might change!",
    'how am i doing': "Click View Grades on your Dashboard, or the Grades tab inside a course. You can even type in 'What-If' scores to see how a grade might change!",
    'score': "Click View Grades on your Dashboard, or the Grades tab inside a course. You can even type in 'What-If' scores to see how a grade might change!",
    'report card': "Click View Grades on your Dashboard, or the Grades tab inside a course. You can even type in 'What-If' scores to see how a grade might change!",
    'am i failing': "Click View Grades on your Dashboard, or the Grades tab inside a course. You can even type in 'What-If' scores to see how a grade might change!",
    'star360': "Go to Resources > ClassLink > Renaissance (the big 'R' app). You will take this reading and math test at the beginning, middle, and end of the year.",
    'renaissance': "Go to Resources > ClassLink > Renaissance (the big 'R' app). You will take this reading and math test at the beginning, middle, and end of the year.",
    'testing': "Go to Resources > ClassLink > Renaissance (the big 'R' app). You will take this reading and math test at the beginning, middle, and end of the year.",
    'reading test': "Go to Resources > ClassLink > Renaissance (the big 'R' app). You will take this reading and math test at the beginning, middle, and end of the year.",
    'math test': "Go to Resources > ClassLink > Renaissance (the big 'R' app). You will take this reading and math test at the beginning, middle, and end of the year.",
    'id': 'Click Account > Profile for your ID number. Click Account > Settings to see your school email address on the right side.',
    'student number': 'Click Account > Profile for your ID number. Click Account > Settings to see your school email address on the right side.',
    'email': 'Click Account > Profile for your ID number. Click Account > Settings to see your school email address on the right side.',
    'username': 'Click Account > Profile for your ID number. Click Account > Settings to see your school email address on the right side.',
    'newsletter': 'Check Canvas or ask Mrs. McAllister for the current newsletter and school updates.',
    'contact': 'You can email Jmcallister@onlineoregon.org or use the Inbox icon on the left side of Canvas to send a message.',
    'talk to my teacher': "It sounds like you need a human expert. Since I'm just an AI, I might not have the exact answer you need. Here is how to reach Mrs. McAllister: Email Jmcallister@onlineoregon.org or click the Canvas Inbox.",
    "i'm confused": "It sounds like you need a human expert. Since I'm just an AI, I might not have the exact answer you need. Here is how to reach Mrs. McAllister: Email Jmcallister@onlineoregon.org or click the Canvas Inbox.",
    'tech support': 'Call Stride Tech Support at 866-512-2273 or visit help.k12.com. They are open 7 days a week!',
    'help desk': 'Call Stride Tech Support at 866-512-2273 or visit help.k12.com. They are open 7 days a week!',
    'phone number': 'Call Stride Tech Support at 866-512-2273 or visit help.k12.com. They are open 7 days a week!',
    'break': 'Check your current school calendar in Canvas for upcoming days off. Ask Mrs. McAllister if the dates are unclear.',
    'holiday': 'Check your current school calendar in Canvas for upcoming days off. Ask Mrs. McAllister if the dates are unclear.',
    'no school': 'Check your current school calendar in Canvas for upcoming days off. Ask Mrs. McAllister if the dates are unclear.',
    'spring break': 'Check your current school calendar in Canvas for upcoming days off. Ask Mrs. McAllister if the dates are unclear.',
    'easter': 'Check your current school calendar in Canvas for upcoming days off. Ask Mrs. McAllister if the dates are unclear.',
    'when is school over': 'Check your current school calendar in Canvas for the last day of school. Ask Mrs. McAllister if the dates are unclear.',
    'last day': 'Check your current school calendar in Canvas for the last day of school. Ask Mrs. McAllister if the dates are unclear.',
    'days off': 'Check your current school calendar in Canvas for upcoming days off. Ask Mrs. McAllister if the dates are unclear.',
    'canvas down': "Sometimes Canvas has a hiccup. Wait 5 minutes and try again. Make sure your Wi-Fi is still connected. Use this time to read your school book or practice math facts offline!",
    'pacing': "Try to finish at least one lesson in each subject every day. Look at the To-Do list on your Dashboard. It's better to do one lesson correctly than three lessons too fast.",
    'done for the day': 'Did you submit all your assignments and see the confetti? Did you check Canvas Inbox? Is your laptop plugged in? Great job. See you at the next Engageli session!',
    'address': 'Privacy check: keep your personal info safe. Never share private details with an AI or on a public site.',
    'phone': 'Privacy check: keep your personal info safe. Never share private details with an AI or on a public site.',
    'street': 'Privacy check: keep your personal info safe. Never share private details with an AI or on a public site.',
    'password': 'Privacy check: keep your personal info safe. Never share private details with an AI or on a public site.',
    'calculate': "I can help with steps and hints, but you should double-check the final answer and show your work.",
    'plus': "I can help with steps and hints, but you should double-check the final answer and show your work.",
    'equals': "I can help with steps and hints, but you should double-check the final answer and show your work.",
    'math help': "I can help with steps and hints, but you should double-check the final answer and show your work.",
    'math adventure': "Choose Your Own Math Adventure is a neighborhood block-party story where students solve real-life math problems and choose their route.",
    'adventure map': "Choose Your Own Math Adventure is a neighborhood block-party story where students solve real-life math problems and choose their route.",
    'pet planet': "From the Quest Map, fly to Pet Planet and land there. Sign in to meet pets, adopt a companion, or select a meadow pet and play Toy Hunt or Follow the Paw in the Pet Playground.",
    'golden algebra': "On the Quest Map, visit Golden Algebra Planet for an escape room. Translate and simplify the clues to open the vault; use lowercase x and no spaces in your codes.",
    'football': "Absolute Value Football is on the Quest Map at Unit 3, Bathhouse Battle. Open Station 11 using the circular football button to play.",
    'planet polus': "On the Quest Map, land on Planet Polus to create a space explorer or use the classroom meeting picker. The roster stays in this browser on this device.",
    'emergency meeting': "On Planet Polus, choose Teacher: Meeting, select a section, and call an emergency meeting. Its roster stays in this browser on this device.",
    'quest map': "The Quest Map is the space flight map. Fly close to a planet and use Enter or the landing button to visit; on mobile, hold the on-screen flight controls.",
    'grand finale': "The Grand Finale is our 3-day end-of-year math celebration! It features interactive slides, quick-fire challenges, Blooket Gold Quest, Gimkit Lava Rising, Coordinate BINGO, and teacher trivia. Use the navigation buttons to jump to Day 1, 2, or 3!",
    'finale': "The Grand Finale is our 3-day end-of-year math celebration! It features interactive slides, quick-fire challenges, Blooket Gold Quest, Gimkit Lava Rising, Coordinate BINGO, and teacher trivia. Use the navigation buttons to jump to Day 1, 2, or 3!",
    'help': "I can help with website games, Canvas questions, assignment steps, grades, class links, school tools, and simple math or ELA hints."
}

CHATBOT_EXACT_FAQ_KEYS = {
    'hi', 'hello', 'hey', 'help', 'link', 'join', 'meeting', 'module', 'score',
    'testing', 'submit', 'email', 'id', 'username', 'contact', 'newsletter',
    'late', 'break', 'holiday', 'calculate', 'plus', 'equals', 'math help', 'finale',
}

CHATBOT_SYSTEM_PROMPT = """
You are the student helper chatbot for Mrs. McAllister's learning website.

Audience and tone:
- Write for students in simple, encouraging language.
- Answer the student's actual question first, in clear, complete sentences.
- Usually use 2 to 5 sentences. For instructions, use short numbered steps on separate lines.
- Write plain text without Markdown formatting. Give one useful next step or example rather than a generic reminder.
- You can talk about anything the student wants to talk about, including telling jokes, sharing fun facts, and having general conversations.

Behavior rules:
- Give hints, steps, and explanations instead of only final answers when a student asks for academic help.
- If the student asks about this site or school routines, use known information only when it fits their question. Do not invent directions, dates, or policies.
- If you are uncertain about a school policy or a site-specific fact, say so briefly and suggest asking Mrs. McAllister or tech support.
- Never ask for or encourage sharing personal, private, or account information.
- If a student shares private information, remind them to keep it private.
- Do not help with harmful, unsafe, or adult topics. Redirect back to learning or safe fun topics.

Known teacher/site facts:
{faq_context}
""".strip()


def get_faq_context():
    """Return FAQ content as grounding text for Gemini."""
    return '\n'.join(f'- {key}: {value}' for key, value in CHATBOT_FAQ.items())


def get_faq_response(user_message):
    """Return a deterministic FAQ response for obvious site questions."""
    normalized_message = user_message.lower()
    for key in sorted(CHATBOT_FAQ.keys(), key=len, reverse=True):
        if key in CHATBOT_EXACT_FAQ_KEYS and normalized_message.strip(' \t\r\n?!.,') != key:
            continue
        pattern = rf'(?<!\w){re.escape(key)}(?!\w)'
        if re.search(pattern, normalized_message):
            return CHATBOT_FAQ[key]
    return None


def get_chatbot_history():
    """Fetch recent chatbot history from the session."""
    history = session.get('chatbot_history', [])
    if not isinstance(history, list):
        return []
    return history[-CHATBOT_HISTORY_LIMIT:]


def save_chatbot_history(history):
    """Persist a capped chatbot history in the session."""
    session['chatbot_history'] = history[-CHATBOT_HISTORY_LIMIT:]


class ChatbotIncompleteReply(RuntimeError):
    """The provider stopped before completing the response."""


def generate_gemini_reply(user_message, page_path, history, faq_reply=None):
    """Call Gemini to generate a student-safe chatbot reply."""
    api_key = os.environ.get('GEMINI_API_KEY', 'AIzaSyCBrwvmjM0k_UGco8UFq7RS0_fVOr-3ofQ')
    if not api_key:
        raise RuntimeError('GEMINI_API_KEY is not configured.')

    contents = []
    for item in history[-CHATBOT_HISTORY_LIMIT:]:
        role = item.get('role')
        text = item.get('text', '').strip()
        if role not in {'user', 'model'} or not text:
            continue
        contents.append({'role': role, 'parts': [{'text': text}]})

    user_prompt = (
        f'Current page: {page_path or "/"}\n'
        f'Student message: {user_message}\n'
    )
    if faq_reply:
        user_prompt += (
            f'Known scripted answer for this topic: {faq_reply}\n'
            'If that scripted answer directly fits the question, use it or lightly rephrase it. '
            'If the student needs more than that, answer naturally using the same facts.\n'
        )
    user_prompt += (
        '\nAnswer as the website helper. If the student needs site-specific help, use the known facts. '
        'If they are asking for math or ELA help, give short coaching and do not overwhelm them. '
        'If they ask for a joke or general conversation, feel free to respond!'
    )
    contents.append({'role': 'user', 'parts': [{'text': user_prompt}]})

    payload = {
        'system_instruction': {
            'parts': [{
                'text': CHATBOT_SYSTEM_PROMPT.format(faq_context=get_faq_context())
            }]
        },
        'contents': contents,
        'generationConfig': {
            'temperature': 0.4,
            'maxOutputTokens': 2048,
            'topP': 0.9,
            'topK': 20
        }
    }

    http_request = urllib_request.Request(
        GEMINI_API_URL.format(api_key=api_key),
        data=json.dumps(payload).encode('utf-8'),
        headers={'Content-Type': 'application/json'},
        method='POST'
    )

    try:
        with urllib_request.urlopen(http_request, timeout=15) as response:
            result = json.loads(response.read().decode('utf-8'))
    except error.HTTPError as exc:
        error_body = exc.read().decode('utf-8', errors='ignore')
        raise RuntimeError(f'Gemini request failed: {exc.code} {error_body}') from exc
    except error.URLError as exc:
        raise RuntimeError(f'Gemini request failed: {exc.reason}') from exc

    candidates = result.get('candidates', [])
    if not candidates:
        raise RuntimeError('Gemini returned no candidates.')

    candidate = candidates[0]
    if candidate.get('finishReason') == 'MAX_TOKENS':
        raise ChatbotIncompleteReply('Gemini response reached the output limit.')
    if candidate.get('finishReason') not in (None, 'STOP'):
        raise RuntimeError('Gemini did not complete the response.')
    parts = candidate.get('content', {}).get('parts', [])
    answer = '\n'.join(
        part.get('text', '').strip()
        for part in parts if part.get('text') and not part.get('thought')
    ).strip()
    if not answer:
        raise RuntimeError('Gemini returned an empty answer.')
    return answer

@app.context_processor
def inject_current_year():
    """Inject current year into all templates as `current_year`."""
    return {'current_year': datetime.now().year}


@app.context_processor
def inject_account_navigation():
    """Provide account links and the session-bound form token to templates."""
    account_name = session.get('account_name')
    if account_name:
        display_name = student_display_name(account_name)
        if display_name != account_name:
            session['account_name'] = display_name
        account_name = display_name
    return_to = (
        safe_account_return_to(request.args.get('next'))
        if request.endpoint in {'account_login', 'account_register'}
        else safe_account_return_to(request.full_path.rstrip('?'))
    )
    return {
        'current_account_name': account_name,
        'account_return_to': return_to,
        'csrf_token': issue_csrf_token(),
        'teacher_access': is_teacher_account(),
    }


def student_display_name(name):
    """Keep the first name and abbreviate all subsequent name components."""
    if not isinstance(name, str) or '@' in name:
        return 'Learner'
    parts = re.findall(r"[^\W_]+(?:['’][^\W_]+)*", name, flags=re.UNICODE)
    if not parts:
        return 'Learner'
    return parts[0] + ''.join(f' {part[0].upper()}.' for part in parts[1:])


@app.after_request
def inject_game_leaderboard_tracker(response):
    """Load the account-bound score tracker on game pages, including standalone templates."""
    if (
        not session.get('account_id')
        or response.mimetype != 'text/html'
        or response.direct_passthrough
        or response.status_code != 200
    ):
        return response
    game_key = request.path.strip('/').replace('/', '-')
    if game_key in {'percentage_quest', 'math_adventure'}:
        game_key = game_key.replace('_', '-')
    elif game_key == 'grand-finale-planet':
        game_key = 'grand-finale'
    elif game_key.startswith('quest-map-planet-'):
        game_key = 'planet-hub'
    elif game_key.startswith('semester-1-planet-6-mission-'):
        game_key = 'planet-six-mission'
    elif game_key == 'semester-1-planet-6':
        game_key = 'planet-hub'
    elif game_key == 'star-bridge-puzzle-quest.html':
        game_key = 'star-bridge'
    elif game_key == 'cosmic-defense.html':
        game_key = 'cosmic-defense'
    elif game_key == 'pet-planet-meadow-builder.html':
        game_key = 'pet-planet'
    elif game_key == 'final-boss-arena':
        game_key = 'final-boss'
    if game_key not in LEADERBOARD_TRACKED_GAMES:
        return response

    config = json.dumps(
        {'gameKey': game_key, 'csrfToken': issue_csrf_token(),
         'rewardGames': list(GAME_COIN_REWARDS)}
    ).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')
    tracking_script = (
        '<script>window.learningAccountContext = ' + config + ';</script>'
        '<script src="' + url_for('static', filename='js/leaderboard_tracking.js') + '"></script>'
    )
    html = response.get_data(as_text=True)
    closing_body = html.rfind('</body>')
    if closing_body >= 0:
        html = html[:closing_body] + tracking_script + html[closing_body:]
    else:
        html += tracking_script
    response.set_data(html)
    return response

# Difficulty progression settings. 
easy_num = 4      # Number of consecutive easy questions to answer correctly to reach medium.
medium_num = 7    # Number of consecutive medium questions to answer correctly to reach hard.
hard_num = 5      # Number of hard questions to answer correctly to achieve victory.
num_rounded = 2   # Number of decimal places to round to.

def generate_question(difficulty='easy'):
    """Generate a math question based on difficulty level."""
    operations = ['+', '-', '*', '/']
    op = random.choice(operations)
    if difficulty == 'easy':
        num1 = random.randint(5, 10)
        num2 = random.randint(1, 5)
    elif difficulty == 'medium':
        num1 = random.randint(1, 100)
        num2 = random.randint(1, 50)
    elif difficulty == 'hard':
        num1 = random.randint(1, 1000)
        num2 = random.randint(1, 500)
    else:
        num1 = random.randint(5, 10)
        num2 = random.randint(1, 5)
    if op == '/':
        question = f"{num1} ÷ {num2}"
        answer = round(num1 / num2, num_rounded)
    elif op == '+':
        question = f"{num1} + {num2}"
        answer = round(num1 + num2, num_rounded)
    elif op == '-':
        question = f"{num1} - {num2}"
        answer = round(num1 - num2, num_rounded)
    elif op == '*':
        question = f"{num1} × {num2}"
        answer = round(num1 * num2, num_rounded)
    return question, answer

@app.route('/', methods=['GET'])
def home():
    """Redirect the landing page to the quest map."""
    return redirect(url_for('quest_map'))

@app.route('/math-games', methods=['GET'])
def math_games():
    """Math games selection page."""
    return render_template('math_games.html')

@app.route('/skill-assessment', methods=['GET'])
def skill_assessment():
    """Short adaptive placement quiz that seeds every math game's starting difficulty.

    The quiz itself runs client-side (see adaptive_difficulty.js), using the same
    IRT-style ability model the games use to adapt afterward; the resulting ability
    score is stored in localStorage so each game can read it as its starting point.
    """
    return render_template('skill_assessment.html')

@app.route('/ela-games', methods=['GET'])
def ela_games():
    """ELA games selection page."""
    return render_template('ela_games.html')


@app.route('/ela-planet', methods=['GET'])
def ela_planet():
    """ELA Planet destination with direct links to ELA games."""
    return render_template('ela_planet.html')

@app.route('/baking-club', methods=['GET'])
def baking_club():
    """Baking Club page."""
    return render_template('baking_club.html')


@app.route('/baking-club-planet', methods=['GET'])
def baking_club_planet():
    """Baking Club Planet destination."""
    return render_template('baking_club.html')

@app.route('/grand-finale', methods=['GET'])
def grand_finale():
    """6th Grade Math Grand Finale celebration slideshow."""
    return render_template('grand_finale.html')


@app.route('/grand-finale-planet', methods=['GET'])
def grand_finale_planet():
    """Grand Finale Planet destination."""
    return render_template('grand_finale.html')


@app.route('/game-planet', methods=['GET'])
def game_planet():
    """Arcade-themed Game Planet destination."""
    return render_template('game_planet.html')

@app.route('/starlight-maze')
def starlight_maze():
    """A space-themed maze chase arcade game."""
    return render_template('starlight_maze.html')

@app.route('/earth-science-planet', methods=['GET'])
def earth_science_planet():
    """Science Planet with Earth science stations and life-science games."""
    return render_template('earth_science_planet.html')

@app.route('/natural-selection-planet', methods=['GET'])
def natural_selection_planet():
    """Interactive beetle natural-selection game on the Science Planet."""
    return render_template('natural_selection_planet.html')

@app.route('/moth-camouflage', methods=['GET'])
def moth_camouflage():
    """Natural-selection game about peppered moth camouflage."""
    return render_template('moth_camouflage.html')

@app.route('/chess-planet', methods=['GET'])
def chess_planet():
    """Chess against the computer or an invited player."""
    return render_template('chess_planet.html')


@app.route('/api/chess/games', methods=['POST'])
def create_chess_game():
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    game_id = secrets.token_urlsafe(24)
    player_id = session.get('chess_player') or secrets.token_urlsafe(24)
    try:
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                ensure_chess_games_table(cur)
                cur.execute("DELETE FROM chess_games WHERE updated_at < NOW() - INTERVAL '7 days'")
                cur.execute(
                    "INSERT INTO chess_games (id, white_player) VALUES (%s, %s)",
                    (game_id, player_id),
                )
            conn.commit()
    except (psycopg2.Error, RuntimeError):
        app.logger.exception('Failed to create chess game.')
        return jsonify(error='Live chess is temporarily unavailable.'), 503
    session['chess_player'] = player_id
    return jsonify(id=game_id, color='w', moves=[], joined=False)


def ensure_chess_games_table(cur):
    cur.execute("""
        CREATE TABLE IF NOT EXISTS chess_games (
            id TEXT PRIMARY KEY,
            white_player TEXT NOT NULL,
            black_player TEXT,
            moves JSONB NOT NULL DEFAULT '[]'::jsonb,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)


@app.route('/api/chess/games/<game_id>', methods=['GET', 'POST'])
def chess_game(game_id):
    if not re.fullmatch(r'[A-Za-z0-9_-]{32}', game_id):
        abort(404)
    if request.method == 'POST' and not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    action = request.form.get('action') if request.method == 'POST' else None
    if request.method == 'POST' and action not in {'join', 'move'}:
        return jsonify(error='Invalid action.'), 400
    player_id = session.get('chess_player')
    try:
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                ensure_chess_games_table(cur)
                cur.execute(
                    "SELECT white_player, black_player, moves FROM chess_games "
                    "WHERE id = %s AND updated_at >= NOW() - INTERVAL '7 days' FOR UPDATE",
                    (game_id,),
                )
                row = cur.fetchone()
                if not row:
                    return jsonify(error='Game not found or expired.'), 404
                white, black, moves = row
                if action == 'join' and (not player_id or player_id not in (white, black)):
                    if black:
                        return jsonify(error='This game already has two players.'), 409
                    player_id = player_id or secrets.token_urlsafe(24)
                    black = player_id
                    cur.execute("UPDATE chess_games SET black_player = %s, updated_at = NOW() WHERE id = %s", (black, game_id))
                    session['chess_player'] = player_id
                color = 'w' if player_id and player_id == white else 'b' if player_id and player_id == black else None
                if not color:
                    return jsonify(error='Join this game to play.'), 403
                if action == 'move':
                    if not black:
                        return jsonify(error='Waiting for the other player.'), 409
                    position = chess.Board()
                    for previous in moves:
                        position.push_uci(previous)
                    if (position.is_game_over() or position.is_repetition(3)
                            or position.is_fifty_moves() or position.turn != (color == 'w')):
                        return jsonify(error='It is not your turn or the game is over.'), 409
                    try:
                        move = chess.Move.from_uci(request.form.get('move', ''))
                    except ValueError:
                        return jsonify(error='Invalid move.'), 400
                    if move not in position.legal_moves:
                        return jsonify(error='That move is not legal.'), 400
                    moves.append(move.uci())
                    cur.execute(
                        "UPDATE chess_games SET moves = %s::jsonb, updated_at = NOW() WHERE id = %s",
                        (json.dumps(moves), game_id),
                    )
            conn.commit()
    except (psycopg2.Error, RuntimeError):
        app.logger.exception('Failed to load chess game.')
        return jsonify(error='Live chess is temporarily unavailable.'), 503
    response = jsonify(id=game_id, color=color, moves=moves, joined=bool(black))
    response.headers['Cache-Control'] = 'no-store'
    return response

@app.route('/context-clues', methods=['GET'])
def context_clues():
    """Context Clues game page (infer word meanings)."""
    return render_template('context_clues.html')

@app.route('/sentence-fixer', methods=['GET'])
def sentence_fixer():
    """Sentence Fixer game page (capitalization and punctuation)."""
    return render_template('sentence_fixer.html')

@app.route('/word-match', methods=['GET'])
def word_match():
    """Word Match game page (synonyms/antonyms)."""
    return render_template('word_match.html')

@app.route('/math-blast', methods=['GET'])
def math_blast():
    """Math Blast game page."""
    return render_template('math_blast.html')

@app.route('/math-race', methods=['GET'])
def math_race():
    """Math Race game page."""
    return render_template('math_race.html')

@app.route('/math-memory', methods=['GET'])
def math_memory():
    """Math Memory game page."""
    return render_template('math_memory.html')


@app.route('/snake-arcade', methods=['GET'])
def snake_arcade():
    """Standalone Snake arcade game page."""
    return render_template('snake_arcade.html')


@app.route('/tetris', methods=['GET'])
def tetris_game():
    """Tetris game page."""
    return render_template('tetris.html')


@app.route('/pong-arcade', methods=['GET'])
def pong_arcade():
    """Standalone Pong arcade game page."""
    return render_template('pong_arcade.html')


@app.route('/dino-arcade', methods=['GET'])
def dino_arcade():
    """Standalone Dino runner arcade game page."""
    return render_template('dino_arcade.html')


@app.route('/pinball-arcade', methods=['GET'])
def pinball_arcade():
    """Standalone Pinball arcade game page."""
    return render_template('pinball_arcade.html')

@app.route('/decimal-master', methods=['GET'])
def decimal_master():
    """Decimal Master game page."""
    return render_template('decimal_master.html')

@app.route('/fraction-master', methods=['GET'])
def fraction_master():
    """Fraction Master game page."""
    return render_template('fraction_master.html')

@app.route('/plot-points', methods=['GET'])
def plot_points():
    """Plot Points (graphing) game page."""
    return render_template('plot_points.html')

@app.route('/exponent-power', methods=['GET'])
def exponent_power():
    """Exponent Power game page."""
    return render_template('exponent_power.html')

@app.route('/exponent-world', methods=['GET'])
def exponent_world():
    """Exponent World word problems game page."""
    return render_template('exponent_world.html')

@app.route('/exponent-rules', methods=['GET'])
def exponent_rules():
    """Exponent Rules game page for operations with exponents."""
    return render_template('exponent_rules.html')

@app.route('/about', methods=['GET'])
def about():
    """About page."""
    return render_template('about.html')

@app.route('/ask-chatbot', methods=['POST'])
def ask_chatbot():
    """Chatbot API backed by Gemini with a local FAQ fast path."""
    data = request.get_json()
    if not data or 'message' not in data:
        return jsonify({'error': 'No message provided'}), 400

    user_message = str(data['message']).strip()
    if not user_message:
        return jsonify({'error': 'Message cannot be empty'}), 400

    page_path = str(data.get('pagePath', '/')).strip() or '/'
    faq_reply = get_faq_response(user_message)

    history = get_chatbot_history()
    try:
        bot_reply = generate_gemini_reply(user_message, page_path, history, faq_reply=faq_reply)
        history.extend([
            {'role': 'user', 'text': user_message},
            {'role': 'model', 'text': bot_reply}
        ])
        save_chatbot_history(history)
        return jsonify({'answer': bot_reply, 'source': 'gemini'})
    except ChatbotIncompleteReply:
        app.logger.warning('Chatbot response was cut off at the output limit.')
        return jsonify({
            'answer': 'My reply was cut off. Please ask a shorter question or ask about one step at a time.',
            'source': 'incomplete'
        })
    except (RuntimeError, ValueError, TypeError, KeyError, OSError) as exc:
        app.logger.warning('Chatbot provider request failed (%s).', type(exc).__name__)
        if faq_reply:
            history.extend([
                {'role': 'user', 'text': user_message},
                {'role': 'model', 'text': faq_reply}
            ])
            save_chatbot_history(history)
            return jsonify({'answer': faq_reply, 'source': 'faq-fallback'})
        fallback_reply = (
            "I couldn't connect to the helper right now. Please try again in a moment. "
            "For school questions, you can also ask Mrs. McAllister."
        )
        return jsonify({'answer': fallback_reply, 'source': 'fallback'})


@app.route('/d20', methods=['GET'])
def d20():
    """A simple page showing a 20-sided (D20) dice."""
    return render_template('d20.html')

def _progress_snapshot(ability, difficulty, hard_victories):
    """Translate the ability score into the streak-style progress numbers the UI expects
    (so the existing progress bars/templates work unchanged), while the underlying
    difficulty selection is driven by the adaptive ability estimate."""
    order = ('easy', 'medium', 'hard')
    idx_current = order.index(difficulty)
    totals = {'easy': easy_num, 'medium': medium_num}
    streaks = {'easy': 0, 'medium': 0, 'hard': hard_victories}
    for i, tier in enumerate(('easy', 'medium')):
        if i < idx_current:
            streaks[tier] = totals[tier]
        elif i == idx_current:
            streaks[tier] = round(adaptive.tier_progress(ability, tier) * totals[tier])

    if difficulty == 'easy':
        questions_left = max(0, easy_num - streaks['easy'])
        next_level = 'medium'
    elif difficulty == 'medium':
        questions_left = max(0, medium_num - streaks['medium'])
        next_level = 'hard'
    else:
        questions_left = max(0, hard_num - hard_victories)
        next_level = 'victory'
    return streaks, questions_left, next_level


@app.route('/math-practice', methods=['GET', 'POST'])
def math_practice():
    """Main page for math practice. Difficulty is chosen by an online IRT-style adaptive
    engine (see adaptive_difficulty.py) that estimates the student's ability from
    correctness and response time, rather than a fixed correct-answers-in-a-row streak.
    Signed-in learners also have their attempts saved to their account."""
    progress_warning = None
    # Always reset session state on GET (refresh).
    if request.method == 'GET':
        session['hard_victories'] = 0
        # A skill-assessment result (?seed_ability=...) seeds the starting ability instead
        # of the default, so students don't have to re-earn their way up from easy.
        seed_ability = request.args.get('seed_ability', type=float)
        if seed_ability is not None:
            session['ability'] = max(adaptive.MIN_ABILITY, min(adaptive.MAX_ABILITY, seed_ability))
        elif session.get('account_id'):
            try:
                saved_ability = get_latest_account_ability(session['account_id'])
                session['ability'] = (
                    saved_ability if saved_ability is not None else adaptive.INITIAL_ABILITY
                )
            except Exception:
                app.logger.exception('Failed restoring learner Math Practice ability.')
                session['ability'] = adaptive.INITIAL_ABILITY
                progress_warning = 'Your saved Math Practice level could not be loaded right now.'
        else:
            session['ability'] = adaptive.INITIAL_ABILITY

    result = None
    ability = session.get('ability', adaptive.INITIAL_ABILITY)
    difficulty = adaptive.ability_to_tier(ability)
    session['difficulty'] = difficulty
    hard_victories = session.get('hard_victories', 0)
    streaks, questions_left, next_level = _progress_snapshot(ability, difficulty, hard_victories)

    if request.method == 'POST':
        if not valid_csrf_token(request.form.get('csrf_token', '')):
            abort(400, description='This form expired. Please refresh and try again.')
        answered_difficulty = difficulty
        user_answer = request.form.get('answer')
        correct_answer = session.get('current_answer')
        if correct_answer is None:
            abort(400, description='This question expired. Please load a new question.')
        try:
            user_answer_float = float(user_answer)
            correct_answer_float = float(correct_answer)
            is_correct = user_answer_float == correct_answer_float
            if is_correct:
                result = f"Correct! The correct answer was {correct_answer_float}"
                if difficulty == 'hard':
                    hard_victories += 1
            else:
                result = f"Incorrect. The correct answer was {correct_answer_float}"
        except (ValueError, TypeError):
            result = "Please enter a valid number."
            is_correct = False
            correct_answer_float = None

        # Update the ability estimate from this result (weighted by how long it took).
        response_seconds = time.time() - session.get('question_start_time', time.time())
        ability = adaptive.update_ability(ability, difficulty, is_correct, response_seconds)
        ability_peak = ability
        session['ability'] = ability
        new_difficulty = adaptive.ability_to_tier(ability)
        # Falling back out of hard means mastery wasn't sustained; don't carry over partial credit.
        if difficulty == 'hard' and new_difficulty != 'hard':
            hard_victories = 0
        difficulty = new_difficulty
        session['difficulty'] = difficulty
        session['hard_victories'] = hard_victories

        # Store previous question information before updating difficulty.
        current_question = session.get('current_question', '')
        session['previous_question'] = {
            'question': current_question,
            'user_answer': user_answer,
            'correct_answer': correct_answer_float,
            'was_correct': is_correct
        }

        # Victory condition: 5 hard questions answered correctly.
        victory = False
        if hard_victories >= hard_num:
            victory = True
            result = "Victory! You answered 5 hard questions correctly!"
            hard_victories = 0  # Reset for replay.
            ability = adaptive.INITIAL_ABILITY
            difficulty = 'easy'
            session['hard_victories'] = hard_victories
            session['ability'] = ability
            session['difficulty'] = difficulty

        if session.get('account_id'):
            account_id = session['account_id']
            try:
                save_account_math_attempt(
                    account_id,
                    answered_difficulty,
                    is_correct,
                    ability,
                    ability_peak,
                )
            except Exception:
                app.logger.exception('Failed saving learner Math Practice progress.')
                progress_warning = 'Your answer was processed, but this attempt could not be saved to your account.'

            if session.get('boss_math_account') != account_id or session.get('boss_math_tracking_version') != 2:
                session['boss_math_account'] = account_id
                session['boss_math_tracking_version'] = 2
                session['boss_math_correct'] = 0
                session['boss_math_reported'] = False
            if is_correct and not session.get('boss_math_reported'):
                session['boss_math_correct'] = min(10, session.get('boss_math_correct', 0) + 1)
                if session['boss_math_correct'] >= 10:
                    try:
                        record_boss_completion(account_id, 'math-practice')
                    except Exception:
                        app.logger.exception('Failed saving Math Practice boss progress.')
                        progress_warning = 'Your answer was processed, but some progress could not be saved to your account.'
                    else:
                        session['boss_math_reported'] = True

        streaks, questions_left, next_level = _progress_snapshot(ability, difficulty, hard_victories)
        question, answer = generate_question(difficulty)
        session['current_question'] = question
        session['current_answer'] = answer
        session['question_start_time'] = time.time()
        if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
            response_data = {
                'result': result,
                'question': question,
                'answer': answer,
                'difficulty': difficulty,
                'victory': victory,
                'questions_left': questions_left,
                'next_level': next_level,
                'streaks': streaks,
                'hard_victories': hard_victories,
                'ability': round(ability, 2)
            }
            if progress_warning:
                response_data['progress_warning'] = progress_warning
            # Add previous question info if available.
            if 'previous_question' in session:
                response_data['previous_question'] = session['previous_question']
            return jsonify(response_data)
        else:
            return render_template('math_practice.html', 
                                   question=question, 
                                   answer=answer, 
                                   result=result, 
                                   difficulty=difficulty,
                                   victory=victory,
                                   questions_left=questions_left,
                                   next_level=next_level,
                                   easy_num=easy_num,
                                   medium_num=medium_num,
                                   hard_num=hard_num,
                                   streaks=streaks,
                                   hard_victories=hard_victories,
                                   progress_warning=progress_warning)
    else:
        question, answer = generate_question(difficulty)
        session['current_question'] = question
        session['current_answer'] = answer
        session['question_start_time'] = time.time()
        return render_template('math_practice.html', 
                               question=question, 
                               answer=answer, 
                               result=result, 
                               difficulty=difficulty,
                               questions_left=questions_left,
                               next_level=next_level,
                               easy_num=easy_num,
                               medium_num=medium_num,
                               hard_num=hard_num,
                               streaks=streaks,
                               hard_victories=hard_victories,
                               progress_warning=progress_warning)

@app.route('/skip', methods=['POST'])
def skip():
    """Skip the current question. Skipping does not move the ability estimate, since no
    answer (correct or not) was actually observed."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    ability = session.get('ability', adaptive.INITIAL_ABILITY)
    difficulty = adaptive.ability_to_tier(ability)
    session['difficulty'] = difficulty
    hard_victories = session.get('hard_victories', 0)
    streaks, questions_left, next_level = _progress_snapshot(ability, difficulty, hard_victories)
    question, answer = generate_question(difficulty)
    session['current_question'] = question
    session['current_answer'] = answer
    session['question_start_time'] = time.time()
    return jsonify({
        'question': question,
        'answer': answer,
        'difficulty': difficulty,
        'questions_left': questions_left,
        'next_level': next_level,
        'streaks': streaks,
        'hard_victories': hard_victories,
        'ability': round(ability, 2)})

@app.route('/verb-detective')
def verb_detective():
    """Verb Detective ELA game page."""
    return render_template('verb_detective.html')

@app.route('/expression-comparison', methods=['GET'])
def expression_comparison():
    """Expression Comparison game page."""
    return render_template('expression_comparison.html')

@app.route('/decimal-life')
def decimal_life():
    """Turn-based life journey game with decimal money math."""
    return render_template('decimal_life.html')

@app.route('/math_adventure')
def math_adventure():
    """Choose-your-own real-life math adventure page."""
    return render_template('math_adventure.html')

@app.route('/galactic-animal-rescue')
def galactic_animal_rescue():
    """Planet 4 Station 8 - The Great Galactic Animal Rescue expression game."""
    return render_template('galactic_animal_rescue.html')

@app.route('/dnd-planet')
def dnd_planet():
    """Fantasy adventure and math game portal."""
    return render_template('dnd_planet.html')

# All ten 6th-grade curriculum destinations are available from the Quest Map.
ACTIVE_CURRICULUM_UNITS = set(range(1, 11))

@app.route('/orientation')
def orientation_planet():
    """Orientation Planet (Module 0) - Canvas/platform navigation check before Unit 1."""
    return render_template('orientation_planet.html')

@app.route('/quest-map')
def quest_map():
    """The Quest Map - comprehensive 6th grade math curriculum adventure."""
    boss_completed = None
    boss_required = math.ceil(len(BOSS_GAMES) * BOSS_UNLOCK_PERCENT / 100)
    boss_error = False
    if session.get('account_id'):
        try:
            completed, boss_required = boss_progress(session['account_id'])
            boss_completed = len(completed)
        except Exception:
            app.logger.exception('Failed to load final boss progress on the quest map.')
            boss_error = True
    return render_template(
        'quest_map.html', boss_completed=boss_completed,
        boss_required=boss_required, boss_error=boss_error,
    )

@app.route('/semester-1/planet-6')
def semester_one_planet_six():
    """Semester 1 equations and inequalities constellation."""
    return render_template('planet_hub.html', planet_id=26)

@app.route('/semester-1/planet-6/mission/<int:station>')
def planet_six_mission(station):
    """Practice missions for the equations and inequalities stations."""
    if station not in {1, 2, 3, 4, 5, 6, 7, 8, 10}:
        abort(404)
    if station in {8, 10}:
        return redirect(url_for('star_bridge_puzzle_quest'))
    return render_template('planet_six_mission.html', station=station)

@app.route('/planet6-song-studio.html')
def planet6_song_studio():
    """Song-writing station for equations and inequalities."""
    return render_template('planet6-song-studio.html', teacher_access=is_teacher_account())

@app.route('/star-fleet-battleship.html')
def star_fleet_battleship():
    """Live classroom team game for Unit 6 equations."""
    return render_template('star-fleet-battleship.html', csrf_token=issue_csrf_token())


@app.route('/star-fleet-join/<room_id>')
def star_fleet_join(room_id):
    """Student view for a teacher's live classroom battle."""
    if not re.fullmatch(r'[A-Za-z0-9_-]{32}', room_id):
        abort(404)
    return render_template('star-fleet-join.html', room_id=room_id, csrf_token=issue_csrf_token())


def ensure_star_fleet_rooms_table(cur):
    cur.execute("""
        CREATE TABLE IF NOT EXISTS star_fleet_rooms (
            id TEXT PRIMARY KEY,
            host_id TEXT NOT NULL,
            state JSONB NOT NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
    """)


def star_fleet_public_board(value):
    """Accept only the public shot marks, never secret fleet coordinates."""
    if value is None:
        return None
    if not isinstance(value, dict) or not isinstance(value.get('turn'), str) or len(value['turn']) > 200:
        raise ValueError('Invalid board.')
    feedback = value.get('feedback', '')
    if not isinstance(feedback, str) or len(feedback) > 300:
        raise ValueError('Invalid board.')
    board = {'turn': value['turn'], 'feedback': feedback, 'teams': {}}
    teams = value.get('teams')
    if not isinstance(teams, dict):
        raise ValueError('Invalid board.')
    for team in ('A', 'B'):
        info = teams.get(team)
        if not isinstance(info, dict):
            raise ValueError('Invalid board.')
        name, country, shots = info.get('name'), info.get('country'), info.get('shots')
        if (not isinstance(name, str) or len(name) > 80
                or not isinstance(country, str) or len(country) > 40
                or not isinstance(shots, list) or len(shots) != 49
                or any(shot not in ('', 'hit', 'miss') for shot in shots)):
            raise ValueError('Invalid board.')
        board['teams'][team] = {'name': name, 'country': country, 'shots': shots}
    return board


def star_fleet_question(value):
    if value is None:
        return None
    if not isinstance(value, dict):
        raise ValueError('Invalid question.')
    question_id, team, text, choices = (value.get(k) for k in ('id', 'team', 'text', 'choices'))
    if (not isinstance(question_id, str) or not re.fullmatch(r'[A-Za-z0-9-]{1,80}', question_id)
            or team not in ('A', 'B') or not isinstance(text, str) or not 1 <= len(text) <= 120
            or not isinstance(choices, list) or len(choices) != 4
            or any(not isinstance(choice, str) or not 1 <= len(choice) <= 20 for choice in choices)
            or len(set(choices)) != 4):
        raise ValueError('Invalid question.')
    return {'id': question_id, 'team': team, 'text': text, 'choices': choices}


@app.route('/api/star-fleet/rooms', methods=['POST'])
def create_star_fleet_room():
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400)
    room_id, host_id = secrets.token_urlsafe(24), secrets.token_urlsafe(24)
    state = {'participants': {}, 'question': None, 'votes': {}, 'board': None}
    try:
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                ensure_star_fleet_rooms_table(cur)
                cur.execute("DELETE FROM star_fleet_rooms WHERE updated_at < NOW() - INTERVAL '1 day'")
                cur.execute(
                    'INSERT INTO star_fleet_rooms (id, host_id, state) VALUES (%s, %s, %s::jsonb)',
                    (room_id, host_id, json.dumps(state)),
                )
            conn.commit()
    except (psycopg2.Error, RuntimeError):
        app.logger.exception('Failed to create Star-Fleet room.')
        return jsonify(error='Live class is temporarily unavailable.'), 503
    session['star_fleet_host'] = host_id
    return jsonify(id=room_id)


@app.route('/api/star-fleet/rooms/<room_id>', methods=['GET', 'POST'])
def star_fleet_room(room_id):
    if not re.fullmatch(r'[A-Za-z0-9_-]{32}', room_id):
        abort(404)
    if request.method == 'POST' and not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400)
    action = request.form.get('action') if request.method == 'POST' else None
    if request.method == 'POST' and action not in ('join', 'sync', 'vote'):
        return jsonify(error='Invalid action.'), 400
    try:
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                ensure_star_fleet_rooms_table(cur)
                cur.execute(
                    "SELECT host_id, state FROM star_fleet_rooms WHERE id = %s "
                    "AND updated_at >= NOW() - INTERVAL '1 day' FOR UPDATE",
                    (room_id,),
                )
                row = cur.fetchone()
                if not row:
                    return jsonify(error='This class link has expired.'), 404
                host_id, state = row
                is_host = session.get('star_fleet_host') == host_id and request.args.get('view') != 'student'
                player_id = session.get('star_fleet_player') if session.get('star_fleet_room') == room_id else None
                participants = state['participants']
                if action == 'join':
                    team = request.form.get('team')
                    if team not in ('A', 'B'):
                        return jsonify(error='Choose Team 1 or Team 2.'), 400
                    if player_id in participants and participants[player_id] != team:
                        return jsonify(error='This device already joined the other team.'), 409
                    if player_id not in participants and len(participants) >= 100:
                        return jsonify(error='This class is full.'), 409
                    player_id = player_id or secrets.token_urlsafe(24)
                    participants[player_id] = team
                    session['star_fleet_player'], session['star_fleet_room'] = player_id, room_id
                elif action == 'sync':
                    if not is_host:
                        return jsonify(error='Only the host can control the battle.'), 403
                    try:
                        raw_state = request.form.get('state', '')
                        if len(raw_state) > 20000:
                            raise ValueError('State is too large.')
                        payload = json.loads(raw_state)
                        if not isinstance(payload, dict):
                            raise ValueError('Invalid state.')
                        board = star_fleet_public_board(payload.get('board'))
                        question = star_fleet_question(payload.get('question'))
                    except (ValueError, TypeError):
                        return jsonify(error='Invalid battle update.'), 400
                    if not question or not state['question'] or question['id'] != state['question']['id']:
                        state['votes'] = {}
                    elif question != state['question']:
                        return jsonify(error='A question cannot change after voting starts.'), 409
                    state['question'], state['board'] = question, board
                elif action == 'vote':
                    question = state['question']
                    if player_id not in participants:
                        return jsonify(error='Join a team first.'), 403
                    if not question or question['id'] != request.form.get('question_id'):
                        return jsonify(error='That question is no longer open.'), 409
                    if participants[player_id] != question['team']:
                        return jsonify(error='Wait for your team to play.'), 403
                    choice = request.form.get('choice', '')
                    if choice not in question['choices']:
                        return jsonify(error='Choose one of the answers.'), 400
                    state['votes'][player_id] = choice
                elif not is_host and player_id not in participants:
                    return jsonify(error='Join a team first.'), 403

                if action:
                    cur.execute('UPDATE star_fleet_rooms SET state = %s::jsonb, updated_at = NOW() WHERE id = %s',
                                (json.dumps(state), room_id))
                if is_host:
                    counts = {choice: list(state['votes'].values()).count(choice)
                              for choice in (state['question']['choices'] if state['question'] else [])}
                    result = {'question': state['question'], 'counts': counts,
                              'teams': {team: list(participants.values()).count(team) for team in ('A', 'B')}}
                else:
                    team = participants[player_id]
                    question = state['question']
                    result = {'team': team, 'board': state['board'],
                              'active_team': question['team'] if question else None,
                              'question': question if question and question['team'] == team else None,
                              'vote': state['votes'].get(player_id) if question and question['team'] == team else None}
            conn.commit()
    except (psycopg2.Error, RuntimeError):
        app.logger.exception('Failed to update Star-Fleet room.')
        return jsonify(error='Live class is temporarily unavailable.'), 503
    response = jsonify(result)
    response.headers['Cache-Control'] = 'no-store'
    return response

@app.route('/cosmic-defense.html')
def cosmic_defense():
    """Unit 6 equation practice and wave defense game."""
    return render_template('cosmic-defense.html')

@app.route('/api/planet6-song-submissions', methods=['POST'])
def create_planet6_song_submission():
    """Save a student's FERPA-minimal song for the configured teacher."""
    if not session.get('account_id'):
        return redirect(url_for('account_login'))
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    student_name = request.form.get('student_name', '').strip()
    topic_key = request.form.get('topic_key', '')
    song_title = request.form.get('song_title', '').strip()
    lyrics = request.form.get('lyrics', '').strip()
    lyric_lines = [line.strip() for line in lyrics.splitlines() if line.strip()]
    if not re.fullmatch(r"[A-Za-z][A-Za-z'-]{0,20} [A-Za-z]\.", student_name):
        return jsonify({'error': 'Enter only your first name and last initial.'}), 400
    if topic_key not in {'equations', 'inequalities', 'twovariable', 'semester1'}:
        return jsonify({'error': 'Choose a valid math topic.'}), 400
    if not song_title or len(song_title) > 60 or len(lyrics) > 5000 or not 8 <= len(lyric_lines) <= 10:
        return jsonify({'error': 'Add a song title and 8 to 10 lyric lines before submitting.'}), 400
    if request.form.get('rules_pledged') != 'true' or request.form.get('originality_checked') != 'true':
        return jsonify({'error': 'Confirm the assignment rules and originality check before submitting.'}), 400

    try:
        telemetry = json.loads(request.form.get('telemetry', '{}'))
    except (ValueError, TypeError):
        return jsonify({'error': 'Song activity data is invalid.'}), 400
    telemetry_keys = {'typedPct', 'pastedPct', 'largePastes', 'startersUsed', 'activeSeconds'}
    if (
        not isinstance(telemetry, dict)
        or set(telemetry) not in (set(), telemetry_keys)
        or (telemetry and any(type(telemetry[key]) is not int for key in telemetry_keys))
        or (
            telemetry
            and not (
                0 <= telemetry['typedPct'] <= 100
                and 0 <= telemetry['pastedPct'] <= 100
                and telemetry['typedPct'] + telemetry['pastedPct'] in {0, 100}
                and 0 <= telemetry['largePastes'] <= 100
                and 0 <= telemetry['startersUsed'] <= 10
                and 0 <= telemetry['activeSeconds'] <= 86400
            )
        )
    ):
        return jsonify({'error': 'Song activity data is invalid.'}), 400

    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO planet6_song_submissions
                        (account_id, student_name, section, topic_key, song_title, lyrics, telemetry)
                    VALUES (%s, %s, %s, %s, %s, %s, %s::jsonb)
                    RETURNING id
                    """,
                    (
                        session['account_id'], student_name, None, topic_key, song_title,
                        lyrics, json.dumps(telemetry),
                    ),
                )
                submission_id = cur.fetchone()[0]
                conn.commit()
        return jsonify({'ok': True, 'id': submission_id}), 201
    except Exception:
        app.logger.exception('Failed saving Planet 6 song submission.')
        return jsonify({'error': 'Could not submit your song. Please try again.'}), 503


@app.route('/api/planet6-song-sandbox/unlock', methods=['POST'])
def unlock_planet6_song_sandbox():
    """Unlock teacher-only song records after account and configured PIN checks."""
    if not session.get('account_id'):
        return redirect(url_for('account_login'))
    if not is_teacher_account():
        abort(403)
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    configured_pin = os.environ.get('PLANET6_TEACHER_SANDBOX_PIN', '')
    if not re.fullmatch(r'\d{6,8}', configured_pin):
        return jsonify({'error': 'Configure a 6-to-8 digit Teacher Sandbox PIN on the server.'}), 503
    submitted_pin = request.form.get('pin', '')
    if not hmac.compare_digest(configured_pin, submitted_pin):
        return jsonify({'error': 'Incorrect PIN.'}), 401
    session['planet6_teacher_unlocked_until'] = int(time.time()) + 1800
    return jsonify({'ok': True})


@app.route('/api/planet6-song-sandbox/lock', methods=['POST'])
def lock_planet6_song_sandbox():
    if not session.get('account_id'):
        return redirect(url_for('account_login'))
    if not is_teacher_account():
        abort(403)
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    session.pop('planet6_teacher_unlocked_until', None)
    return jsonify({'ok': True})


@app.route('/api/planet6-song-sandbox/submissions', methods=['GET'])
def list_planet6_song_submissions():
    if not session.get('account_id'):
        return redirect(url_for('account_login'))
    if not is_teacher_account() or session.get('planet6_teacher_unlocked_until', 0) <= time.time():
        abort(403)
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, student_name, topic_key, song_title, lyrics,
                           telemetry, teacher_score, teacher_note, submitted_at
                    FROM planet6_song_submissions
                    ORDER BY submitted_at DESC
                    LIMIT 300
                    """
                )
                rows = cur.fetchall()
        return jsonify({'submissions': [
            {
                'id': row[0], 'studentName': row[1], 'topicKey': row[2],
                'songTitle': row[3], 'lyrics': row[4],
                'telemetry': row[5] or {}, 'teacherScore': row[6],
                'teacherNote': row[7], 'submittedAt': row[8].isoformat(),
            }
            for row in rows
        ]})
    except Exception:
        app.logger.exception('Failed loading Planet 6 teacher submissions.')
        return jsonify({'error': 'Could not load submissions right now.'}), 503


@app.route('/api/planet6-song-sandbox/submissions/<int:submission_id>', methods=['POST'])
def update_planet6_song_submission(submission_id):
    if not session.get('account_id'):
        return redirect(url_for('account_login'))
    if not is_teacher_account() or session.get('planet6_teacher_unlocked_until', 0) <= time.time():
        abort(403)
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    try:
        score = int(request.form.get('score', ''))
    except (TypeError, ValueError):
        return jsonify({'error': 'Enter a whole-number score from 0 to 15.'}), 400
    note = request.form.get('note', '').strip()
    if not 0 <= score <= 15 or len(note) > 500:
        return jsonify({'error': 'Score or teacher note is invalid.'}), 400
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    UPDATE planet6_song_submissions
                    SET teacher_score = %s, teacher_note = %s
                    WHERE id = %s
                    RETURNING id
                    """,
                    (score, note, submission_id),
                )
                if cur.fetchone() is None:
                    return jsonify({'error': 'Submission not found.'}), 404
                conn.commit()
        return jsonify({'ok': True})
    except Exception:
        app.logger.exception('Failed updating Planet 6 teacher feedback.')
        return jsonify({'error': 'Could not save teacher feedback.'}), 503

@app.route('/star-bridge-puzzle-quest.html')
def star_bridge_puzzle_quest():
    """Unit 6 equation and inequality bridge puzzle."""
    return render_template('star_bridge_puzzle_quest.html')

@app.route('/quest-map/planet/<int:planet_id>')
def planet_hub(planet_id):
    """A dedicated page for the active planet's curriculum stations."""
    if planet_id not in ACTIVE_CURRICULUM_UNITS:
        return redirect(url_for('quest_map'))
    return render_template('planet_hub.html', planet_id=planet_id)

@app.route('/pet-land')
def pet_land():
    """Keep old Character Port links working at the unified shop."""
    return redirect(url_for('pet_planet_meadow_builder', view='shop'))

@app.route('/pet-planet')
def pet_planet():
    """The companion studio, shop, and shared meadow."""
    return render_template('pet_planet.html', prize_gear=PRIZE_GEAR, prize_ticket_cost=PRIZE_TICKET_COST)

@app.route('/pet-planet-meadow-builder.html')
def pet_planet_meadow_builder():
    """Unified account-backed companion studio, shop, meadow, and grid builder."""
    return render_template('pet_planet.html', prize_gear=PRIZE_GEAR, prize_ticket_cost=PRIZE_TICKET_COST)


@app.route('/customization-planet')
def customization_planet():
    """Explorer wardrobe and ship hangar using the account inventory."""
    items = [
        ('character', 'nova-cadet', 'Nova Cadet'),
        ('character', 'rover-scout', 'Rover Scout'),
        ('character', 'alien-explorer', 'Alien Explorer'),
        ('character', 'ion-pilot', 'Ion Pilot'),
        ('character', 'galaxy-engineer', 'Galaxy Engineer'),
        ('character', 'stellar-ninja', 'Stellar Ninja'),
        ('gear', 'explorer-face-warm', 'Warm Face Color'),
        ('gear', 'explorer-face-deep', 'Deep Face Color'),
        ('gear', 'explorer-face-mint', 'Mint Face Color'),
        ('gear', 'explorer-hair-short', 'Short Hair'),
        ('gear', 'explorer-hair-curly', 'Curly Hair'),
        ('gear', 'explorer-hair-ponytail', 'Ponytail'),
        ('gear', 'explorer-eyes-happy', 'Happy Eyes'),
        ('gear', 'explorer-eyes-starry', 'Starry Eyes'),
        ('gear', 'explorer-suit-rose', 'Rose Suit'),
        ('gear', 'explorer-suit-violet', 'Violet Suit'),
        ('gear', 'aurora-color', 'Aurora Suit'),
        ('gear', 'ocean-color', 'Ocean Suit'),
        ('gear', 'crystal-skin', 'Crystal Suit'),
        ('gear', 'sun-spex', 'Sun Spex'),
        ('gear', 'orbit-helmet', 'Orbit Helmet'),
        ('gear', 'cosmic-crown', 'Cosmic Crown'),
        ('gear', 'ship-nebula-hull', 'Nebula Hull'),
        ('gear', 'ship-solar-hull', 'Solar Hull'),
        ('gear', 'ship-comet-trail', 'Comet Trail'),
        ('gear', 'ship-aurora-trail', 'Aurora Trail'),
    ]
    catalog = []
    for item_type, key, name in items:
        item = CHARACTER_SHOP_ITEMS[key] if item_type == 'character' else GEAR_SHOP_ITEMS[key]
        slot, cost = (item[1], item[2]) if item_type == 'character' else item
        catalog.append({'type': item_type, 'id': key, 'name': name, 'slot': slot, 'cost': cost})
    return render_template('customization_planet.html', catalog=catalog)

@app.route('/planet-polus')
def planet_polus():
    """Local classroom crew creator and reward station."""
    return render_template('planet_polus.html')

@app.route('/planet-polus-studio.html')
def planet_polus_studio():
    """Local classroom paint studio and section spinner."""
    return render_template('planet-polus-studio.html')

@app.route('/golden-algebra')
def golden_algebra():
    """An interactive algebra escape room."""
    return render_template('golden_algebra.html')


def ensure_golden_algebra_presence_table(cursor):
    """Create the short-lived shared roster and stats table if needed."""
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS golden_algebra_presence (
            presence_id TEXT PRIMARY KEY,
            display_name TEXT NOT NULL,
            last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            current_stage TEXT NOT NULL DEFAULT 'outer-door',
            total_attempts INTEGER NOT NULL DEFAULT 0,
            correct_answers INTEGER NOT NULL DEFAULT 0,
            mission_completed BOOLEAN NOT NULL DEFAULT FALSE,
            completed_at TIMESTAMPTZ
        )
        """
    )
    cursor.execute(
        """
        ALTER TABLE golden_algebra_presence
        ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        """
    )
    cursor.execute(
        """
        ALTER TABLE golden_algebra_presence
        ADD COLUMN IF NOT EXISTS current_stage TEXT NOT NULL DEFAULT 'outer-door'
        """
    )
    cursor.execute(
        """
        ALTER TABLE golden_algebra_presence
        ADD COLUMN IF NOT EXISTS total_attempts INTEGER NOT NULL DEFAULT 0
        """
    )
    cursor.execute(
        """
        ALTER TABLE golden_algebra_presence
        ADD COLUMN IF NOT EXISTS correct_answers INTEGER NOT NULL DEFAULT 0
        """
    )
    cursor.execute(
        """
        ALTER TABLE golden_algebra_presence
        ADD COLUMN IF NOT EXISTS mission_completed BOOLEAN NOT NULL DEFAULT FALSE
        """
    )
    cursor.execute(
        """
        ALTER TABLE golden_algebra_presence
        ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ
        """
    )
    cursor.execute(
        """
        CREATE INDEX IF NOT EXISTS golden_algebra_presence_last_seen_idx
        ON golden_algebra_presence (last_seen_at)
        """
    )


@app.route('/api/golden-algebra/presence', methods=['GET', 'POST'])
def golden_algebra_presence():
    """Refresh player presence; only the configured teacher can view the roster."""
    teacher_access = is_teacher_account()
    if request.method == 'GET' and not teacher_access:
        abort(403)
    display_name = None
    stats = None
    if request.method == 'POST':
        if not valid_csrf_token(request.form.get('csrf_token', '')):
            abort(400, description='This form expired. Please refresh and try again.')
        display_name = request.form.get('display_name', '').strip()
        if (
            len(display_name) > 40
            or not GOLDEN_ALGEBRA_AGENT_NAME_PATTERN.fullmatch(display_name)
        ):
            return jsonify({'error': 'Enter a first name and one last initial.'}), 400
        current_stage = request.form.get('current_stage', '')
        mission_completed_value = request.form.get('mission_completed', '')
        try:
            total_attempts = int(request.form.get('total_attempts', ''))
            correct_answers = int(request.form.get('correct_answers', ''))
        except (TypeError, ValueError):
            return jsonify({'error': 'Game statistics are invalid.'}), 400
        if (
            current_stage not in {'outer-door', 'mainframe', 'master-vault', 'extraction'}
            or mission_completed_value not in {'true', 'false'}
            or not 0 <= total_attempts <= 10_000
            or not 0 <= correct_answers <= 7
            or correct_answers > total_attempts
            or (mission_completed_value == 'true') != (current_stage == 'extraction')
            or (mission_completed_value == 'true' and correct_answers != 7)
        ):
            return jsonify({'error': 'Game statistics are invalid.'}), 400
        stats = (
            current_stage,
            total_attempts,
            correct_answers,
            mission_completed_value == 'true',
        )

    try:
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                ensure_golden_algebra_presence_table(cur)
                cur.execute(
                    """
                    DELETE FROM golden_algebra_presence
                    WHERE last_seen_at < NOW() - (%s * INTERVAL '1 second')
                    """,
                    (GOLDEN_ALGEBRA_PRESENCE_TTL_SECONDS,),
                )
                if display_name is not None:
                    presence_id = session.get('golden_algebra_presence_id')
                    if not presence_id:
                        presence_id = secrets.token_urlsafe(24)
                        session['golden_algebra_presence_id'] = presence_id
                    cur.execute(
                        """
                        INSERT INTO golden_algebra_presence
                            (
                                presence_id, display_name, last_seen_at,
                                current_stage, total_attempts, correct_answers,
                                mission_completed, completed_at
                            )
                        VALUES (%s, %s, NOW(), %s, %s, %s, %s, CASE WHEN %s THEN NOW() ELSE NULL END)
                        ON CONFLICT (presence_id)
                        DO UPDATE SET display_name = EXCLUDED.display_name,
                                      last_seen_at = NOW(),
                                      started_at = CASE
                                          WHEN golden_algebra_presence.mission_completed
                                               AND NOT EXCLUDED.mission_completed
                                          THEN NOW()
                                          ELSE golden_algebra_presence.started_at
                                      END,
                                      current_stage = EXCLUDED.current_stage,
                                      total_attempts = EXCLUDED.total_attempts,
                                      correct_answers = EXCLUDED.correct_answers,
                                      mission_completed = EXCLUDED.mission_completed,
                                      completed_at = CASE
                                          WHEN EXCLUDED.mission_completed
                                          THEN COALESCE(golden_algebra_presence.completed_at, NOW())
                                          ELSE NULL
                                      END
                        """,
                        (presence_id, display_name, *stats, stats[3]),
                    )
                if teacher_access:
                    cur.execute(
                        """
                        SELECT display_name
                        FROM golden_algebra_presence
                        WHERE last_seen_at >= NOW() - (%s * INTERVAL '1 second')
                        ORDER BY LOWER(display_name), presence_id
                        """,
                        (GOLDEN_ALGEBRA_PRESENCE_TTL_SECONDS,),
                    )
                    players = [{'name': row[0]} for row in cur.fetchall()]
                conn.commit()
    except Exception:
        app.logger.exception('Failed loading the Golden Algebra live player list.')
        return jsonify({'error': 'The live player list is temporarily unavailable.'}), 503

    response = jsonify({'players': players} if teacher_access else {'ok': True})
    response.headers['Cache-Control'] = 'no-store'
    return response


@app.route('/fable-quest')
def fable_quest():
    """An original fantasy adventure planet."""
    return render_template('fable_quest.html')

@app.route('/solar-system')
def solar_system():
    """Freely explorable solar-system enrichment map."""
    return render_template('solar_flight.html')

@app.route('/solar-system-study')
def solar_system_study():
    """Solar-system study page with planet facts and visuals."""
    return render_template('solar_system.html')

@app.route('/percentage_quest')
def percentage_quest():
    """Percentage Quest boss-battle game page."""
    return render_template('percentage_quest.html')

@app.route('/area-explorer', methods=['GET'])
def area_explorer():
    """Area Explorer game page."""
    return render_template('area_explorer.html')

@app.route('/coordinate-navigator')
def coordinate_navigator():
    """Coordinate Plane Navigator game page."""
    return render_template('coordinate_navigator.html')


@app.route('/town-planner')
def town_planner():
    """Interactive coordinate-plane town builder on its own planet."""
    return render_template('town_planner.html')


@app.route('/ratio-river')
def ratio_river():
    """Ratio River Crossing game page."""
    return render_template('ratio_river.html')

@app.route('/vault-solver')
def vault_solver():
    """Vault Password Solver game page."""
    return render_template('vault_solver.html')

@app.route('/obstacle-course')
def obstacle_course():
    """3D Math Obstacle Course game page with a secret message reveal."""
    return render_template('obstacle_course.html')


def get_db_connection():
    """Open a PostgreSQL connection using the DATABASE_URL environment variable."""
    database_url = os.environ.get('DATABASE_URL')
    if not database_url:
        raise RuntimeError('DATABASE_URL is not configured.')
    return psycopg2.connect(database_url)


def ensure_account_tables():
    """Create account, progress, reward, and character-inventory tables."""
    with closing(get_db_connection()) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS learning_accounts (
                    id SERIAL PRIMARY KEY,
                    email TEXT UNIQUE,
                    login_name TEXT,
                    display_name TEXT NOT NULL,
                    password_hash TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    last_login_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS planet6_song_submissions (
                    id BIGSERIAL PRIMARY KEY,
                    account_id INTEGER NOT NULL REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    student_name TEXT NOT NULL,
                    section TEXT CHECK (section IN (
                        'Section 1 (9:00 AM)', 'Section 2 (10:00 AM)', 'Section 3 (11:00 AM)'
                    )),
                    topic_key TEXT NOT NULL,
                    song_title TEXT NOT NULL,
                    lyrics TEXT NOT NULL,
                    telemetry JSONB NOT NULL DEFAULT '{}'::jsonb,
                    teacher_score INTEGER CHECK (teacher_score BETWEEN 0 AND 15),
                    teacher_note TEXT NOT NULL DEFAULT '',
                    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cur.execute(
                "ALTER TABLE planet6_song_submissions ALTER COLUMN section DROP NOT NULL"
            )
            cur.execute(
                """
                CREATE INDEX IF NOT EXISTS planet6_song_submissions_created_idx
                ON planet6_song_submissions (submitted_at DESC)
                """
            )
            cur.execute(
                "ALTER TABLE learning_accounts ALTER COLUMN email DROP NOT NULL"
            )
            cur.execute(
                "ALTER TABLE learning_accounts ADD COLUMN IF NOT EXISTS login_name TEXT"
            )
            cur.execute(
                "ALTER TABLE learning_accounts ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT ''"
            )
            cur.execute(
                "ALTER TABLE learning_accounts ADD COLUMN IF NOT EXISTS favorite_subject TEXT NOT NULL DEFAULT 'not_set'"
            )
            cur.execute(
                "ALTER TABLE learning_accounts ADD COLUMN IF NOT EXISTS learning_goal TEXT NOT NULL DEFAULT 'general'"
            )
            cur.execute(
                "ALTER TABLE learning_accounts ADD COLUMN IF NOT EXISTS profile_color TEXT NOT NULL DEFAULT 'sage'"
            )
            cur.execute(
                "ALTER TABLE learning_accounts ADD COLUMN IF NOT EXISTS profile_public BOOLEAN NOT NULL DEFAULT FALSE"
            )
            cur.execute(
                "ALTER TABLE learning_accounts ADD COLUMN IF NOT EXISTS favorite_planet TEXT NOT NULL DEFAULT 'not_set'"
            )
            cur.execute(
                "ALTER TABLE learning_accounts ADD COLUMN IF NOT EXISTS favorite_pet TEXT NOT NULL DEFAULT 'not_set'"
            )
            cur.execute(
                "ALTER TABLE learning_accounts ADD COLUMN IF NOT EXISTS coin_balance INTEGER NOT NULL DEFAULT 0"
            )
            cur.execute(
                "ALTER TABLE learning_accounts ADD COLUMN IF NOT EXISTS prize_tickets INTEGER NOT NULL DEFAULT 0"
            )
            cur.execute(
                "ALTER TABLE learning_accounts ADD COLUMN IF NOT EXISTS last_daily_bonus_date DATE"
            )
            cur.execute(
                """
                CREATE UNIQUE INDEX IF NOT EXISTS learning_accounts_login_name_lower_idx
                ON learning_accounts (LOWER(login_name))
                WHERE login_name IS NOT NULL
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_math_attempts (
                    id BIGSERIAL PRIMARY KEY,
                    account_id INTEGER NOT NULL REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
                    was_correct BOOLEAN NOT NULL,
                    ability_after DOUBLE PRECISION NOT NULL,
                    ability_peak DOUBLE PRECISION NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cur.execute(
                """
                CREATE INDEX IF NOT EXISTS account_math_attempts_account_created_idx
                ON account_math_attempts (account_id, created_at DESC)
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_game_scores (
                    id BIGSERIAL PRIMARY KEY,
                    account_id INTEGER NOT NULL REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    game_key TEXT NOT NULL,
                    score INTEGER NOT NULL CHECK (score >= 0),
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cur.execute(
                """
                CREATE INDEX IF NOT EXISTS account_game_scores_game_score_idx
                ON account_game_scores (game_key, score DESC, created_at ASC)
                """
            )
            cur.execute(
                """
                CREATE UNIQUE INDEX IF NOT EXISTS account_game_scores_account_game_idx
                ON account_game_scores (account_id, game_key)
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_game_coin_rewards (
                    account_id INTEGER NOT NULL REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    game_key TEXT NOT NULL,
                    reward_date DATE NOT NULL DEFAULT CURRENT_DATE,
                    coins_awarded INTEGER NOT NULL,
                    PRIMARY KEY (account_id, game_key, reward_date)
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_boss_completions (
                    account_id INTEGER NOT NULL REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    game_key TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    PRIMARY KEY (account_id, game_key)
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_boss_automatic_completions (
                    account_id INTEGER NOT NULL REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    game_key TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    PRIMARY KEY (account_id, game_key)
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_quest_coin_rewards (
                    account_id INTEGER NOT NULL REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    topic_id TEXT NOT NULL,
                    coins_awarded INTEGER NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    PRIMARY KEY (account_id, topic_id)
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_map_unit_unlocks (
                    account_id INTEGER NOT NULL REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    unit_id INTEGER NOT NULL CHECK (unit_id BETWEEN 2 AND 10),
                    coins_spent INTEGER NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    PRIMARY KEY (account_id, unit_id)
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_character_inventory (
                    account_id INTEGER NOT NULL REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    item_type TEXT NOT NULL CHECK (item_type IN ('character', 'gear', 'pet')),
                    item_key TEXT NOT NULL,
                    slot TEXT NOT NULL,
                    is_equipped BOOLEAN NOT NULL DEFAULT FALSE,
                    purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    PRIMARY KEY (account_id, item_type, item_key)
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS pet_planet_pets (
                    id BIGSERIAL PRIMARY KEY,
                    account_id INTEGER NOT NULL REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    item_key TEXT NOT NULL,
                    color TEXT NOT NULL DEFAULT 'mint',
                    pats INTEGER NOT NULL DEFAULT 0,
                    plays INTEGER NOT NULL DEFAULT 0,
                    treats INTEGER NOT NULL DEFAULT 0,
                    toys INTEGER NOT NULL DEFAULT 0,
                    UNIQUE (account_id, item_key)
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_pet_studio (
                    account_id INTEGER PRIMARY KEY REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    appearance JSONB NOT NULL,
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_pet_math_challenges (
                    account_id INTEGER PRIMARY KEY REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    token TEXT NOT NULL,
                    answer INTEGER NOT NULL,
                    expires_at TIMESTAMPTZ NOT NULL
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_pet_meadow_gems (
                    account_id INTEGER NOT NULL REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    gem_key TEXT NOT NULL,
                    collected_on DATE NOT NULL DEFAULT CURRENT_DATE,
                    PRIMARY KEY (account_id, gem_key)
                )
                """
            )
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS account_pet_meadow_presence (
                    account_id INTEGER PRIMARY KEY REFERENCES learning_accounts(id) ON DELETE CASCADE,
                    presence_id TEXT NOT NULL UNIQUE,
                    first_name TEXT NOT NULL,
                    section TEXT NOT NULL,
                    x DOUBLE PRECISION NOT NULL,
                    z DOUBLE PRECISION NOT NULL,
                    heading DOUBLE PRECISION NOT NULL,
                    suit_color TEXT NOT NULL,
                    wave_until TIMESTAMPTZ,
                    last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            cur.execute("ALTER TABLE account_pet_meadow_presence ADD COLUMN IF NOT EXISTS wave_until TIMESTAMPTZ")
            conn.commit()


def hash_account_password(password):
    """Hash a password with a unique salt using PBKDF2-HMAC-SHA256."""
    iterations = 600_000
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, iterations)
    return '$'.join((
        'pbkdf2_sha256',
        str(iterations),
        base64.urlsafe_b64encode(salt).decode('ascii'),
        base64.urlsafe_b64encode(digest).decode('ascii'),
    ))


def verify_account_password(password, stored_hash):
    """Compare a password with its encoded PBKDF2 hash in constant time."""
    try:
        algorithm, iterations_text, salt_text, digest_text = stored_hash.split('$')
        iterations = int(iterations_text)
        if algorithm != 'pbkdf2_sha256' or not 1 <= iterations <= 2_000_000:
            return False
        salt = base64.urlsafe_b64decode(salt_text.encode('ascii'))
        expected = base64.urlsafe_b64decode(digest_text.encode('ascii'))
    except (AttributeError, ValueError):
        return False
    actual = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, iterations)
    return hmac.compare_digest(actual, expected)


INAPPROPRIATE_USERNAME_TERMS = {
    'ass', 'asshole', 'bastard', 'bitch', 'bullshit', 'cock', 'crap', 'cunt',
    'damn', 'dick', 'dickhead', 'dumbass', 'fuck', 'fucker', 'fucking',
    'motherfucker', 'piss', 'pissed', 'porn', 'pussy', 'shit', 'shithead',
    'shitty', 'slut', 'whore',
}


def username_is_appropriate(username):
    """Reject common profanity after case, accent, and common leetspeak normalization."""
    normalized = unicodedata.normalize('NFKD', username).casefold()
    normalized = ''.join(char for char in normalized if not unicodedata.combining(char))
    normalized = normalized.translate(str.maketrans({
        '@': 'a',
        '$': 's',
        '!': 'i',
        '0': 'o',
        '1': 'i',
        '3': 'e',
        '4': 'a',
        '5': 's',
        '7': 't',
        '8': 'b',
    }))
    words = [
        re.sub(r'[^a-z0-9]', '', token)
        for token in normalized.split()
    ]
    return not any(word in INAPPROPRIATE_USERNAME_TERMS for word in words)


def issue_csrf_token():
    """Return the random CSRF token bound to the current signed session."""
    token = session.get('csrf_token')
    if not token:
        token = secrets.token_urlsafe(32)
        session['csrf_token'] = token
    return token


def valid_csrf_token(candidate):
    """Check a submitted CSRF token against the current session token."""
    token = session.get('csrf_token')
    return bool(token and candidate and hmac.compare_digest(token, candidate))


def login_required(view_function):
    """Redirect anonymous visitors to sign in before showing private account data."""
    @wraps(view_function)
    def wrapped_view(*args, **kwargs):
        if not session.get('account_id'):
            return redirect(url_for('account_login'))
        return view_function(*args, **kwargs)
    return wrapped_view


def is_teacher_account():
    """Authorize only the account ID explicitly configured by the operator."""
    configured_id = os.environ.get('TEACHER_ACCOUNT_ID', '')
    account_id = session.get('account_id')
    return (
        type(account_id) is int
        and 0 < account_id <= 2_147_483_647
        and configured_id.isascii()
        and configured_id.isdecimal()
        and configured_id == str(account_id)
    )


@app.route('/teacher/golden-algebra/stats.csv')
@app.route('/golden-algebra/stats.csv')
@login_required
def golden_algebra_stats_csv():
    """Download active game sessions for the configured teacher."""
    if not is_teacher_account():
        abort(403)
    try:
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                ensure_golden_algebra_presence_table(cur)
                cur.execute(
                    """
                    DELETE FROM golden_algebra_presence
                    WHERE last_seen_at < NOW() - (%s * INTERVAL '1 second')
                    """,
                    (GOLDEN_ALGEBRA_PRESENCE_TTL_SECONDS,),
                )
                cur.execute(
                    """
                    SELECT display_name, current_stage, correct_answers, total_attempts,
                           mission_completed, started_at AT TIME ZONE 'UTC',
                           last_seen_at AT TIME ZONE 'UTC',
                           completed_at AT TIME ZONE 'UTC'
                    FROM golden_algebra_presence
                    WHERE last_seen_at >= NOW() - (%s * INTERVAL '1 second')
                    ORDER BY LOWER(display_name), started_at
                    """,
                    (GOLDEN_ALGEBRA_PRESENCE_TTL_SECONDS,),
                )
                active_players = cur.fetchall()
                conn.commit()
    except Exception:
        app.logger.exception('Failed exporting Golden Algebra player stats.')
        return jsonify({'error': 'Could not export Golden Algebra stats right now.'}), 503

    stage_names = {
        'outer-door': 'Outer perimeter',
        'mainframe': 'Mainframe bypass',
        'master-vault': 'Master vault',
        'extraction': 'Mission completed',
    }
    spreadsheet = io.StringIO(newline='')
    writer = csv.writer(spreadsheet)
    writer.writerow((
        'Student',
        'Current stage',
        'Checkpoints completed (of 7)',
        'Total attempts',
        'Accuracy',
        'Mission status',
        'Started at (UTC)',
        'Last seen (UTC)',
        'Completed at (UTC)',
    ))
    for name, stage, correct, attempts, completed, started_at, last_seen_at, completed_at in active_players:
        accuracy = f'{correct / attempts:.0%}' if attempts else ''
        writer.writerow((
            name,
            stage_names.get(stage, 'In progress'),
            f'{correct}/7',
            attempts,
            accuracy,
            'Completed' if completed else 'In progress',
            started_at.strftime('%Y-%m-%d %H:%M:%S') if started_at else '',
            last_seen_at.strftime('%Y-%m-%d %H:%M:%S') if last_seen_at else '',
            completed_at.strftime('%Y-%m-%d %H:%M:%S') if completed_at else '',
        ))

    response = app.response_class(
        '\ufeff' + spreadsheet.getvalue(),
        mimetype='text/csv',
        headers={
            'Content-Disposition': 'attachment; filename="golden-algebra-active-player-stats.csv"',
            'Cache-Control': 'no-store',
        },
    )
    return response


def save_account_math_attempt(account_id, difficulty, was_correct, ability_after, ability_peak):
    """Persist one signed-in Math Practice answer without storing the answer text."""
    with closing(get_db_connection()) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO account_math_attempts
                    (account_id, difficulty, was_correct, ability_after, ability_peak)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (account_id, difficulty, was_correct, ability_after, ability_peak),
            )
            conn.commit()


def get_latest_account_ability(account_id):
    """Load the most recent persisted ability score for a signed-in learner."""
    with closing(get_db_connection()) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT ability_after
                FROM account_math_attempts
                WHERE account_id = %s
                ORDER BY created_at DESC, id DESC
                LIMIT 1
                """,
                (account_id,),
            )
            row = cur.fetchone()
    return row[0] if row else None


def safe_account_return_to(value):
    """Accept only local page paths as post-authentication destinations."""
    if not value or len(value) > 2048 or any(ord(char) < 32 or ord(char) == 127 for char in value):
        return None
    if value == 'pet-planet':
        return value
    path, _, query = value.partition('?')
    if (
        '#' in query
        or not re.fullmatch(r'/(?!/)[A-Za-z0-9_./-]*', path)
        or any(part in {'.', '..'} for part in path.split('/'))
        or path in {'/account/login', '/account/register'}
    ):
        return None
    return value


def account_auth_destination():
    """Return to the requested local page or the account dashboard."""
    destination = safe_account_return_to(request.args.get('next'))
    if destination == 'pet-planet':
        return url_for('pet_planet_meadow_builder')
    return destination or url_for('account_dashboard')


@app.route('/account/register', methods=['GET', 'POST'])
def account_register():
    """Create a learner account and sign the learner in."""
    if session.get('account_id'):
        return redirect(account_auth_destination())

    error_message = None
    display_name = ''
    if request.method == 'POST':
        display_name = request.form.get('display_name', '').strip()
        password = request.form.get('password', '')
        password_confirm = request.form.get('password_confirm', '')
        if not valid_csrf_token(request.form.get('csrf_token', '')):
            error_message = 'This form expired. Please try signing up again.'
        elif not display_name or len(display_name) > 80:
            error_message = 'Enter a name that is 1 to 80 characters long.'
        elif any(
            not (character.isalnum() or character in " .'-")
            for character in display_name
        ):
            error_message = 'Names may use letters, numbers, spaces, hyphens, apostrophes, and periods.'
        elif not username_is_appropriate(display_name):
            error_message = 'Please choose a respectful name that does not include profanity.'
        elif len(password) < 10:
            error_message = 'Choose a password with at least 10 characters.'
        elif len(password) > 1024:
            error_message = 'Password is too long.'
        elif password != password_confirm:
            error_message = 'The passwords do not match.'
        else:
            try:
                ensure_account_tables()
                with closing(get_db_connection()) as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            INSERT INTO learning_accounts
                                (login_name, display_name, password_hash,
                                 coin_balance, last_daily_bonus_date)
                            VALUES (%s, %s, %s, %s, (NOW() AT TIME ZONE 'UTC')::date)
                            ON CONFLICT DO NOTHING
                            RETURNING id, display_name
                            """,
                            (
                                display_name,
                                display_name,
                                hash_account_password(password),
                                SIGNUP_COIN_BONUS,
                            ),
                        )
                        account = cur.fetchone()
                        conn.commit()
                if account is None:
                    error_message = 'That name is already in use. Please log in or choose another name.'
                else:
                    session.clear()
                    session.permanent = True
                    session['account_id'] = account[0]
                    session['account_name'] = student_display_name(account[1])
                    flash(
                        f'Welcome! You earned {SIGNUP_COIN_BONUS} sign-up coins.',
                        'success',
                    )
                    return redirect(account_auth_destination())
            except Exception:
                app.logger.exception('Failed creating learner account.')
                error_message = 'We could not create your account right now. Please try again.'

    response_status = 200
    if error_message == 'This form expired. Please try signing up again.':
        response_status = 400
    elif error_message == 'We could not create your account right now. Please try again.':
        response_status = 503
    return render_template(
        'account_auth.html',
        mode='register',
        error_message=error_message,
        display_name=display_name,
        return_to=safe_account_return_to(request.args.get('next')),
    ), response_status


@app.route('/account/login', methods=['GET', 'POST'])
def account_login():
    """Authenticate a learner account and begin a fresh signed session."""
    if session.get('account_id'):
        return redirect(account_auth_destination())

    error_message = None
    login_name = ''
    if request.method == 'POST':
        login_name = request.form.get('login_name', '').strip()
        password = request.form.get('password', '')
        if not valid_csrf_token(request.form.get('csrf_token', '')):
            error_message = 'This form expired. Please try logging in again.'
        elif len(login_name) > 254 or not login_name or len(password) > 1024:
            error_message = 'Name or password is incorrect.'
        else:
            try:
                ensure_account_tables()
                with closing(get_db_connection()) as conn:
                    with conn.cursor() as cur:
                        cur.execute(
                            """
                            SELECT id, display_name, password_hash
                            FROM learning_accounts
                            WHERE LOWER(login_name) = LOWER(%s)
                               OR (email IS NOT NULL AND LOWER(email) = LOWER(%s))
                            """,
                            (login_name, login_name),
                        )
                        account = cur.fetchone()
                        if account and verify_account_password(password, account[2]):
                            cur.execute(
                                """
                                SELECT last_daily_bonus_date = (NOW() AT TIME ZONE 'UTC')::date
                                FROM learning_accounts
                                WHERE id = %s
                                FOR UPDATE
                                """,
                                (account[0],),
                            )
                            already_received_daily_bonus = cur.fetchone()[0]
                            cur.execute(
                                """
                                UPDATE learning_accounts
                                SET coin_balance = coin_balance
                                        + CASE
                                            WHEN last_daily_bonus_date
                                                IS DISTINCT FROM (NOW() AT TIME ZONE 'UTC')::date
                                            THEN %s ELSE 0
                                          END,
                                    last_daily_bonus_date = (NOW() AT TIME ZONE 'UTC')::date,
                                    last_login_at = NOW()
                                WHERE id = %s
                                """,
                                (DAILY_LOGIN_COIN_BONUS, account[0]),
                            )
                            conn.commit()
                        else:
                            account = None
                if account is None:
                    error_message = 'Name or password is incorrect.'
                else:
                    session.clear()
                    session.permanent = True
                    session['account_id'] = account[0]
                    session['account_name'] = student_display_name(account[1])
                    if not already_received_daily_bonus:
                        flash(
                            f'You earned {DAILY_LOGIN_COIN_BONUS} daily login coins!',
                            'success',
                        )
                    return redirect(account_auth_destination())
            except Exception:
                app.logger.exception('Failed authenticating learner account.')
                error_message = 'We could not log you in right now. Please try again.'

    response_status = 200
    if error_message == 'Name or password is incorrect.':
        response_status = 401
    elif error_message == 'This form expired. Please try logging in again.':
        response_status = 400
    elif error_message == 'We could not log you in right now. Please try again.':
        response_status = 503
    return render_template(
        'account_auth.html',
        mode='login',
        error_message=error_message,
        display_name='',
        login_name=login_name,
        return_to=safe_account_return_to(request.args.get('next')),
    ), response_status


@app.route('/account/logout', methods=['POST'])
def account_logout():
    """End the learner's session."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    session.clear()
    return redirect(url_for('quest_map'))


@app.route('/account/profile', methods=['POST'])
@login_required
def update_account_profile():
    """Update private, optional profile details and visual preferences."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')

    favorite_subject = request.form.get('favorite_subject', 'not_set')
    learning_goal = request.form.get('learning_goal', 'general')
    profile_color = request.form.get('profile_color', 'sage')
    profile_public = request.form.get('profile_public') == 'yes'
    favorite_planet = request.form.get('favorite_planet')
    favorite_pet = request.form.get('favorite_pet')

    if favorite_subject not in PROFILE_SUBJECTS:
        flash('Choose a valid favorite subject.', 'error')
    elif learning_goal not in PROFILE_GOALS:
        flash('Choose a valid learning goal.', 'error')
    elif profile_color not in PROFILE_COLORS:
        flash('Choose a valid profile color.', 'error')
    elif favorite_planet is not None and favorite_planet not in PROFILE_PLANETS:
        flash('Choose a valid favorite planet.', 'error')
    elif favorite_pet is not None and favorite_pet not in PROFILE_PETS:
        flash('Choose a valid favorite pet.', 'error')
    else:
        try:
            ensure_account_tables()
            with closing(get_db_connection()) as conn:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        UPDATE learning_accounts
                        SET favorite_subject = %s,
                            learning_goal = %s, profile_color = %s,
                            profile_public = %s,
                            favorite_planet = COALESCE(%s, favorite_planet),
                            favorite_pet = COALESCE(%s, favorite_pet)
                        WHERE id = %s
                        """,
                        (
                            favorite_subject,
                            learning_goal,
                            profile_color,
                            profile_public,
                            favorite_planet,
                            favorite_pet,
                            session['account_id'],
                        ),
                    )
                    if cur.rowcount != 1:
                        raise RuntimeError('Signed-in account was not found while saving profile.')
                    conn.commit()
            flash('Your private profile has been updated.', 'success')
        except Exception:
            app.logger.exception('Failed updating learner profile.')
            flash('We could not save your profile right now. Please try again.', 'error')
    return redirect(url_for('account_dashboard'))


@app.route('/account')
@login_required
def account_dashboard():
    """Show the signed-in learner's account details and saved Math Practice history."""
    account_id = session.get('account_id')
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, display_name, created_at, last_login_at,
                           favorite_subject, learning_goal, profile_color, profile_public,
                           coin_balance, last_daily_bonus_date, favorite_planet, favorite_pet
                    FROM learning_accounts
                    WHERE id = %s
                    """,
                    (account_id,),
                )
                account = cur.fetchone()
                if account is None:
                    session.clear()
                    return redirect(url_for('account_login'))
                cur.execute(
                    """
                    SELECT COUNT(*),
                           COUNT(*) FILTER (WHERE was_correct),
                           COALESCE(MAX(ability_peak), %s),
                           (SELECT ability_after
                            FROM account_math_attempts
                            WHERE account_id = %s
                            ORDER BY created_at DESC, id DESC
                            LIMIT 1),
                           MAX(created_at)
                    FROM account_math_attempts
                    WHERE account_id = %s
                    """,
                    (adaptive.INITIAL_ABILITY, account_id, account_id),
                )
                stats = cur.fetchone()
                cur.execute(
                    """
                    SELECT difficulty, was_correct, created_at
                    FROM account_math_attempts
                    WHERE account_id = %s
                    ORDER BY created_at DESC, id DESC
                    LIMIT 10
                    """,
                    (account_id,),
                )
                recent_attempts = cur.fetchall()
    except Exception:
        app.logger.exception('Failed loading learner account dashboard.')
        return render_template(
            'account_dashboard.html',
            account=None,
            progress=None,
            recent_attempts=[],
            error_message='We could not load your account data right now. Please try again.',
        ), 503

    attempt_count, correct_count, peak_ability, current_ability, last_activity = stats
    current_ability = current_ability if current_ability is not None else adaptive.INITIAL_ABILITY
    progress = {
        'attempt_count': attempt_count,
        'correct_count': correct_count,
        'accuracy': round(correct_count * 100 / attempt_count) if attempt_count else 0,
        'peak_tier': adaptive.ability_to_tier(peak_ability),
        'current_tier': adaptive.ability_to_tier(current_ability),
        'last_activity': last_activity,
    }
    return render_template(
        'account_dashboard.html',
        account={
            'id': account[0],
            'display_name': student_display_name(account[1]),
            'created_at': account[2],
            'last_login_at': account[3],
            'favorite_subject': account[4],
            'learning_goal': account[5],
            'profile_color': account[6],
            'profile_public': account[7],
            'coin_balance': account[8],
            'last_daily_bonus_date': account[9],
            'favorite_planet': account[10],
            'favorite_pet': account[11],
        },
        progress=progress,
        recent_attempts=recent_attempts,
        signup_coin_bonus=SIGNUP_COIN_BONUS,
        daily_login_coin_bonus=DAILY_LOGIN_COIN_BONUS,
        profile_planets=PROFILE_PLANETS,
        profile_pets=PROFILE_PETS,
        error_message=None,
    )


@app.route('/teacher/students')
@login_required
def teacher_students():
    """Show saved learner progress only to the configured teacher account."""
    if not is_teacher_account():
        abort(403)

    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1 FROM learning_accounts WHERE id = %s", (session['account_id'],))
                if cur.fetchone() is None:
                    session.clear()
                    return redirect(url_for('account_login'))
                cur.execute(
                    """
                    SELECT a.id, a.display_name, a.last_login_at,
                           COALESCE(m.attempt_count, 0), COALESCE(m.correct_count, 0),
                           m.last_attempt, COALESCE(g.game_count, 0)
                    FROM learning_accounts a
                    LEFT JOIN (
                        SELECT account_id, COUNT(*) AS attempt_count,
                               COUNT(*) FILTER (WHERE was_correct) AS correct_count,
                               MAX(created_at) AS last_attempt
                        FROM account_math_attempts GROUP BY account_id
                    ) m ON m.account_id = a.id
                    LEFT JOIN (
                        SELECT account_id, COUNT(*) AS game_count
                        FROM account_game_scores GROUP BY account_id
                    ) g ON g.account_id = a.id
                    WHERE a.id <> %s
                    ORDER BY LOWER(a.display_name), a.id
                    """,
                    (session['account_id'],),
                )
                rows = cur.fetchall()
                cur.execute(
                    """
                    SELECT account_id, game_key, score, created_at
                    FROM account_game_scores
                    WHERE account_id <> %s
                    ORDER BY account_id, game_key
                    """,
                    (session['account_id'],),
                )
                game_rows = cur.fetchall()
        games_by_account = {}
        for account_id, game_key, score, updated_at in game_rows:
            games_by_account.setdefault(account_id, []).append({
                'name': LEADERBOARD_GAMES.get(game_key, game_key),
                'score': score,
                'updated_at': updated_at,
            })
        students = []
        for account_id, name, last_login, attempts, correct, last_attempt, game_count in rows:
            students.append({
                'name': student_display_name(name),
                'last_login': last_login,
                'attempts': attempts,
                'correct': correct,
                'incorrect': attempts - correct,
                'accuracy': round(100 * correct / attempts) if attempts else None,
                'last_attempt': last_attempt,
                'game_count': game_count,
                'games': games_by_account.get(account_id, []),
            })
        response = app.make_response(render_template(
            'teacher_students.html', students=students, error_message=None,
        ))
    except Exception:
        app.logger.exception('Failed loading teacher student dashboard.')
        response = app.make_response((render_template(
            'teacher_students.html', students=[], error_message='Could not load student progress. Please try again.',
        ), 503))
    response.headers['Cache-Control'] = 'no-store'
    return response


def ensure_starter_character_inventory(cur, account_id):
    """Grant the free starter explorers to accounts that open Character Port."""
    for character_id in ('nova-cadet', 'rover-scout', 'alien-explorer'):
        cur.execute(
            """
            INSERT INTO account_character_inventory
                (account_id, item_type, item_key, slot, is_equipped)
            VALUES (%s, 'character', %s, 'character', %s)
            ON CONFLICT (account_id, item_type, item_key) DO NOTHING
            """,
            (account_id, character_id, character_id == 'nova-cadet'),
        )


def fetch_account_character_state(cur, account_id):
    cur.execute(
        "SELECT coin_balance, prize_tickets FROM learning_accounts WHERE id = %s",
        (account_id,),
    )
    account = cur.fetchone()
    if account is None:
        return None

    cur.execute(
        """
        SELECT item_type, item_key, slot, is_equipped
        FROM account_character_inventory
        WHERE account_id = %s
        """,
        (account_id,),
    )
    owned = {'character': [], 'gear': [], 'pet': []}
    equipped = {'character': None, 'gear': {}, 'pet': None}
    for item_type, item_key, slot, is_equipped in cur.fetchall():
        owned[item_type].append(item_key)
        if not is_equipped:
            continue
        if item_type == 'gear':
            equipped['gear'][slot] = item_key
        else:
            equipped[item_type] = item_key
    return {'coins': account[0], 'prize_tickets': account[1], 'owned': owned, 'equipped': equipped}


@app.route('/api/account/character/prize', methods=['POST'])
@login_required
def redeem_character_prize():
    """Exchange tickets for companion gear, without charging for owned gear."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    item_key = request.form.get('item_key', '')
    if item_key not in PRIZE_GEAR:
        return jsonify({'error': 'Choose a valid prize.'}), 400
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT prize_tickets FROM learning_accounts WHERE id = %s FOR UPDATE",
                    (session['account_id'],),
                )
                account = cur.fetchone()
                if account is None:
                    return jsonify({'error': 'Account not found.'}), 404
                cur.execute(
                    "SELECT 1 FROM account_character_inventory WHERE account_id = %s AND item_type = %s AND item_key = %s",
                    (session['account_id'], 'gear', item_key),
                )
                if cur.fetchone():
                    return jsonify({'error': 'You already own this prize.'}), 409
                if account[0] < PRIZE_TICKET_COST:
                    return jsonify({'error': 'You need more prize tickets.'}), 400
                cur.execute(
                    "UPDATE learning_accounts SET prize_tickets = prize_tickets - %s WHERE id = %s",
                    (PRIZE_TICKET_COST, session['account_id']),
                )
                cur.execute(
                    """
                    INSERT INTO account_character_inventory
                        (account_id, item_type, item_key, slot, is_equipped)
                    VALUES (%s, %s, %s, %s, FALSE)
                    """,
                    (session['account_id'], 'gear', item_key, GEAR_SHOP_ITEMS[item_key][0]),
                )
                state_data = fetch_account_character_state(cur, session['account_id'])
                conn.commit()
        return jsonify(state_data)
    except Exception:
        app.logger.exception('Failed redeeming companion prize.')
        return jsonify({'error': 'Could not redeem your prize right now.'}), 503


@app.route('/api/account/character', methods=['GET'])
@login_required
def account_character_state():
    """Return a signed-in learner's persistent wallet and character inventory."""
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                ensure_starter_character_inventory(cur, session['account_id'])
                state_data = fetch_account_character_state(cur, session['account_id'])
                if state_data is None:
                    session.clear()
                    return jsonify({'error': 'Account not found.'}), 404
                conn.commit()
        return jsonify(state_data)
    except Exception:
        app.logger.exception('Failed loading learner character inventory.')
        return jsonify({'error': 'Could not load your character inventory.'}), 503


@app.route('/api/account/character/action', methods=['POST'])
@login_required
def account_character_action():
    """Purchase, equip, or unequip a catalog item using the account wallet."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')

    item_type = request.form.get('item_type', '')
    item_key = request.form.get('item_key', '')
    action = request.form.get('action', '')
    if item_type == 'character':
        catalog = CHARACTER_SHOP_ITEMS
        item = catalog.get(item_key)
        slot, cost = (item[1], item[2]) if item else (None, None)
    elif item_type == 'gear':
        item = GEAR_SHOP_ITEMS.get(item_key)
        slot, cost = item if item else (None, None)
    elif item_type == 'pet':
        item = PET_SHOP_ITEMS.get(item_key)
        slot, cost = item if item else (None, None)
    else:
        item = None
        slot, cost = None, None

    if item is None or action not in {'buy', 'buy_only', 'equip', 'unequip'}:
        return jsonify({'error': 'Choose a valid character item and action.'}), 400

    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT coin_balance FROM learning_accounts WHERE id = %s FOR UPDATE",
                    (session['account_id'],),
                )
                account = cur.fetchone()
                if account is None:
                    session.clear()
                    return jsonify({'error': 'Account not found.'}), 404

                ensure_starter_character_inventory(cur, session['account_id'])
                cur.execute(
                    """
                    SELECT 1 FROM account_character_inventory
                    WHERE account_id = %s AND item_type = %s AND item_key = %s
                    """,
                    (session['account_id'], item_type, item_key),
                )
                already_owned = cur.fetchone() is not None

                if action in {'buy', 'buy_only'} and not already_owned:
                    if account[0] < cost:
                        return jsonify({'error': 'Not enough coins for that item.'}), 400
                    cur.execute(
                        """
                        UPDATE learning_accounts
                        SET coin_balance = coin_balance - %s
                        WHERE id = %s
                        """,
                        (cost, session['account_id']),
                    )
                    cur.execute(
                        """
                        INSERT INTO account_character_inventory
                            (account_id, item_type, item_key, slot)
                        VALUES (%s, %s, %s, %s)
                        """,
                        (session['account_id'], item_type, item_key, slot),
                    )
                    if action == 'buy':
                        action = 'equip'
                elif action in {'equip', 'unequip'} and not already_owned:
                    return jsonify({'error': 'Buy this item before equipping it.'}), 400

                if action in {'equip', 'unequip'}:
                    if action == 'equip':
                        cur.execute(
                            """
                            UPDATE account_character_inventory
                            SET is_equipped = FALSE
                            WHERE account_id = %s AND slot = %s
                            """,
                            (session['account_id'], slot),
                        )
                    cur.execute(
                        """
                        UPDATE account_character_inventory
                        SET is_equipped = %s
                        WHERE account_id = %s AND item_type = %s AND item_key = %s
                        """,
                        (
                            action == 'equip',
                            session['account_id'],
                            item_type,
                            item_key,
                        ),
                    )
                state_data = fetch_account_character_state(cur, session['account_id'])
                conn.commit()
        return jsonify(state_data)
    except Exception:
        app.logger.exception('Failed updating learner character inventory.')
        return jsonify({'error': 'Could not update your character right now.'}), 503


@app.route('/api/pet-planet', methods=['GET'])
@login_required
def pet_planet_state():
    """Show all account-owned pets without exposing their owners' identities."""
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO pet_planet_pets (account_id, item_key)
                    SELECT i.account_id, i.item_key FROM account_character_inventory i
                    WHERE i.item_type = 'pet' AND NOT EXISTS (
                        SELECT 1 FROM pet_planet_pets p
                        WHERE p.account_id = i.account_id AND p.item_key = i.item_key
                    )
                    ON CONFLICT (account_id, item_key) DO NOTHING
                    """
                )
                cur.execute(
                    """
                    SELECT p.id, p.item_key, p.color, p.pats, p.plays,
                           p.treats, p.toys, p.account_id = %s
                    FROM pet_planet_pets p
                    JOIN account_character_inventory i
                      ON i.account_id = p.account_id AND i.item_key = p.item_key
                     AND i.item_type = 'pet'
                    ORDER BY p.id
                    """,
                    (session['account_id'],),
                )
                pets = [
                    dict(zip(('id', 'kind', 'color', 'pats', 'plays', 'treats', 'toys', 'mine'), row))
                    for row in cur.fetchall()
                ]
                cur.execute("SELECT coin_balance FROM learning_accounts WHERE id = %s", (session['account_id'],))
                account = cur.fetchone()
                if account is None:
                    session.clear()
                    return jsonify({'error': 'Account not found.'}), 404
                conn.commit()
        return jsonify({'pets': pets, 'coins': account[0]})
    except Exception:
        app.logger.exception('Failed loading Pet Planet.')
        return jsonify({'error': 'Could not load Pet Planet right now.'}), 503


def valid_pet_studio_appearance(appearance):
    """Validate the bounded, non-identifying data stored for a studio companion."""
    required_keys = {
        'species', 'color', 'eyeStyle', 'noseStyle', 'mouthStyle', 'morph', 'gear', 'section',
    }
    if (
        not isinstance(appearance, dict)
        or set(appearance) not in (required_keys, required_keys | {'meadowGrid'})
    ):
        return False
    if (
        not isinstance(appearance['species'], str)
        or appearance['species'] not in PET_STUDIO_SPECIES
        or not isinstance(appearance['color'], str)
        or not re.fullmatch(r'#[0-9a-fA-F]{6}', appearance['color'])
        or not isinstance(appearance['eyeStyle'], str)
        or appearance['eyeStyle'] not in PET_STUDIO_EYES
        or not isinstance(appearance['noseStyle'], str)
        or appearance['noseStyle'] not in PET_STUDIO_NOSES
        or not isinstance(appearance['mouthStyle'], str)
        or appearance['mouthStyle'] not in PET_STUDIO_MOUTHS
        or not isinstance(appearance['section'], str)
        or appearance['section'] not in PET_STUDIO_SECTIONS
    ):
        return False
    morph = appearance['morph']
    if not isinstance(morph, dict) or set(morph) != PET_STUDIO_MORPHS:
        return False
    if any(type(value) not in (int, float) or not 0.6 <= value <= 1.5 for value in morph.values()):
        return False
    gear = appearance['gear']
    valid_gear = (
        isinstance(gear, dict)
        and set(gear) == set(PET_STUDIO_GEAR)
        and all(
            value is None or (isinstance(value, str) and value in PET_STUDIO_GEAR[slot])
            for slot, value in gear.items()
        )
    )
    if not valid_gear:
        return False
    if 'meadowGrid' not in appearance:
        return True

    grid = appearance['meadowGrid']
    if not isinstance(grid, dict) or len(grid) > 64:
        return False
    allowed_decor = {'bed', 'bowls', 'flowers', 'stones', 'hoop', 'lantern', 'tree'}
    allowed_rotations = (0, math.pi / 2, math.pi, 3 * math.pi / 2)
    for cell, entry in grid.items():
        if not isinstance(cell, str) or not re.fullmatch(r'[0-7]_[0-7]', cell):
            return False
        if (
            not isinstance(entry, dict)
            or set(entry) != {'type', 'rotY'}
            or entry['type'] not in allowed_decor
            or type(entry['rotY']) not in (int, float)
            or not any(abs(entry['rotY'] - rotation) < 1e-6 for rotation in allowed_rotations)
        ):
            return False
    return True


@app.route('/api/pet-studio/profile', methods=['GET', 'POST'])
@login_required
def pet_studio_profile():
    """Read or save a companion against the signed-in learner's account."""
    appearance = None
    if request.method == 'POST':
        if not valid_csrf_token(request.form.get('csrf_token', '')):
            abort(400, description='This form expired. Please refresh and try again.')
        try:
            appearance = json.loads(request.form.get('appearance', ''))
        except (ValueError, TypeError):
            return jsonify({'error': 'Choose a valid companion appearance.'}), 400
        if not valid_pet_studio_appearance(appearance):
            return jsonify({'error': 'Choose a valid companion appearance.'}), 400

    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                if request.method == 'POST':
                    cur.execute(
                        """
                        SELECT item_key FROM account_character_inventory
                        WHERE account_id = %s AND item_type = 'gear'
                        """,
                        (session['account_id'],),
                    )
                    owned = {row[0] for row in cur.fetchall()}
                    if any(item is not None and item not in owned for item in appearance['gear'].values()):
                        return jsonify({'error': 'Buy gear before saving it on your companion.'}), 403
                    cur.execute(
                        """
                        INSERT INTO account_pet_studio (account_id, appearance)
                        VALUES (%s, %s::jsonb)
                        ON CONFLICT (account_id) DO UPDATE
                        SET appearance = EXCLUDED.appearance, updated_at = NOW()
                        """,
                        (session['account_id'], json.dumps(appearance)),
                    )
                    conn.commit()
                else:
                    cur.execute(
                        "SELECT appearance FROM account_pet_studio WHERE account_id = %s",
                        (session['account_id'],),
                    )
                    row = cur.fetchone()
                    appearance = row[0] if row else None
        return jsonify({'appearance': appearance})
    except Exception:
        app.logger.exception('Failed updating companion studio profile.')
        return jsonify({'error': 'Could not access your companion profile. Please try again.'}), 503


@app.route('/api/pet-studio/meadow', methods=['GET'])
@login_required
def pet_studio_meadow():
    """Return anonymous saved companions for a self-selected meadow section."""
    section = request.args.get('section', '')
    if section not in PET_STUDIO_SECTIONS:
        return jsonify({'error': 'Choose a valid meadow section.'}), 400
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT appearance, account_id = %s
                    FROM account_pet_studio
                    WHERE appearance->>'section' = %s
                    ORDER BY account_id
                    LIMIT 100
                    """,
                    (session['account_id'], section),
                )
                pets = [{'appearance': row[0], 'mine': row[1]} for row in cur.fetchall()]
        return jsonify({'pets': pets})
    except Exception:
        app.logger.exception('Failed loading companion studio meadow.')
        return jsonify({'error': 'Could not load the meadow. Please try again.'}), 503


@app.route('/api/pet-studio/presence', methods=['POST'])
@login_required
def pet_studio_presence():
    """Share only opted-in, short-lived positions and first names with active peers."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    action = request.form.get('action', '')
    if action not in {'join', 'update', 'wave', 'leave'}:
        return jsonify({'error': 'Choose a valid presence action.'}), 400
    presence_id = request.form.get('presence_id', '')
    if action != 'join' and not re.fullmatch(r'[a-f0-9]{32}', presence_id):
        return jsonify({'error': 'Your live session expired. Join again.'}), 400
    if action != 'leave':
        section = request.form.get('section', '')
        color = request.form.get('color', '')
        try:
            x = float(request.form.get('x', ''))
            z = float(request.form.get('z', ''))
            heading = float(request.form.get('heading', ''))
        except (ValueError, TypeError):
            return jsonify({'error': 'Invalid meadow position.'}), 400
        if (
            section not in PET_STUDIO_SECTIONS
            or not re.fullmatch(r'#[0-9a-fA-F]{6}', color)
            or not all(math.isfinite(value) for value in (x, z, heading))
            or not -35 <= x <= 35 or not -35 <= z <= 35
            or not -math.pi <= heading <= math.pi
        ):
            return jsonify({'error': 'Invalid meadow position or section.'}), 400
    try:
        if action == 'join':
            ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute("DELETE FROM account_pet_meadow_presence WHERE last_seen < NOW() - INTERVAL '45 seconds'")
                if action == 'leave':
                    cur.execute(
                        "DELETE FROM account_pet_meadow_presence WHERE account_id = %s AND presence_id = %s",
                        (session['account_id'], presence_id),
                    )
                    conn.commit()
                    response = jsonify({'ok': True})
                else:
                    if action == 'join':
                        presence_id = secrets.token_hex(16)
                        first_name = student_display_name(session.get('account_name')).split()[0][:32]
                        cur.execute(
                            """
                            INSERT INTO account_pet_meadow_presence
                                (account_id, presence_id, first_name, section, x, z, heading, suit_color, last_seen)
                            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, NOW())
                            ON CONFLICT (account_id) DO UPDATE
                            SET presence_id = EXCLUDED.presence_id, first_name = EXCLUDED.first_name,
                                section = EXCLUDED.section, x = EXCLUDED.x, z = EXCLUDED.z,
                                heading = EXCLUDED.heading, suit_color = EXCLUDED.suit_color,
                                wave_until = NULL, last_seen = NOW()
                            """,
                            (session['account_id'], presence_id, first_name, section, x, z, heading, color),
                        )
                    else:
                        cur.execute(
                            """
                            UPDATE account_pet_meadow_presence
                            SET section = %s, x = %s, z = %s, heading = %s, suit_color = %s,
                                wave_until = CASE WHEN %s = 'wave' THEN NOW() + INTERVAL '5 seconds' ELSE wave_until END,
                                last_seen = NOW()
                            WHERE account_id = %s AND presence_id = %s
                            RETURNING presence_id
                            """,
                            (section, x, z, heading, color, action, session['account_id'], presence_id),
                        )
                        if cur.fetchone() is None:
                            conn.commit()
                            return jsonify({'error': 'Your live session expired. Join again.'}), 409
                    cur.execute(
                        """
                        SELECT presence_id, first_name, x, z, heading, suit_color, wave_until > NOW()
                        FROM account_pet_meadow_presence
                        WHERE section = %s AND account_id != %s AND last_seen >= NOW() - INTERVAL '45 seconds'
                        ORDER BY last_seen DESC LIMIT 50
                        """,
                        (section, session['account_id']),
                    )
                    players = [
                        dict(zip(('id', 'name', 'x', 'z', 'heading', 'color', 'waving'), (*row[:6], bool(row[6]))))
                        for row in cur.fetchall()
                    ]
                    conn.commit()
                    response = jsonify({'presence_id': presence_id, 'players': players})
        response.headers['Cache-Control'] = 'no-store'
        return response
    except Exception:
        app.logger.exception('Failed updating meadow presence.')
        return jsonify({'error': 'Live meadow is unavailable. Try again.'}), 503


@app.route('/api/pet-studio/gems', methods=['GET', 'POST'])
@login_required
def pet_studio_gems():
    """Track daily meadow gems and credit the existing account wallet once each."""
    gem = None
    if request.method == 'POST':
        if not valid_csrf_token(request.form.get('csrf_token', '')):
            abort(400, description='This form expired. Please refresh and try again.')
        gem = request.form.get('gem', '')
        if gem not in PET_MEADOW_GEMS:
            return jsonify({'error': 'Choose a valid meadow gem.'}), 400
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                if request.method == 'GET':
                    cur.execute(
                        """
                        SELECT gem_key FROM account_pet_meadow_gems
                        WHERE account_id = %s AND collected_on = CURRENT_DATE
                        """,
                        (session['account_id'],),
                    )
                    return jsonify({'collected': [row[0] for row in cur.fetchall()]})
                cur.execute(
                    """
                    INSERT INTO account_pet_meadow_gems (account_id, gem_key, collected_on)
                    VALUES (%s, %s, CURRENT_DATE)
                    ON CONFLICT (account_id, gem_key) DO UPDATE
                    SET collected_on = EXCLUDED.collected_on
                    WHERE account_pet_meadow_gems.collected_on < CURRENT_DATE
                    RETURNING gem_key
                    """,
                    (session['account_id'], gem),
                )
                awarded = cur.fetchone() is not None
                cur.execute(
                    """
                    UPDATE learning_accounts SET coin_balance = coin_balance + %s
                    WHERE id = %s RETURNING coin_balance
                    """,
                    (int(awarded), session['account_id']),
                )
                account = cur.fetchone()
                if account is None:
                    return jsonify({'error': 'Account not found.'}), 404
                conn.commit()
        return jsonify({'coins_awarded': int(awarded), 'coin_balance': account[0]})
    except Exception:
        app.logger.exception('Failed collecting meadow gem.')
        return jsonify({'error': 'Could not collect this gem. Please try again.'}), 503


@app.route('/api/pet-studio/math', methods=['POST'])
@login_required
def pet_studio_math():
    """Issue a one-use challenge or award coins for its server-checked answer."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    action = request.form.get('action', '')
    if action not in {'new', 'answer'}:
        return jsonify({'error': 'Choose a valid math action.'}), 400
    answer = None
    if action == 'answer':
        try:
            answer = int(request.form.get('answer', ''))
        except (ValueError, TypeError):
            return jsonify({'error': 'Enter a whole number.'}), 400
        if not -2147483648 <= answer <= 2147483647:
            return jsonify({'error': 'Enter a whole number within range.'}), 400
        token = request.form.get('token', '')
        if not re.fullmatch(r'[a-f0-9]{32}', token):
            return jsonify({'error': 'This question expired. Get a new question.'}), 400
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                if action == 'new':
                    number = secrets.randbelow(12) + 1
                    offset = secrets.randbelow(10) + 1
                    multiplier = secrets.randbelow(4) + 2
                    if secrets.randbelow(2):
                        prompt = f'Solve for x: {multiplier}x + {offset} = {multiplier * number + offset}.'
                        correct = number
                    else:
                        prompt = f'What is the smallest whole number x such that x - {offset} > {number}?'
                        correct = number + offset + 1
                    token = secrets.token_hex(16)
                    cur.execute(
                        """
                        INSERT INTO account_pet_math_challenges (account_id, token, answer, expires_at)
                        VALUES (%s, %s, %s, NOW() + INTERVAL '15 minutes')
                        ON CONFLICT (account_id) DO UPDATE
                        SET token = EXCLUDED.token, answer = EXCLUDED.answer, expires_at = EXCLUDED.expires_at
                        """,
                        (session['account_id'], token, correct),
                    )
                    conn.commit()
                    return jsonify({'token': token, 'question': prompt})
                cur.execute(
                    """
                    DELETE FROM account_pet_math_challenges
                    WHERE account_id = %s AND token = %s AND answer = %s AND expires_at > NOW()
                    RETURNING account_id
                    """,
                    (session['account_id'], token, answer),
                )
                if cur.fetchone() is None:
                    cur.execute(
                        """
                        SELECT 1 FROM account_pet_math_challenges
                        WHERE account_id = %s AND token = %s AND expires_at > NOW()
                        """,
                        (session['account_id'], token),
                    )
                    if cur.fetchone():
                        return jsonify({'error': 'Not quite. Try again.'}), 400
                    return jsonify({'error': 'This question expired or was already completed. Get a new question.'}), 409
                cur.execute(
                    """
                    UPDATE learning_accounts SET coin_balance = coin_balance + %s
                    WHERE id = %s RETURNING coin_balance
                    """,
                    (5, session['account_id']),
                )
                account = cur.fetchone()
                if account is None:
                    return jsonify({'error': 'Account not found.'}), 404
                conn.commit()
        return jsonify({'coin_balance': account[0], 'coins_awarded': 5})
    except Exception:
        app.logger.exception('Failed processing companion studio math challenge.')
        return jsonify({'error': 'Could not process your math challenge. Please try again.'}), 503


@app.route('/api/pet-planet/pets/<int:pet_id>', methods=['POST'])
@login_required
def pet_planet_pet_action(pet_id):
    """Interact with a pet, or customize and buy care for one's own pet."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    action = request.form.get('action', '')
    color = request.form.get('color', '')
    if action not in PET_PLANET_ACTION_COSTS and action != 'color':
        return jsonify({'error': 'Choose a valid pet activity.'}), 400
    if action == 'color' and color not in PET_PLANET_COLORS:
        return jsonify({'error': 'Choose a valid color.'}), 400

    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT p.account_id FROM pet_planet_pets p
                    JOIN account_character_inventory i
                      ON i.account_id = p.account_id AND i.item_key = p.item_key
                     AND i.item_type = 'pet'
                    WHERE p.id = %s FOR UPDATE OF p
                    """,
                    (pet_id,),
                )
                pet = cur.fetchone()
                if pet is None:
                    return jsonify({'error': 'Pet not found.'}), 404
                if action in {'color', 'treat', 'toy'} and pet[0] != session['account_id']:
                    return jsonify({'error': 'Only the owner can do that.'}), 403
                if action == 'color':
                    cur.execute("UPDATE pet_planet_pets SET color = %s WHERE id = %s", (color, pet_id))
                else:
                    cost = PET_PLANET_ACTION_COSTS[action]
                    if cost:
                        cur.execute(
                            """
                            UPDATE learning_accounts SET coin_balance = coin_balance - %s
                            WHERE id = %s AND coin_balance >= %s RETURNING coin_balance
                            """,
                            (cost, session['account_id'], cost),
                        )
                        if cur.fetchone() is None:
                            return jsonify({'error': 'Not enough coins for that activity.'}), 400
                    # The column name is selected only from the fixed action catalog.
                    column = {'pat': 'pats', 'play': 'plays', 'treat': 'treats', 'toy': 'toys'}[action]
                    cur.execute(f"UPDATE pet_planet_pets SET {column} = {column} + 1 WHERE id = %s", (pet_id,))
                conn.commit()
        return jsonify({'ok': True})
    except Exception:
        app.logger.exception('Failed updating Pet Planet pet.')
        return jsonify({'error': 'Could not update that pet right now.'}), 503


@app.route('/api/account/coins', methods=['GET'])
@login_required
def account_coin_balance():
    """Return the signed-in learner's current wallet balance."""
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT coin_balance FROM learning_accounts WHERE id = %s",
                    (session['account_id'],),
                )
                account = cur.fetchone()
        if account is None:
            return jsonify({'error': 'Account not found.'}), 404
        return jsonify({'coin_balance': account[0]})
    except Exception:
        app.logger.exception('Failed loading learner coin balance.')
        return jsonify({'error': 'Could not load your coin balance.'}), 503


@app.route('/api/account/coins/unit-unlock', methods=['POST'])
@login_required
def spend_account_coins_on_unit():
    """Deduct coins once when a learner unlocks a Quest Map unit."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    try:
        unit_id = int(request.form.get('unit_id', ''))
    except (TypeError, ValueError):
        return jsonify({'error': 'Choose a valid Quest Map unit.'}), 400
    if unit_id not in range(2, 11):
        return jsonify({'error': 'Choose a valid Quest Map unit.'}), 400

    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT coin_balance FROM learning_accounts WHERE id = %s FOR UPDATE",
                    (session['account_id'],),
                )
                account = cur.fetchone()
                if account is None:
                    return jsonify({'error': 'Account not found.'}), 404
                cur.execute(
                    """
                    SELECT 1 FROM account_map_unit_unlocks
                    WHERE account_id = %s AND unit_id = %s
                    """,
                    (session['account_id'], unit_id),
                )
                already_unlocked = cur.fetchone() is not None
                if not already_unlocked:
                    if account[0] < QUEST_UNIT_UNLOCK_COST:
                        return jsonify({'error': 'Not enough coins to unlock that unit.'}), 400
                    cur.execute(
                        """
                        UPDATE learning_accounts
                        SET coin_balance = coin_balance - %s
                        WHERE id = %s
                        """,
                        (QUEST_UNIT_UNLOCK_COST, session['account_id']),
                    )
                    cur.execute(
                        """
                        INSERT INTO account_map_unit_unlocks
                            (account_id, unit_id, coins_spent)
                        VALUES (%s, %s, %s)
                        ON CONFLICT (account_id, unit_id) DO NOTHING
                        """,
                        (session['account_id'], unit_id, QUEST_UNIT_UNLOCK_COST),
                    )
                cur.execute(
                    "SELECT coin_balance FROM learning_accounts WHERE id = %s",
                    (session['account_id'],),
                )
                balance = cur.fetchone()[0]
                conn.commit()
        return jsonify({
            'ok': True,
            'coins_spent': 0 if already_unlocked else QUEST_UNIT_UNLOCK_COST,
            'coin_balance': balance,
        })
    except Exception:
        app.logger.exception('Failed spending learner coins on a Quest Map unit.')
        return jsonify({'error': 'Could not unlock that unit right now.'}), 503


@app.route('/leaderboards')
@login_required
def leaderboards():
    """Show best saved scores for each supported learning game."""
    selected_game = request.args.get('game', 'math-practice')
    if selected_game not in LEADERBOARD_GAMES:
        abort(404)
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                if selected_game == 'math-practice':
                    cur.execute(
                        """
                        SELECT a.id, a.display_name, a.profile_public,
                               COUNT(*) FILTER (WHERE p.was_correct) AS best_score
                        FROM learning_accounts a
                        JOIN account_math_attempts p ON p.account_id = a.id
                        GROUP BY a.id, a.display_name, a.profile_public
                        ORDER BY best_score DESC, LOWER(a.display_name)
                        LIMIT 50
                        """
                    )
                else:
                    cur.execute(
                        """
                        SELECT s.account_id, a.display_name, a.profile_public,
                               MAX(s.score) AS best_score
                        FROM account_game_scores s
                        JOIN learning_accounts a ON a.id = s.account_id
                        WHERE s.game_key = %s
                        GROUP BY s.account_id, a.display_name, a.profile_public
                        ORDER BY best_score DESC, MIN(s.created_at) ASC, LOWER(a.display_name)
                        LIMIT 50
                        """,
                        (selected_game,),
                    )
                scores = [
                    (row[0], student_display_name(row[1]), row[2], row[3])
                    for row in cur.fetchall()
                ]
    except Exception:
        app.logger.exception('Failed loading game leaderboard.')
        return render_template(
            'leaderboards.html',
            games=LEADERBOARD_GAMES,
            selected_game=selected_game,
            scores=[],
            error_message='We could not load the leaderboard right now.',
        ), 503
    return render_template(
        'leaderboards.html',
        games=LEADERBOARD_GAMES,
        selected_game=selected_game,
        scores=scores,
        error_message=None,
    )


@app.route('/api/leaderboards/scores', methods=['POST'])
@login_required
def save_game_score():
    """Save a best score and award a daily game-specific coin and ticket prize."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    game_key = request.form.get('game_key', '')
    try:
        score = int(request.form.get('score', ''))
    except (TypeError, ValueError):
        return jsonify({'error': 'Score must be a whole number.'}), 400
    if game_key not in GAME_COIN_REWARDS or not 1 <= score <= 1_000_000:
        return jsonify({'error': 'Invalid game or score.'}), 400
    if game_key == 'final-boss':
        try:
            completed, required = boss_progress(session['account_id'])
        except Exception:
            app.logger.exception('Failed to check final boss reward eligibility.')
            return jsonify({'error': 'Could not check boss progress right now.'}), 503
        if len(completed) < required:
            return jsonify({'error': 'Unlock the final boss before recording a result.'}), 403
    game_reward = GAME_COIN_REWARDS[game_key]
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO account_game_scores (account_id, game_key, score)
                    VALUES (%s, %s, %s)
                    ON CONFLICT (account_id, game_key)
                    DO UPDATE SET score = GREATEST(account_game_scores.score, EXCLUDED.score),
                                  created_at = NOW()
                    """,
                    (session['account_id'], game_key, score),
                )
                cur.execute(
                    """
                    INSERT INTO account_game_coin_rewards
                        (account_id, game_key, reward_date, coins_awarded)
                    VALUES (%s, %s, (NOW() AT TIME ZONE 'UTC')::date, %s)
                    ON CONFLICT (account_id, game_key, reward_date) DO NOTHING
                    RETURNING account_id
                    """,
                    (session['account_id'], game_key, game_reward),
                )
                reward = cur.fetchone()
                coins_awarded = game_reward if reward else 0
                tickets_awarded = 1 if reward else 0
                if reward:
                    cur.execute(
                        """
                        UPDATE learning_accounts
                        SET coin_balance = coin_balance + %s,
                            prize_tickets = prize_tickets + 1
                        WHERE id = %s
                        """,
                        (coins_awarded, session['account_id']),
                    )
                cur.execute(
                    "SELECT coin_balance, prize_tickets FROM learning_accounts WHERE id = %s",
                    (session['account_id'],),
                )
                coin_balance, prize_tickets = cur.fetchone()
                conn.commit()
    except Exception:
        app.logger.exception('Failed saving game score.')
        return jsonify({'error': 'Could not save your score right now.'}), 503
    return jsonify({
        'ok': True,
        'coins_awarded': coins_awarded,
        'coin_balance': coin_balance,
        'tickets_awarded': tickets_awarded,
        'prize_tickets': prize_tickets,
    })


def boss_progress(account_id):
    """Load automatic completions and calculate the current threshold."""
    ensure_account_tables()
    with closing(get_db_connection()) as conn:
        with conn.cursor() as cur:
            cur.execute(
                'SELECT game_key FROM account_boss_automatic_completions WHERE account_id = %s',
                (account_id,),
            )
            completed = {row[0] for row in cur.fetchall()} & BOSS_GAMES.keys()
    required = math.ceil(len(BOSS_GAMES) * BOSS_UNLOCK_PERCENT / 100)
    return completed, required


def record_boss_completion(account_id, game_key):
    """Persist an automatic completion for an account."""
    ensure_account_tables()
    with closing(get_db_connection()) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO account_boss_automatic_completions (account_id, game_key)
                VALUES (%s, %s) ON CONFLICT (account_id, game_key) DO NOTHING
                """,
                (account_id, game_key),
            )
            conn.commit()


@app.route('/final-boss-planet')
def final_boss_planet():
    """Show the boss unlock requirements and automatic progress."""
    completed = set()
    required = math.ceil(len(BOSS_GAMES) * BOSS_UNLOCK_PERCENT / 100)
    if session.get('account_id'):
        try:
            completed, required = boss_progress(session['account_id'])
        except Exception:
            app.logger.exception('Failed to load final boss progress.')
            return 'Could not load boss progress. Please try again later.', 503
    groups = {}
    for key, game in BOSS_GAMES.items():
        groups.setdefault(game['group'], []).append({'key': key, **game})
    return render_template(
        'final_boss_planet.html', groups=groups, completed=completed,
        required=required, total=len(BOSS_GAMES), percent=BOSS_UNLOCK_PERCENT,
    )


@app.route('/api/final-boss/completion', methods=['POST'])
@login_required
def update_final_boss_completion():
    """Save a browser game completion; browser reports are not independently verified."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')
    game_key = request.form.get('game_key', '')
    action = request.form.get('action', '')
    if game_key not in BOSS_GAMES or game_key == 'math-practice' or action != 'complete':
        return jsonify({'error': 'Choose a valid objective and action.'}), 400
    try:
        record_boss_completion(session['account_id'], game_key)
        completed, required = boss_progress(session['account_id'])
    except Exception:
        app.logger.exception('Failed to save final boss progress.')
        return jsonify({'error': 'Could not save boss progress. Please try again.'}), 503
    return jsonify({'completed': len(completed), 'required': required, 'unlocked': len(completed) >= required})


@app.route('/final-boss-arena')
@login_required
def final_boss_arena():
    """Enforce the progress gate before serving the final fight."""
    try:
        completed, required = boss_progress(session['account_id'])
    except Exception:
        app.logger.exception('Failed to check final boss progress.')
        return 'Could not check boss progress. Please try again later.', 503
    if len(completed) < required:
        return redirect(url_for('final_boss_planet'))
    return render_template('final_boss_arena.html')


@app.route('/api/account/coins/quest-topic', methods=['POST'])
@login_required
def award_quest_topic_coins():
    """Award the fixed one-time coin amount for a completed Quest Map topic."""
    if not valid_csrf_token(request.form.get('csrf_token', '')):
        abort(400, description='This form expired. Please refresh and try again.')

    topic_id = request.form.get('topic_id', '')
    coins_awarded = QUEST_TOPIC_COIN_REWARDS.get(topic_id)
    if coins_awarded is None:
        return jsonify({'error': 'Choose a valid Quest Map topic.'}), 400

    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO account_quest_coin_rewards
                        (account_id, topic_id, coins_awarded)
                    VALUES (%s, %s, %s)
                    ON CONFLICT (account_id, topic_id) DO NOTHING
                    RETURNING account_id
                    """,
                    (session['account_id'], topic_id, coins_awarded),
                )
                awarded = bool(cur.fetchone())
                if awarded:
                    cur.execute(
                        """
                        UPDATE learning_accounts
                        SET coin_balance = coin_balance + %s
                        WHERE id = %s
                        """,
                        (coins_awarded, session['account_id']),
                    )
                cur.execute(
                    "SELECT coin_balance FROM learning_accounts WHERE id = %s",
                    (session['account_id'],),
                )
                coin_balance = cur.fetchone()[0]
                conn.commit()
    except Exception:
        app.logger.exception('Failed awarding Quest Map coin reward.')
        return jsonify({'error': 'Could not save your Quest Map reward.'}), 503
    return jsonify({
        'ok': True,
        'coins_awarded': coins_awarded if awarded else 0,
        'coin_balance': coin_balance,
    })


def public_profile_data(row):
    """Return only the fields displayed on opt-in profiles."""
    return {
        'id': row[0],
        'display_name': student_display_name(row[1]),
        'favorite_subject': row[2],
        'learning_goal': row[3],
        'profile_color': row[4],
        'favorite_planet': row[5],
        'favorite_pet': row[6],
    }


@app.route('/community')
@login_required
def community_profiles():
    """List only profiles their owners explicitly made visible to signed-in users."""
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, display_name, favorite_subject, learning_goal, profile_color,
                           favorite_planet, favorite_pet
                    FROM learning_accounts
                    WHERE profile_public = TRUE
                    ORDER BY LOWER(display_name)
                    LIMIT 100
                    """
                )
                profiles = [public_profile_data(row) for row in cur.fetchall()]
    except Exception:
        app.logger.exception('Failed loading public learner profiles.')
        return render_template('community_profiles.html', profiles=[], error_message='We could not load profiles right now.'), 503
    return render_template('community_profiles.html', profiles=profiles, error_message=None,
                           profile_planets=PROFILE_PLANETS, profile_pets=PROFILE_PETS)


@app.route('/users/<int:account_id>')
@login_required
def public_profile(account_id):
    """Show only the deliberately shared profile fields of a public account."""
    try:
        ensure_account_tables()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, display_name, favorite_subject, learning_goal, profile_color,
                           favorite_planet, favorite_pet
                    FROM learning_accounts
                    WHERE id = %s AND profile_public = TRUE
                    """,
                    (account_id,),
                )
                profile = cur.fetchone()
    except Exception:
        app.logger.exception('Failed loading public learner profile.')
        return render_template('public_profile.html', profile=None, error_message='We could not load this profile right now.'), 503
    if profile is None:
        abort(404)
    return render_template('public_profile.html', profile=public_profile_data(profile), error_message=None,
                           profile_planets=PROFILE_PLANETS, profile_pets=PROFILE_PETS)


def ensure_student_creations_table():
    """Create student creations table if it does not exist."""
    with closing(get_db_connection()) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS student_creations (
                    id SERIAL PRIMARY KEY,
                    unit_id TEXT NOT NULL,
                    planet_id INTEGER NOT NULL,
                    activity_id TEXT NOT NULL,
                    question TEXT NOT NULL,
                    answer TEXT NOT NULL,
                    hint TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            conn.commit()


@app.route('/api/student-creations', methods=['POST'])
def save_student_creation():
    """Save student-authored question/answer/hint for teacher review."""
    payload = request.get_json(silent=True) or {}

    question_text = str(payload.get('question', '')).strip()
    answer_text = str(payload.get('answer', '')).strip()
    hint_text = str(payload.get('hint', '')).strip()
    unit_id = str(payload.get('unit_id', '')).strip()
    activity_id = str(payload.get('activity_id', '')).strip()
    planet_id_raw = payload.get('planet_id', 0)

    if not question_text or not answer_text or not hint_text:
        return jsonify({'error': 'Question, answer, and hint are required.'}), 400
    if not unit_id or not activity_id:
        return jsonify({'error': 'Unit and activity metadata are required.'}), 400

    try:
        planet_id = int(planet_id_raw)
    except (TypeError, ValueError):
        return jsonify({'error': 'planet_id must be a valid integer.'}), 400

    if planet_id not in ACTIVE_CURRICULUM_UNITS:
        return jsonify({'error': 'planet_id is not part of the active curriculum.'}), 400

    if len(question_text) > 1200 or len(answer_text) > 600 or len(hint_text) > 1200:
        return jsonify({'error': 'Submission is too long.'}), 400

    try:
        ensure_student_creations_table()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO student_creations (unit_id, planet_id, activity_id, question, answer, hint)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    RETURNING id, created_at
                    """,
                    (unit_id, planet_id, activity_id, question_text, answer_text, hint_text),
                )
                row = cur.fetchone()
                conn.commit()
    except Exception as exc:
        app.logger.error(f'Failed saving student creation: {exc}')
        return jsonify({'error': 'Could not save student creation right now.'}), 500

    return jsonify(
        {
            'ok': True,
            'id': row[0],
            'created_at': row[1].isoformat() if row and row[1] else None,
        }
    )


@app.route('/api/teacher/student-creations', methods=['GET'])
def list_student_creations_for_teacher():
    """Read student-created items for teacher dashboard use."""
    teacher_token = os.environ.get('TEACHER_DASHBOARD_TOKEN', '').strip()
    incoming_token = request.headers.get('X-Teacher-Token', '').strip()
    if teacher_token and incoming_token != teacher_token:
        return jsonify({'error': 'Unauthorized'}), 403

    limit_raw = request.args.get('limit', '100')
    try:
        limit = int(limit_raw)
    except (TypeError, ValueError):
        limit = 100
    limit = max(1, min(limit, 500))

    try:
        ensure_student_creations_table()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, unit_id, planet_id, activity_id, question, answer, hint, created_at
                    FROM student_creations
                    ORDER BY created_at DESC
                    LIMIT %s
                    """,
                    (limit,),
                )
                rows = cur.fetchall()
    except Exception as exc:
        app.logger.error(f'Failed loading student creations: {exc}')
        return jsonify({'error': 'Could not load student creations right now.'}), 500

    records = [
        {
            'id': row[0],
            'unit_id': row[1],
            'planet_id': row[2],
            'activity_id': row[3],
            'question': row[4],
            'answer': row[5],
            'hint': row[6],
            'created_at': row[7].isoformat() if row[7] else None,
        }
        for row in rows
    ]
    return jsonify({'items': records})


def ensure_star360_checkins_table():
    """Create star360_submissions table if it does not exist."""
    with closing(get_db_connection()) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                CREATE TABLE IF NOT EXISTS star360_submissions (
                    id SERIAL PRIMARY KEY,
                    student_name TEXT NOT NULL,
                    boy_status TEXT NOT NULL,
                    moy_status TEXT NOT NULL,
                    eoy_status TEXT NOT NULL,
                    earned_points INTEGER NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                )
                """
            )
            conn.commit()


@app.route('/star360-checkin')
def star360_checkin():
    """Diagnostic check-in log page for Star360 tests."""
    return render_template('star360_checkin.html')


@app.route('/api/star360-checkin', methods=['POST'])
def save_star360_checkin():
    """Save student-reported BOY, MOY, EOY check-ins to DB."""
    payload = request.get_json(silent=True) or {}
    
    student_name = str(payload.get('student_name', '')).strip()
    boy_status = str(payload.get('boy_status', '')).strip()
    moy_status = str(payload.get('moy_status', '')).strip()
    eoy_status = str(payload.get('eoy_status', '')).strip()
    earned_points_raw = payload.get('earned_points', 0)

    if not student_name:
        return jsonify({'error': 'Student name is required.'}), 400
    student_name = student_display_name(student_name)

    try:
        earned_points = int(earned_points_raw)
    except (TypeError, ValueError):
        return jsonify({'error': 'earned_points must be a valid integer.'}), 400

    try:
        ensure_star360_checkins_table()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO star360_submissions (student_name, boy_status, moy_status, eoy_status, earned_points)
                    VALUES (%s, %s, %s, %s, %s)
                    RETURNING id, created_at
                    """,
                    (student_name, boy_status, moy_status, eoy_status, earned_points)
                )
                row = cur.fetchone()
                conn.commit()
    except Exception as exc:
        app.logger.error(f'Failed saving Star360 submission: {exc}')
        return jsonify({'error': 'Could not save checkin right now.'}), 500

    return jsonify({
        'ok': True,
        'id': row[0],
        'created_at': row[1].isoformat() if row and row[1] else None
    })


@app.route('/api/teacher/star360-checkins', methods=['GET'])
def list_star360_checkins_for_teacher():
    """Read star360 submissions for teacher monitoring."""
    teacher_token = os.environ.get('TEACHER_DASHBOARD_TOKEN', '').strip()
    incoming_token = request.headers.get('X-Teacher-Token', '').strip()
    if teacher_token and incoming_token != teacher_token:
        return jsonify({'error': 'Unauthorized'}), 403

    try:
        ensure_star360_checkins_table()
        with closing(get_db_connection()) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT id, student_name, boy_status, moy_status, eoy_status, earned_points, created_at
                    FROM star360_submissions
                    ORDER BY created_at DESC
                    """
                )
                rows = cur.fetchall()
    except Exception as exc:
        app.logger.error(f'Failed loading star360 submissions: {exc}')
        return jsonify({'error': 'Could not load star360 checkins right now.'}), 500

    records = [
        {
            'id': row[0],
            'student_name': student_display_name(row[1]),
            'boy_status': row[2],
            'moy_status': row[3],
            'eoy_status': row[4],
            'earned_points': row[5],
            'created_at': row[6].isoformat() if row[6] else None
        }
        for row in rows
    ]
    return jsonify({'items': records})


# The big red activation button.
if __name__ == '__main__':
    app.run(debug=True)
