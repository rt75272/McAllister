# Mrs. McAllister's Learning Center

A comprehensive web-based learning and practice platform featuring interactive math, English Language Arts (ELA), 3D space flight exploration, curriculum station hubs, and student telemetry. Built with Flask, React, Three.js, and PostgreSQL with progressive difficulty and accessibility features.

## 🌟 Features

### 🔢 Core Math Games
- **Math Practice** - Progressive arithmetic practice advancing from easy to hard with instant feedback.
- **Math Blast** - Fast-paced arcade math challenge with descending falling equations.
- **Math Race** - 60-second timed problem-solving sprint with streak multipliers.
- **Math Memory** - Concentration card matching for arithmetic expressions and solutions.
- **Decimal Master** - Decimal arithmetic operations and place value drills.
- **Fraction Master** - 8 progressive levels covering simplifying, common denominators, multiplication, and division.
- **Plot Points** - Four-quadrant Cartesian graphing and distance measurement tool.
- **Exponent Power** - Numerical exponent evaluation with step-by-step worked solutions.
- **Exponent Rules** - Product of powers, quotient of powers, negative, and fractional exponents.
- **Exponent World** - Real-world applied word problems covering biology, technology, geometry, and finance.
- **Area Explorer** - Multi-level polygon and composite geometric area solver with canvas diagrams.
- **Coordinate Navigator** - Quadrant grid navigation and directional distance challenges.
- **Ratio River** - Proportional reasoning and equivalent ratio bridge-building.
- **Vault Solver** - Equation and pattern decoding to unlock the secret vault.
- **Percentage Quest** - Turn-based boss battle RPG powered by percentage, discount, and tax calculations.
- **Expression Comparison** - Variable expression inequality balancing and evaluation.
- **Math Adventure** - Graphical fantasy RPG journey across an interactive world map.
- **Obstacle Course** - 3D obstacle runner revealing secret math messages.

### 📚 English Language Arts (ELA) Games
- **Context Clues** - Reading comprehension inference challenges for Tier 2 and Tier 3 vocabulary.
- **Sentence Fixer** - Capitalization, punctuation, and grammar editing mechanics.
- **Verb Detective** - Identification of action verbs, linking verbs, and verb phrases in narrative sentences.
- **Word Match** - Synonym and antonym pairing across tiered difficulties.

### 🔬 Science Planet
- **Earth Science Stations** - Ten interactive checkpoints covering rocks, erosion, earthquakes, condensation, and the water cycle. Completed stations offer review mode and a **Replay checkpoint** option for earning boss progress again.
- **Beetle Natural Selection** - Collect moving beetles in a timed hunt with natural selection running every five seconds; shell colors collected less often, or camouflaged against the habitat when collection rates tie, become more common in the next generation.
- **Moth Camouflage** - Collect moving moths in a timed hunt with natural selection running every five seconds; colors collected less often, or camouflaged against the habitat when collection rates are tied, become more common in the next generation.

### 👤 Learner Accounts
- **Sign up, log in, and log out** - Create an account with a unique name and password (no email required); passwords are salted and hashed, and account sessions use HTTP-only cookies. Account controls are available throughout the Flask site, and signing in returns to the page where it was started. Sessions expire 14 days after their last update; HTTPS is required for secure cookies in the Render deployment.
- **Account coin wallet and prizes** - New accounts receive 25 coins, and the first sign-in each UTC day earns 10 more. Games with recorded scores or completion events award their fixed coin bonus and one prize ticket on the first recorded result per game per UTC day; most award 5 coins, while Pet Planet and adventure games offer 5–10. The D20 character quiz, Plot Points distance calculation, and placing three Town Planner stickers also qualify. Trade three tickets for companion gear in the Pet Planet shop, or spend coins there. Quest Map topic completions, meadow gems, and correctly answered companion-studio math questions also award coins. Game results are reported by the browser, not independently verified; Dino and Pinball are hosted elsewhere and use a self-reported claim button after play. Account rewards require signing in and database access.
- **Persistent companion customization** - Spend account coins in Pet Planet & Companion Studio on companion gear and pets. Preview the Wizard Hat, Rainbow Visor, Astronaut Pack, and Aurora Coat before buying; the shop shows how many more coins each item needs. Purchases and saved companion choices follow the learner account across devices.
- **Customization Planet** - Land at the Explorer Hangar from the Quest Map to choose an explorer and customize face color, hair, eyes, suit, and headgear directly in the wardrobe. Several appearance options are free; other gear can be purchased with account coins. Guests can try starter explorers and preview gear for the current visit; signed-in choices are saved to the account. Purchased ship hulls and trails appear in both space-flight scenes. The explorer wardrobe is displayed on this planet. Free ship shapes, colors, size, markings, and optional photo remain in the current browser; the photo covers purchased hull colors. Account inventory and equipped purchases follow the account.
- **My Account dashboard** - View profile details, recent sign-ins, and saved Math Practice answer counts, accuracy, difficulty, and recent results.
- **Persistent progress** - Signed-in Math Practice ability and answer history are saved in PostgreSQL via `DATABASE_URL`.
- **Private learner profiles** - Select a favorite subject, learning goal, accent color, favorite planet, and favorite pet from preset options. Profiles are private unless the learner opts in to share them with signed-in users. The bio is no longer editable or displayed; existing bio data remains in the database.
- **Student name displays** - Account, leaderboard, community, teacher, check-in, and supported local-game name displays show the first name followed by initials for later name components. Existing account login identifiers and database records are not changed, so learners can continue to sign in as before. Free-text fields cannot reliably detect every name; do not enter full names in answers or other free text.
- **Game leaderboards and community profiles** - Signed-in learners can see the best saved scores by game. Scores are tied to accounts; Math Practice ranks saved correct answers and other games report their visible score counters. Profiles remain private unless the learner opts in; only the display name and selected profile fields are shown to other signed-in learners.
- **Teacher student progress** - A server-configured teacher account can view all other account names, saved Math Practice answer totals and accuracy, and saved best scores for tracked games, even for private profiles. The site does not record every game play or every answer outside Math Practice; browser-only activity is not included.

### 🪐 3D Space Flight & Quest Map
- **Cosmic Flight Quest Map** - 3D space flight navigation across textured curriculum and special planets, with an asteroid belt between semesters, a comet and a black-hole portal to the Solar System Flight Explorer. Readable titles follow nearby planets in view during flight without a scan; overlapping labels are hidden to keep them readable. The belt is scenery and does not damage the ship. A rear engine flame appears while accelerating forward.
- **Twinkling stars** - Background stars brighten and dim independently in both flight scenes. They remain steady when reduced motion is enabled.
- **Sunlight and shadow** - A larger glowing Sun lights the sides of planets facing it in both flight scenes; their opposite sides remain darker. Sunlight reaches the outer planets for visibility, rather than following realistic distances.
- **Planet finder** - Read a short description of each destination and search by name, topic, activity, or semester. Combine words, put exact phrases in quotes, use `OR` for alternatives, and add `-` before words or phrases to exclude them (exclusions apply to their own OR alternative). Searches also tolerate common plurals and filler words. Track engages autopilot to follow the orbiting destination and stay nearby until you land; use any flight control to take over, or clear the destination to stop. Visit goes directly to the destination.
- **Nearby scanner** - Use Scan nearby while flying to see destinations within 15 space units of the ship, ordered by distance at scan time, with descriptions and Track or Visit options. A radar sweep accompanies each scan, respecting reduced-motion settings. The ship stops while the results are open; Scan again updates the moving planets' distances.
- **Interactive asteroids** - Fly into belt or planet-ring asteroids to send them drifting; friendly computer ships can bump them too. Asteroids do not damage ships.
- **Friendly space traffic** - Ten computer-piloted ships explore each flight scene. Click a ship or open Ship radio to exchange signals, answer space questions, invite an escort, or request a flyby. Answer a challenge for each pilot to collect discovery stamps during the current flight; stamps reset when the page reloads. Opening the radio stops your ship; the pilots are local game characters, not other users.
- **Keyboard flight** - Use the arrow keys to fly and steer without clicking the space view first, including after using buttons. Text fields, selectors, and open dialogs keep their normal keyboard controls.
- **Touch flight controls** - On small screens or touch devices, hold Fly, Back, Left, Right, Rise, or Down to pilot the ship; combine controls to steer while moving. Release to coast, use Reset to return to the start, and tap the landing button when near a planet.
- **Customizable Ship** - The "🚀 Customize Ship" tab on the Quest Map and Flight Explorer offers six ship shapes, colors, markings, and size. Students can browse randomized presets, revisit earlier designs during the current session, and fine-tune any option. Students can wrap the hull and wings with a PNG, JPEG, or WebP photo skin (up to 5 MB), remove it to reveal their selected colors, or reset the ship. Presets keep an existing photo, which covers the body and wing colors. Designs and resized photos stay in this browser (`localStorage`), are shared by both flight pages, and are not uploaded; avoid private photos on shared devices. Clearing browser data removes them.
- **Curriculum Planet Hubs** - Constellation pathway stations covering all 6th-grade math standards. Hover over or focus a station to see its name and activity description; an expandable description list is also available on math, ELA, and Earth Science station maps.
- **Curriculum station game view** - Stations on curriculum Planets 1–10 and Semester 1 Planet 6 open in a full-viewport game view. Use **Back** to return to the stations, or **Enter fullscreen** where the browser supports it. The asteroid game has hold-to-move and fire buttons, obstacle courses have a jump button, and Math Snake has direction buttons; keyboard controls remain available. Ingredient and block activities also support selecting instead of dragging, with a clear button for blocks. Fifteen linked standalone games also have an optional browser fullscreen control; their individual game layouts are otherwise unchanged.
- **Final Boss Planet** - Sign in and complete listed game and station goals to record progress automatically; the home map shows the unlock progress. The arena unlocks at 70% (currently 117 of 167 trackable goals), and the server checks the threshold for direct arena links and rewards. Old reports are retained but no longer count because manual and automatic reports could not be distinguished; replay goals to record them again. Pinball and Dino are externally hosted and excluded because their results cannot be observed. Most games send completion events from the browser, which the server does not independently verify; these events can be forged. Open-ended activities have specific session goals, and non-game creative and exploration hubs are excluded. The battle has 15 questions spanning math, reading, science, and strategy; three wrong answers end the run. Winning awards 25 account coins and a prize ticket once per UTC day.
- **Semester 1 Planet 6** - Before the asteroid belt, explore ten equations and inequalities stations. Each has a four-answer quiz streak and an optional side mission; Station 9 opens the seven-step Math Song Studio, and Stations 8 and 10 open Star-Bridge Builder. The other side missions are separate four-question practice challenges and do not count toward the station streak. Leaving a station resets its unfinished streak. Song Studio's student identity fields are limited to first name and last initial, it offers text-only read-along panels, and it requires a signed-in learner to submit lyrics privately; students can also copy or download their work. Teacher submissions, activity signals, rubric checks, scores, feedback, and CSV export are available only to the account configured by `TEACHER_ACCOUNT_ID` after entering a server-configured 6-to-8 digit `PLANET6_TEACHER_SANDBOX_PIN`; the unlock expires after 30 minutes. Originality review copies lyrics only on an explicit teacher action and does not automatically contact a third-party service. Semester 2 retains the existing ratios, percents, area, volume, and statistics hubs and their saved progress.
- **Planet 6 side missions** - The seven practice missions offer a progress meter, scratchpad, optional browser fullscreen, and mission energy for first-try and retried answers. Energy and scratchpad notes last only for the current run and are separate from coins. Star-Bridge Builder also offers optional fullscreen.
- **Star-Fleet Battleship** - Launch this live classroom team game from Semester 1 Planet 6. Team 1 and Team 2 each choose a different country for a fleet of historical ship names; game-piece roles and sizes are fictional. Every third successful hit adds a sourced fact about that ship to the log. Pause screen sharing while each team places its fleet, then resume for the fog-of-war battle and one-step equation challenges. An incorrect team answer is shown on the battle boards with the correct answer and causes a reactor misfire. For optional live voting, create a class link on the teacher page and share it with students, who join a team on their own devices. After fleet setup, the teacher selects a square on the opposing radar to send the active team a question with A through D choices. The student page brings new questions into view. The teacher sees vote totals and ties, selects an answer, and fires; students return to the public boards between questions. Live voting requires PostgreSQL (`DATABASE_URL`) and a stable `SECRET_KEY`. Links expire after one day without activity; keep them within the class because anyone with the link can join. A browser session represents one voter and team, not a verified student identity. Keep the teacher page open during the game; reloading it resets its local battle. Ocean waves, decorative ships, and splash effects add a nautical feel; wave movement respects reduced-motion settings. Read-aloud and sound effects depend on browser support; sound can be turned off.
- **Cosmic Defense** - Launch the Unit 6 review arcade from Semester 1 Planet 6. After an incorrect answer, an inverse-operation question guides the learner back to the same equation. Game coins use `planetHubCoins` in this browser and are separate from the Pet Planet account wallet. Signed-in learners can earn 5 account coins and a prize ticket once per UTC day by answering an equation; these account rewards are available in Pet Planet. The saved companion's species appears in cheers when its account profile is available.
- **Star-Bridge Builder** - Solve Unit 6 checkpoints, place 4, 6, then 9 relic pieces, and cross the powered bridges to each exit. Use arrow keys, WASD, or the movement and island buttons. Each correct answer adds 10 coins to the Planet Hub's browser-local balance, not the separate account wallet. Puzzle progress and rewards are saved together in this browser; clearing its data removes them. After completing all levels, play again to start a new run and earn more coins. Read-aloud depends on browser speech support.
- **Solar System Flight Explorer** - Fly among textured planets and a glowing Sun with the same ship controls, acceleration, coasting, camera and portal artwork as the Quest Map. Select planets for NASA imagery and facts; use the matching black hole or return link to go back. A comet approaches from the outer system on a simplified elongated orbit, moves faster near the Sun and develops outward-pointing tails. The display, timing and distances are illustrative, not to scale.
- **Orientation Sun** - Module 0 onboarding (Canvas navigation, calendar, and inbox skills). The Sun at the center of the Quest Map is the Orientation planet; fly close and press Enter to land. Curriculum planets are numbered starting at 1.
- **Pet Planet & Companion Studio** - One Quest Map destination includes adopted-pet activities, a 3D companion wardrobe, the companion gear shop, and a walkable meadow. Guests can build an animal and arrange an 8x8 meadow locally in browser storage; signed-in learners save a separate customized companion and meadow to their account and use the existing coin wallet across devices. The unified Pet Planet route is also used by legacy Pet Land links. The original adopted pets and their care statistics remain separate. Unit milestones use progress saved in the current browser, not verified account progress. A server-checked math question awards five account coins once per question; optional read-aloud is available for that question when supported by the browser.
  Customize a cat, dog, gecko, rabbit, or axolotl with colors, facial features, proportions, animations, and owned hats, eyewear, clothing, or mutations. Try gear before buying; save the companion to share its appearance in the meadow. The existing adopted-pet activities and Toy Hunt and Follow the Paw games remain available.
  Explore as a detailed astronaut with an articulated suit, helmet, visor, and backpack. Choose suit color, walking speed, camera distance and view, graphics quality, and reduced motion for the current page session. The meadow uses a large viewport and offers full-screen play where supported. Walk with WASD or the on-screen controls, drag to look around, and press E near a companion to wave. Six collectible gems each add one coin to the account wallet once per database server day; refresh the gem trail after a new day begins. The browser detects proximity, while the server enforces the daily reward limit. The low graphics setting lowers render resolution and disables shadows. WebGL may use the device's graphics hardware when available.
  The Start Here guide links directly to the meadow, and the in-game **How to play** button explains movement, gems, mini-games, bots, and the shop. Complete Star Hunt, Meadow Dash, Toy Hunt, Follow the Paw, or the new companion trick routine for a daily game reward. In the shop, exchange earned prize tickets for gear and equip it on your companion in the studio.
  The opt-in live meadow shares only the first account-name component, chosen section, suit color, position, and wave gesture with other signed-in participants in that self-selected section. Sections are not private and a first name can still identify a student; this feature alone does not establish FERPA compliance. There is no chat. Sharing stops when leaving the view or hiding the page; inactive entries are hidden after 45 seconds and removed on the next presence request. Star Hunt and Meadow Dash are solo in-world mini-games; completed games can save an account leaderboard result and daily reward.
  In Shared Meadow, choose **Create and customize a bot companion** or select **Get a bot** on the game screen, including full screen. Pick a preset name, species, color, and follow or explore behavior, then select **Create bot**. Use **Customize bot** on the game screen to make changes later. Click the bot or wave nearby to interact. It is simulated locally, is not shared with live players, and lasts only until the page is reloaded or the bot is removed.
- **Planet Polus** - An original space-crew avatar creator and classroom reward picker. Customize body and face shapes, visor color, expressions, eyes, glasses, hats, clothing and colors, play with your explorer, and edit saved characters without losing passes. Roster entries and assignment passes are stored only in this browser on this device, not in learner accounts or a shared database. Use the same device/browser for student entry and the teacher picker; clearing browser data removes the roster. Teacher mode is a convenience toggle, not authentication, so anyone using the browser can change its records. Enter only a first name and last initial.
- **Planet Polus Paint Studio** - One student workspace for customizing space explorers, painting them, and using the section spinner. Select a saved explorer from Planet Polus, customize a new design, or paint it directly on the canvas; saved customizations are shared with the first Planet Polus page. Studio PNG rosters and picked turns remain separate from Planet Polus rewards and stay in this browser on this device. Clearing browser data removes them. Teacher mode is not password-protected. Enter only a first name and last initial.
- **Golden Algebra Planet** - A story-driven escape room with three algebra security stages, one checkpoint at a time, and hints. The configured teacher can view the live roster and download an active-player CSV spreadsheet with names, stage, checkpoint, attempt, accuracy, and completion stats; entries expire shortly after players leave. Submitting a completed mission saves the latest agent's first name, last initial, and completion time only in the current browser; it is not sent to a teacher or learner account. Clearing browser data removes the record.
- **Fable Quest** - An original fantasy adventure available from D&D Planet, with customizable heroes, puzzles, turn-based encounters, and equipment upgrades. Its progress and in-game shards are saved only in the current browser, are shared by users of that browser, and are separate from account coins. Clearing browser data removes the save.
- **Chess Planet** - Play White against Orion on Easy, Medium, or Hard, read the rules and piece moves, turn on the coach for piece lessons and an animated move suggestion, or create a live game and share its private invite link with one friend. Choose the AI strength before the first move; start a new game to change it. The coach looks one reply ahead; its suggestions are not guaranteed best and are played only when requested. Live games use PostgreSQL (`DATABASE_URL`), validate moves on the server, and expire after seven days without a move or join. Keep the link private: anyone with it can claim an open seat. A player's seat is tied to their browser session; clearing it loses access to that seat. Computer-game progress stays in browser storage.
- **D&D Planet** - A volcanic Quest Map destination with fractured basalt plates, glowing magma, and sculpted calderas. Its hub has portals to Galactic Animal Rescue, Ratio Guard and Dice, Fable Quest, and Percentage Quest, plus optional browser-supported read-aloud for the game descriptions.
- **Grand Finale** - 3-day end-of-year math celebration slideshow with interactive mini-games.

### 🕹️ Arcade Hub
- **Starlight Maze** - Collect crystals in an original maze while avoiding drones. Use arrows/WASD, on-screen buttons, or swipe; shield crystals temporarily let you tag drones. A recorded score earns the daily game reward.
- **Dino Arcade** - Astronaut space runner jumping over planetary debris.
- **Snake Arcade** - Classic retro snake arcade game with arithmetic checkpoints.
- **Pong Arcade** - Paddle reflex arcade challenge.
- **Tetris** - Block stacking puzzle challenge.
- **Pinball Arcade** - Physics pinball score chaser.

### 🤖 Student Support & Accessibility
- **About** - The account navigation links to a guide to the Learning Center, Quest Map controls, Mrs. McAllister, and related websites. The link is available to guests and signed-in learners.
- **Gemini AI Helper Chatbot** - Safe student coaching chatbot powered by Google Gemini 2.5 Flash with local FAQ fast-path.
- **Dyslexia-Friendly Typography** - Lexend font family, high-contrast panels, and left-aligned text blocks.
- **Floating Scientific Calculator** - Draggable, responsive calculator accessible on all activity pages.
- **Student privacy** - The site stores account and learning records, and some features share limited information. First names can still identify students; schools must review access, consent, retention, and applicable privacy requirements before use.
- **Teacher Analytics & Pacing Dashboard** - Real-time mastery analytics, Star 360 check-in logs, and pacing locks.

## 🚀 Live Demo

The application is deployed and available at: [mcallister2.onrender.com](https://mcallister2.onrender.com)

## 🛠️ Technology Stack

- **Backend**: Flask (Python 3.11+ web framework), Gunicorn WSGI server.
- **Telemetry Backend**: Node.js, Express, PostgreSQL (`quest_logs_backend/`).
- **Frontend SPA Platform**: React 18, Vite, Three.js / React Three Fiber, Tailwind CSS, Lucide React, Recharts (`math_learning_platform/`).
- **Database**: PostgreSQL (student creation reviews, quest telemetry, Star 360 diagnostic check-ins).
- **AI Integration**: Google Gemini 2.5 Flash API with strict safety system prompts.
- **Package Management**: [uv](https://docs.astral.sh/uv/) for Python dependencies, npm for JavaScript packages.

## 📁 Project Structure

```
math_practice/
├── app.py                              # Main Flask application and API routes.
├── pyproject.toml                      # Python package configuration and dependencies.
├── uv.lock                             # Locked Python dependency graph.
├── update_chatbot.py                   # Chatbot FAQ update utility.
├── update_suggestions.py               # Autocomplete suggestions update script.
├── math_learning_platform/             # React SPA frontend application.
│   ├── package.json                    # React dependencies and scripts.
│   └── src/
│       ├── main.jsx                    # React mount entry point.
│       ├── App.jsx                     # Top-level view router and auth gate.
│       ├── auth/                       # Supabase authentication context.
│       ├── components/                 # UI components (PlanetHub, Modals, Games).
│       ├── data/                       # Curriculum units and question banks.
│       ├── gameEngine/                 # 3D Three.js canvas engines.
│       └── teacher/                    # Teacher analytics dashboards.
├── quest_logs_backend/                 # Express.js telemetry microservice.
│   ├── server.js                       # Telemetry ingestion server.
│   ├── db.sql                          # PostgreSQL database schema.
│   └── package.json                    # Node.js dependencies.
├── templates/                          # Jinja2 HTML templates for all games & hubs.
│   ├── base.html                       # Global HTML wrapper with widgets.
│   ├── home.html                       # Main learning center landing page.
│   ├── math_games.html                 # Math games directory.
│   ├── ela_games.html                  # ELA games directory.
│   ├── quest_map.html                  # 3D space flight quest navigation.
│   ├── planet_hub.html                 # 10-station constellation trail.
│   ├── solar_system.html               # Solar system fact explorer.
│   ├── solar_flight.html               # 3D solar system flight simulation.
│   ├── orientation_planet.html         # Orientation Sun (Module 0) onboarding.
│   ├── star360_checkin.html            # Diagnostic test check-in log.
│   └── ...                             # Dedicated game view templates.
└── static/                             # Static assets.
    ├── audio/                          # Sound tracks and audio effects.
    ├── css/                            # Modular stylesheet files.
    ├── img/                            # Refactored images and diagrams.
    │   ├── planet_backgrounds/         # Illustrated planet backdrop art.
    │   └── screenshots/                # UI screenshots and captures.
    ├── js/                             # Game logic scripts and interactive modules.
    │   ├── games/                      # Fable Quest, Star-Bridge and Starlight Maze.
    │   ├── pet/                        # Pet Planet, playground, studio and rewards.
    │   └── space/                      # Shared ship customization and planet visuals.
    ├── models/                         # 3D WebGL asset models.
    └── pdfs/                           # Printable learning worksheets.
```

### Contributor guide

- Flask routes, account APIs, reward rules, and database setup live in `app.py`.
  Templates are in `templates/`, and their browser code and styles are under
  `static/`. Some older pages keep their JavaScript inside the template.
- Pet Planet loads `static/js/pet/pet_studio_models.js` before the studio,
  playground, adopted-pet, and reward scripts. Keep that order when changing the
  page: the scripts share browser globals and account-update events.
- The game engine scripts in `static/js/games/` load before their page
  controllers. `static/js/space/` contains the shared flight visuals.
- Context Clues, Sentence Fixer, Word Match, and Expression Comparison share
  `templates/_practice_stats.html` and `static/js/games/practice_progress.js`.
  Load the progress script before each game controller. Achievement thresholds
  in these games count total correct answers, including the streak-named badge.
- `leaderboard_tracking.js` reports supported game scores to the Flask API.
  The account wallet and prize tickets are persisted in PostgreSQL; individual
  games may also maintain separate browser-local progress and currencies.
- `math_learning_platform/` is a separate React application, and
  `quest_logs_backend/` is a separate telemetry service. Their dependencies and
  deployment are independent of the Flask app.
- Add tests in `tests/` alongside the relevant feature. Run the Python and Node
  suites below; browser and PostgreSQL integration checks may also be needed.

## 🎯 How the Progressive System Works

### Difficulty Levels
1. **Easy**: Single-digit integers and foundational mechanics.
2. **Medium**: Multi-digit integers, fractions, and simple decimals.
3. **Hard**: Mixed numbers, multi-step algebra, and complex word problems.

### Progression Requirements
- **Easy → Medium**: Answer 4 consecutive questions correctly.
- **Medium → Hard**: Answer 7 consecutive questions correctly.
- **Victory**: Answer 5 hard questions correctly.

## 🚀 Getting Started

### Prerequisites
- Python 3.11+
- [uv](https://docs.astral.sh/uv/) package manager
- Node.js 18+ (for React platform and telemetry microservice)

### Installation

1. **Clone the repository**:
   ```bash
   git clone <repository-url>
   cd math_practice
   ```

2. **Sync Python dependencies**:
   ```bash
   uv sync
   ```

3. **Configure Environment Variables**:
   ```bash
   export GEMINI_API_KEY="your-gemini-api-key"
   export SECRET_KEY="replace-with-a-strong-random-secret"
   export DATABASE_URL="postgresql://user:pass@localhost:5432/math_practice"
   ```

4. **Run the Flask application**:
   ```bash
   uv run python app.py
   ```

5. **Open your browser** and navigate to `http://localhost:5000`.

### Running the React Platform (Optional)
```bash
cd math_learning_platform
npm install
npm run dev
```

### Running Tests

From `math_practice/`, install the test dependencies and run both suites:

```bash
uv sync --extra test
npm ci --prefix quest_logs_backend
bash scripts/test.sh
```

The script runs the Flask tests and Node's built-in game and telemetry tests.
The Flask tests cover public pages and local scripts/styles, accounts, and
other site features. The Node tests cover game behavior, adventure choices and
expression checkpoints, and telemetry API responses.
Telemetry tests use a fake database and a local ephemeral HTTP server; they do
not require PostgreSQL or contact external services. These tests do not replace
real-browser, accessibility, React-platform, or production-database testing.
Node.js 20 or newer is required for the telemetry backend tests.

To run one Python test file or only the JavaScript suite:

```bash
uv run --locked --extra test --no-sync python -m pytest tests/test_site_smoke.py
node --test tests/*.js
```

### For Production Deployment
The application is configured for deployment with Gunicorn:
```bash
gunicorn app:app
```

For Render, configure `DATABASE_URL` to the PostgreSQL database connection string and set a strong, persistent `SECRET_KEY` environment variable. Other deployments must also use the same persistent `SECRET_KEY` across all workers and restarts; otherwise sessions will be lost. Account tables are created automatically when account features are used. Store the database in managed PostgreSQL rather than relying on an application disk for database persistence.

### Set up the private teacher view

The website's teacher dashboard is available at `/teacher/students`. It is separate from local game teacher controls such as Planet Polus, which are not password-protected.

1. Configure the app to use its persistent PostgreSQL database with `DATABASE_URL`.
2. Create and verify Mrs. McAllister's account through the website's normal account flow.
3. Using trusted database administration access, find that account's numeric ID:
   ```sql
   SELECT id, login_name FROM learning_accounts ORDER BY id;
   ```
   Confirm the account belongs to the intended teacher. Never authorize access based on a self-selected display name.
4. Set `TEACHER_ACCOUNT_ID` to the exact numeric `id` for that account in the app server's environment. For a local run:
   ```bash
   export TEACHER_ACCOUNT_ID="42"
   uv run python app.py
   ```
   Replace `42` with the ID from the database. For Render, add `TEACHER_ACCOUNT_ID` with that value in the web service's environment variables, then restart or redeploy the service.
5. Sign in as the configured teacher and open `/teacher/students` (or use **Teacher View** from the account dashboard).

Only the signed-in account whose ID exactly matches `TEACHER_ACCOUNT_ID` can access the dashboard. Anonymous visitors are sent to sign in, other signed-in accounts are denied, and the dashboard stays unavailable if the setting is missing or invalid. Protect the teacher account password, `SECRET_KEY`, database, and deployment settings. Changing the configured ID transfers access; no one can configure it from the website.

## 🎮 Game Descriptions

### Math Practice (Progressive System)
The flagship feature with an adaptive difficulty system that challenges students appropriately based on their performance. Features session tracking and detailed progress feedback.

### Math Blast
Fast-paced arithmetic challenges designed to improve mental math speed and accuracy.

### Math Race
Competitive math problem-solving with time-based challenges.

### Math Memory
Memory-based mathematical activities that combine math skills with memory training.

### Decimal Master
Specialized practice for decimal operations, conversions, and place value understanding.

### Fraction Master
Comprehensive fraction practice including operations, simplification, and mixed numbers.

### Plot Points
Interactive graphing activities teaching coordinate systems, plotting points, and basic graphing concepts.

### Exponent Power
Comprehensive exponent practice with three difficulty levels. Learn fundamental exponent rules including x⁰ = 1, x¹ = x, and practice calculating powers from simple squares to more complex exponential expressions. Features step-by-step calculation guidance and achievement system.

### Exponent World  
Real-world word problem scenarios that require exponent calculations to solve. Covers applications in population growth, technology, construction, science, and fun scenarios. Each problem includes hints, step-by-step explanations, and categorized learning to show how exponents are used in everyday life.

## 🔧 Configuration

### Gemini Chatbot

The chatbot uses the `gemini-2.5-flash` model through a Flask backend route. The API key must be provided as the `GEMINI_API_KEY` environment variable so it stays on the server and never gets exposed to the browser. The chat window scrolls through long responses and can be dragged; if the AI service is unavailable, clearly labeled offline help is provided for recognized questions.

### Customizing Difficulty Settings

In `app.py`, you can modify these variables:

```python
easy_num = 4      # Questions needed to advance from easy to medium
medium_num = 7    # Questions needed to advance from medium to hard  
hard_num = 5      # Questions needed for victory in hard mode
num_rounded = 2   # Decimal places for division results
```

### Session Management

The application uses Flask sessions to track:
- Current difficulty level
- Correct answer streaks per difficulty
- Hard mode victories
- Performance records

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add some amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 👩‍🏫 About

Created for educational purposes to provide an engaging platform for students to practice and improve their mathematical skills. The progressive difficulty system ensures that learners are appropriately challenged while building confidence through success.

## 🐛 Bug Reports & Feature Requests

Please open an issue on GitHub if you encounter any bugs or have suggestions for new features.

---

**Happy Learning! 📚✨**