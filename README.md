# NEWSROOM 24/7 — Live Digital News Broadcast Wall

A continuously running, 24/7 digital news broadcast wall prioritizing **Tamil Nadu** (~70%), followed by **India** (~20%) and **International** (~10%) developments. Built for desktop, mobile, and **1920×1080 YouTube Live / OBS** broadcasting.

## Features

- **6 Switchable Broadcast View Templates** (press `1`–`6` or click **View**):
  1. **Classic Broadcast** — Split-screen headline stage + 4 live visual streams + Visual Wall + bottom ticker
  2. **News Grid** — 6-panel rotating visual news wall
  3. **Breaking News** — Full-screen dramatic lead photo & headline (distinguishes `BREAKING NEWS` vs `DEVELOPING STORY`)
  4. **Information Wall** — Dense 4-column control-room live stream matrix
  5. **Minimal Cinema** — Full-bleed cinematic news photography with clean typography
  6. **World Monitor** — International-first layout with India & Tamil Nadu side streams
- **Dynamic Real Editorial Photographs**
  - Extracts images from RSS `media:content`, `media:thumbnail`, `enclosure`, inline `<img>`, and publisher `og:image` / `twitter:image` metadata
  - **Same-cluster & cross-language (Tamil ↔ English) event matching** with full provenance & attribution
  - Neutral branded placeholders when no verified photograph is available (never fake event photos)
- **Live Multilingual Broadcast (`ALL` / `EN` / `தமிழ்`)**
  - Keeps **India Live** and **World Live** populated in Tamil mode using English sources with cached automatic Tamil translation
  - Includes **BBC Tamil**, Google News Tamil, The Hindu, Indian Express Chennai, and BBC World
- **Copyright-Safe Broadcast Music Playlist (`CC-BY 4.0`)**
  - Real instrumental MP3 rotation (`Inspired`, `News Theme`, `Digital Lemonade`, plus `NewsSting` breaking alert) from Incompetech / Kevin MacLeod — see [MUSIC_LICENSES.md](./MUSIC_LICENSES.md)
  - Disabled by default to respect browser autoplay policies
- **Hybrid Voice Narration System (Tamil & Indian English)**
  - Uses backend **Microsoft Neural TTS** via `edge-tts` (`/api/tts`) for natural **`ta-IN-PallaviNeural`** (Tamil) and **`en-IN-NeerjaNeural`** (Indian English) newsreader voices in any browser — no OS voice pack or API key required
  - Falls back to browser **Web Speech API** if the backend is offline
  - Reads full news bulletins (**headline + short factual description**) with configurable delay timer, duplicate prevention, immediate breaking-news announcements, and automatic music ducking (drops background music to 6% while speaking)

## Local Development (Windows)

### 1. Backend (FastAPI + SQLite + APScheduler + SSE)
```powershell
cd backend
python -m pip install -r requirements.txt
# If `python` hits the Windows Store alias, use your full Python path instead:
# C:\Users\moham\AppData\Local\Python\pythoncore-3.14-64\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --app-dir .
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

### 2. Frontend (React 18 + Vite + TypeScript + Tailwind + Framer Motion)
```powershell
cd frontend
npm install
npm run dev
```

Open:
- **Broadcast Wall:** `http://localhost:5173/`
- **Backend API:** `http://localhost:8000/`
- **Health Check:** `http://localhost:8000/health`
- **Neural TTS Endpoint:** `http://localhost:8000/api/tts?lang=ta&text=வணக்கம்`
- **Image Diagnostics:** `http://localhost:8000/api/image-diagnostics`
- **Region Diagnostics:** `http://localhost:8000/api/region-diagnostics`

## Docker Deployment

```bash
cp .env.example .env
docker compose up --build -d
```

## Environment Variables (`.env`)

All API keys are optional — verified RSS feeds work immediately without keys.

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | Defaults to `sqlite:///./newsroom.db`. Use `postgresql+psycopg://...` in production. |
| `GNEWS_API_KEY` | Optional — https://gnews.io/ (free plan has a 12-hour delay) |
| `NEWSAPI_API_KEY` | Optional — https://newsapi.org/ (developer plan has a 24-hour delay; dev only) |
| `GUARDIAN_API_KEY` | Optional — https://open-platform.theguardian.com/ |
| `REDIS_URL` | Optional Redis URL for caching/fan-out |
| `VITE_API_BASE_URL` | Frontend backend URL (default: `http://localhost:8000`) |

## Attribution & Licences

- **News:** All headlines link directly to their original publishers with timestamps and attribution.
- **Music:** See [MUSIC_LICENSES.md](./MUSIC_LICENSES.md) for required **CC-BY 4.0** attribution text for YouTube Live descriptions.
