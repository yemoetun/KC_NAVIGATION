# KC NAV

**AI-powered voice navigation for Thailand.**

KC NAV is a web-based navigation application that lets users speak their destination naturally — "Take me to Central World" — and receive real turn-by-turn driving directions. Built with a modular, object-oriented architecture using vanilla JavaScript ES6 modules, Mapbox GL JS for mapping, the Web Speech API for voice recognition, and the Anthropic Claude API for natural language understanding.

---

## Features

- **Voice-activated navigation** — Tap the orb and speak your destination in plain English. Claude AI interprets the command and finds the place.
- **Turn-by-turn directions** — Real maneuver instructions (turn left, turn right, enter roundabout, etc.) sourced from the Mapbox Directions API.
- **Live GPS tracking** — Arrow and distance update as you move. The map rotates to follow your heading.
- **Manual search** — Type-ahead search bar with autocomplete results scoped to Thailand.
- **Voice-reactive orb** — The microphone orb glows blue when idle and shifts to purple when listening. Breathing animation speed responds to voice amplitude in real time.
- **Arrival detection** — Navigation automatically stops when you reach your destination.
- **Permission-first UX** — Clean consent screen for location and microphone access before anything loads.

---

## Architecture

The project follows a strict object-oriented, single-responsibility design. Each class lives in its own file under `src/`.

```
kc-nav/
├── index.html                  # Entry point — markup only
├── styles.css                  # All styles
└── src/
    ├── main.js                 # Imports KCNavApp, launches the app
    ├── config.js               # API keys, constants, tunables
    ├── KCNavApp.js             # Main orchestrator — wires all modules
    ├── PermissionManager.js    # Location + microphone consent flow
    ├── MapManager.js           # Mapbox GL map, markers, route rendering
    ├── VoiceOrb.js             # Web Speech API + audio amplitude tracking
    ├── AINavigator.js          # Claude API integration for NLU
    ├── GeocoderService.js      # Mapbox Geocoding API (Thailand-scoped)
    └── NavigationController.js # Turn-by-turn logic, GPS watch, arrival
```

| Class | Responsibility |
|---|---|
| `KCNavApp` | Orchestrates all modules. Handles search, voice results, route confirmation, and navigation lifecycle. |
| `PermissionManager` | Requests and manages browser permissions for geolocation and microphone. |
| `MapManager` | Initializes Mapbox GL JS, renders user/destination markers, draws route polylines, fetches step-by-step directions. |
| `VoiceOrb` | Manages the SpeechRecognition session with a 10-second timer. Tracks microphone amplitude via the Web Audio API to drive the orb's breathing animation speed. |
| `AINavigator` | Sends voice transcripts to the Anthropic Claude API and parses structured JSON responses containing the destination name. |
| `GeocoderService` | Wraps the Mapbox Geocoding API to convert place names into coordinates. |
| `NavigationController` | Tracks the user's GPS position against route steps, advances through maneuvers, updates the directional arrow and turn instructions, and detects arrival. |

---

## Prerequisites

- A modern browser (Chrome or Edge recommended for Web Speech API support)
- [Node.js](https://nodejs.org/) (only needed if using `npx serve` to run locally)
- A [Mapbox](https://mapbox.com/) access token (free tier)
- An [Anthropic](https://console.anthropic.com/) API key (for voice AI features)

---

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/YOUR_USERNAME/kc-nav.git
cd kc-nav
```

### 2. Add your API keys

Open `src/config.js` and replace the placeholder values:

```javascript
const CONFIG = {
  MAPBOX_TOKEN: 'your-mapbox-token-here',
  CLAUDE_API_KEY: 'your-anthropic-api-key-here',
  // ...
};
```

> **Security note:** Never commit real API keys to a public repository. Use environment variables or a `.env` file for production deployments. The `.gitignore` in this repo excludes common secret files.

### 3. Run the app

Since the project uses ES modules, you need a local HTTP server. Any of these will work:

**Option A — VS Code Live Server (recommended for development)**

1. Install the [Live Server](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer) extension in VS Code
2. Open `index.html`
3. Click "Go Live" in the bottom-right status bar

**Option B — npx serve**

```bash
npx serve .
```

Then open the URL shown in the terminal (usually `http://localhost:3000`).

### 4. Grant permissions

When the app loads, click "Allow and Continue" and accept the browser prompts for location and microphone access.

---

## Usage

**Voice navigation:**
1. Tap the orb at the bottom of the screen
2. Speak your destination (e.g., "I want to go to Chatuchak Market")
3. The AI interprets your request and draws the route
4. Tap "Navigate" to begin turn-by-turn directions

**Manual search:**
1. Type a place name in the search bar
2. Select from the autocomplete suggestions
3. Confirm the route

**During navigation:**
- The turn instruction bar at the top shows your next maneuver
- The directional arrow points toward the next turn
- The distance badge shows remaining distance to destination
- Tap "Stop Navigation" to cancel

---

## Tech Stack

| Layer | Technology |
|---|---|
| Maps | [Mapbox GL JS v3](https://docs.mapbox.com/mapbox-gl-js/) |
| Routing | [Mapbox Directions API](https://docs.mapbox.com/api/navigation/directions/) |
| Geocoding | [Mapbox Geocoding API](https://docs.mapbox.com/api/search/geocoding/) |
| Voice Recognition | [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) |
| Audio Analysis | [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) |
| AI / NLU | [Anthropic Claude API](https://docs.anthropic.com/) |
| Frontend | Vanilla JavaScript (ES6 modules), HTML5, CSS3 |

---

## Configuration

All configurable values are in `src/config.js`:

| Key | Description | Default |
|---|---|---|
| `MAPBOX_TOKEN` | Mapbox public access token | — |
| `CLAUDE_API_KEY` | Anthropic API key | — |
| `DEFAULT_CENTER` | Map center on load | Bangkok (13.7563, 100.5018) |
| `LISTEN_DURATION` | Voice orb listen time (ms) | 10000 |
| `CLAUDE_MODEL` | Claude model to use | claude-sonnet-4-20250514 |
| `MAP_STYLE` | Mapbox style URL | mapbox://styles/mapbox/dark-v11 |
| `MAP_ZOOM` | Default zoom level | 14 |
| `MAP_PITCH` | Default pitch (degrees) | 45 |

---

## Contributing

Contributions are welcome. To contribute:

1. Fork this repository
2. Create a feature branch (`git checkout -b feature/your-feature`)
3. Commit your changes (`git commit -m "Add your feature"`)
4. Push to the branch (`git push origin feature/your-feature`)
5. Open a Pull Request

Please keep the modular class-per-file architecture. New features should be added as new classes where possible.

---

## License

This project is released under the [MIT License](LICENSE).

---

## Authors

- **Damian KC** — [GitHub](https://github.com/damian-kc)

---

## Acknowledgments

- [Mapbox](https://mapbox.com/) for maps, routing, and geocoding
- [Anthropic](https://anthropic.com/) for the Claude AI API
- [Google](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition) for the Web Speech API (Chrome implementation)
