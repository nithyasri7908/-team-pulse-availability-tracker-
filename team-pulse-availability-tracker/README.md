# TEAM PULSE

**Know Your Team. Track Availability.**

TEAM PULSE is a full-stack Team Availability Tracker web application built with HTML5, CSS3, Vanilla JavaScript, Python Flask, and SQLite. It provides a clean, responsive SaaS dashboard where teams can inspect member availability, toggle statuses with strict server-confirmed updates, and persist every change in SQLite.

---

## Features

- **Server-Confirmed Availability Toggles**: Clicking a member's toggle sends a `PATCH /members/<id>` request to the backend and waits for database confirmation before updating the card color, status label, and summary counters.
- **Automatic Error Rollback**: If a network error, validation failure, or database error occurs, the toggle immediately reverts to its original state, preserves the original card color and counts, and shows a dismissible error notification.
- **Concurrent Request Lock**: Prevents duplicate simultaneous `PATCH` requests for the same team member while an update is in flight.
- **Live Summary Metrics**: Displays Total Team Members, Available Members, and Not Available Members using tabular numerals derived directly from server state.
- **Visual Status Clarity**: Available members appear on green cards with a check indicator; unavailable members appear on grey cards with a neutral indicator.
- **Search & Availability Filtering**: Filter the roster in real time by member name and availability status (`All`, `Available`, `Not Available`).
- **Light & Dark Mode**: Persistent theme toggle with accessible contrast across all surfaces.
- **Mobile-First Responsive Design**: Adapts smoothly across desktop, laptop, tablet, and mobile viewports with zero horizontal overflow.

---

## Technologies Used

- **Frontend**: HTML5, CSS3 (Custom Properties, Grid, Flexbox), Vanilla JavaScript (`fetch` API)
- **Backend**: Python 3.11+, Flask, Flask-CORS, Gunicorn
- **Database**: SQLite (`sqlite3` with WAL mode and parameterized SQL queries)
- **Deployment**: GitHub, Netlify (Frontend), Render (Backend + Persistent Disk)

---

## Project Structure

```text
team-pulse-availability-tracker/
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
│
├── backend/
│   ├── app.py
│   ├── database.py
│   └── requirements.txt
│
├── screenshots/
│   └── README.md
│
├── .gitignore
└── README.md
```

---

## Database Schema

SQLite table: `members`

| Column      | Type    | Constraints                     |
| ----------- | ------- | ------------------------------- |
| `id`        | INTEGER | `PRIMARY KEY AUTOINCREMENT`     |
| `name`      | TEXT    | `NOT NULL`                      |
| `role`      | TEXT    | `NOT NULL`                      |
| `available` | BOOLEAN | `NOT NULL DEFAULT 0`            |

On first startup, `init_db()` creates the `members` table if it does not exist and seeds 8 sample team members only when the table is empty (`COUNT(*) == 0`), preventing duplicates on restarts.

---

## API Documentation

### 1. `GET /health`

Returns backend and database health status.

**Response (`200 OK`):**
```json
{
  "status": "ok",
  "service": "team-pulse-backend",
  "database": "connected",
  "member_count": 8
}
```

### 2. `GET /members`

Retrieves all team members ordered by `id`.

**Response (`200 OK`):**
```json
{
  "members": [
    {
      "id": 1,
      "name": "Maya Lin",
      "role": "Project Manager",
      "available": true
    }
  ]
}
```

### 3. `PATCH /members/<int:id>`

Updates a team member's availability after validating that `available` is a strict boolean (`true` or `false`).

**Request Body:**
```json
{
  "available": false
}
```

**Success Response (`200 OK`):**
```json
{
  "member": {
    "id": 1,
    "name": "Maya Lin",
    "role": "Project Manager",
    "available": false
  }
}
```

**Error Responses:**
- `400 Bad Request`: Invalid JSON, missing `available`, or non-boolean `available` value.
- `404 Not Found`: Member ID does not exist.
- `500 Internal Server Error`: SQLite persistence error.

---

## Local Installation Instructions

### Backend Setup (Flask + SQLite)

1. Navigate to the backend directory:
   ```bash
   cd team-pulse-availability-tracker/backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   python3 -m venv venv
   source venv/bin/activate   # On Windows: venv\Scripts\activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Start the Flask development server:
   ```bash
   python app.py
   ```
   The API will run at `http://127.0.0.1:5000`.

### Frontend Setup

1. Open `team-pulse-availability-tracker/frontend/script.js` and verify `API_BASE_URL` points to `http://127.0.0.1:5000` for localhost.
2. Serve the `frontend/` folder with any static server (no Node.js build step required):
   ```bash
   cd team-pulse-availability-tracker/frontend
   python3 -m http.server 8080
   ```
3. Open `http://127.0.0.1:8080` in your browser.

---

## GitHub Push Instructions

```bash
cd team-pulse-availability-tracker
git init
git add .
git commit -m "Initial commit: TEAM PULSE availability tracker"
git branch -M main
git remote add origin https://github.com/<your-username>/team-pulse-availability-tracker.git
git push -u origin main
```

---

## Render Deployment (Backend)

1. Create a new **Web Service** on Render connected to your GitHub repository.
2. Configure the service:
   - **Root Directory**: `backend`
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `gunicorn app:app`
3. Attach a **Persistent Disk** in Render:
   - **Mount Path**: `/var/data`
4. Configure **Environment Variables** on Render:
   - `DATABASE_PATH`: `/var/data/team_pulse.db`
   - `CORS_ORIGINS`: `https://<your-netlify-site>.netlify.app`
5. Deploy and verify `https://<your-render-service>.onrender.com/health`.

---

## Netlify Deployment (Frontend)

1. Update `API_BASE_URL` in `frontend/script.js` to your Render backend URL (e.g. `https://team-pulse-backend.onrender.com`).
2. Commit and push the updated `frontend/script.js` to GitHub.
3. In Netlify, click **Add new site -> Import an existing project** and select your repository.
4. Set build settings:
   - **Base directory**: `team-pulse-availability-tracker` (or leave empty if repo root is `team-pulse-availability-tracker`)
   - **Publish directory**: `frontend`
   - **Build command**: *(leave blank — static HTML/CSS/JS requires no build)*
5. Deploy and verify the live dashboard loads all 8 members and persists toggles across refreshes.

---

## Environment Variables

| Variable        | Default                                         | Description                                               |
| --------------- | ----------------------------------------------- | --------------------------------------------------------- |
| `DATABASE_PATH` | `<backend_dir>/team_pulse.db`                   | Filesystem path for SQLite database (set `/var/data/team_pulse.db` on Render) |
| `CORS_ORIGINS`  | `*`                                             | Comma-separated list of allowed frontend origins          |
| `PORT`          | `5000`                                          | Port used when running `python app.py` locally            |
| `FLASK_DEBUG`   | `false`                                         | Enables Flask debug mode locally (`true` / `false`)       |

---

## Testing Checklist

- [ ] `GET /health` returns HTTP `200` with `"status": "ok"` and `"member_count": 8`.
- [ ] `GET /members` returns all 8 initial team members without duplicates after restart.
- [ ] Available members render with green cards; unavailable members render with grey cards.
- [ ] Top summary counters (`Total`, `Available`, `Not Available`) always match the member cards.
- [ ] Toggling a member sends `PATCH /members/<id>` and updates UI only after HTTP `200`.
- [ ] Refreshing the page preserves all updated availability states from SQLite.
- [ ] Sending an invalid body (`{"available": "yes"}`) returns HTTP `400`.
- [ ] Sending a request to an unknown ID (`PATCH /members/999`) returns HTTP `404`.
- [ ] Stopping the backend during a toggle restores the original toggle position, card color, and counters, and displays a friendly error toast.
- [ ] Search by name and availability filters (`All`, `Available`, `Not Available`) work accurately.
- [ ] Responsive layout stacks cleanly at 390px mobile width with no horizontal overflow.

---

## Screenshots

### Desktop View
See `screenshots/README.md` for capturing `screenshots/desktop-dashboard.png` (1440px).

### Mobile View
See `screenshots/README.md` for capturing `screenshots/mobile-dashboard.png` (390px).

---

## Future Enhancements

- Add member creation, role editing, and archive controls.
- Add optional status notes (e.g., "In Focus Mode", "Out on PTO") with return timestamps.
- Add role-based authentication and team workspace switching.
- Add WebSocket or Server-Sent Events (SSE) push sync across open browser tabs.
