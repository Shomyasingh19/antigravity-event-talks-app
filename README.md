# BigQuery Release Radar

A premium, responsive web application that fetches, parses, and formats the latest Google Cloud BigQuery release notes. It allows you to select specific features, changes, or deprecations and compose structured updates to share directly on X (formerly Twitter).

## Features
- **Live Feed Parsing**: Fetches the official Google Cloud Atom feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`).
- **Granular Updates**: Automatically splits combined daily updates into individual, category-coded cards (e.g. *Feature*, *Change*, *Deprecated*, *Fix*, *Update*).
- **Intelligent Caching**: Implements a 10-minute server-side cache with forced refresh capabilities to stay updated without spamming Google's feeds.
- **X/Twitter Composer**:
  - Live preview and editing.
  - Three distinct drafting templates: **Tech/Dev**, **Plain Summary**, and **Hype/Emojis**.
  - Interactive hashtag additions.
  - Automatic character limits tracking (280 characters limit).
- **Interactive UI**: Gorgeous glassmorphic dark mode design utilizing the *Outfit* and *Plus Jakarta Sans* font families, custom animations, and hover effects.

## Project Structure
- [app.py](file:///C:/Users/shomy/bigquery-release-notes/app.py): Flask application server and feed parser.
- [templates/index.html](file:///C:/Users/shomy/bigquery-release-notes/templates/index.html): HTML page layout with updates feed and tweet composer panel.
- [static/style.css](file:///C:/Users/shomy/bigquery-release-notes/static/style.css): Custom stylesheet featuring responsive grids, glassmorphism, category color codes, and custom transitions.
- [static/script.js](file:///C:/Users/shomy/bigquery-release-notes/static/script.js): Frontend app logic (DOM rendering, category filtering, dynamic tweet styling, character counting, and X Web Intent link building).
- [requirements.txt](file:///C:/Users/shomy/bigquery-release-notes/requirements.txt): Python dependencies list.

## How to Run Locally

1. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

2. **Start the Flask server**:
   ```bash
   python app.py
   ```

3. **Open in browser**:
   Navigate to [http://127.0.0.1:5000](http://127.0.0.1:5000)
