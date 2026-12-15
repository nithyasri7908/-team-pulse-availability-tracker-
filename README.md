# 👥 TEAM PULSE – Team Availability Tracker

### Know Your Team. Track Availability.

TEAM PULSE is a full-stack web application designed to track team members' availability through an interactive dashboard.

Users can view team members, check their availability status, and update their status using toggle switches. All availability changes are stored in an SQLite database and remain saved even after refreshing the website.

## 🚀 Features

- Display team members with their names and roles.
- Interactive availability toggle switches.
- Green cards for Available members.
- Grey cards for Not Available members.
- Live Available Members counter.
- Total team members counter.
- Dynamic availability status updates.
- SQLite database integration.
- Persistent availability states.
- Server-confirmed status updates.
- Automatic rollback when an update request fails.
- Search team members by name.
- Filter members by availability.
- Responsive mobile-friendly dashboard.
- Dark and light mode.

## 🛠️ Technologies Used

### Frontend
- HTML5
- CSS3
- JavaScript

### Backend
- Python
- Flask
- Flask-CORS

### Database
- SQLite

### Deployment
- GitHub
- Netlify – Frontend Hosting
- Render – Backend Hosting

## ⚙️ Application Workflow

1. User opens the TEAM PULSE dashboard.
2. Frontend sends a GET request to the Flask backend.
3. Backend retrieves all team members from SQLite.
4. Team member cards are displayed with their saved availability status.
5. User changes a member's availability using the toggle switch.
6. Frontend sends a PATCH request to the backend.
7. Backend validates and updates the database.
8. After successful server confirmation, the frontend updates the card color and availability counter.
9. If the request fails, the toggle returns to its original state and an error message is displayed.

## 👨‍💻 Sample Team Members

The application starts with 8 sample team members.

| Member | Role |
|---|---|
| Arun Kumar | Project Manager |
| Priya | Frontend Developer |
| Rahul | Backend Developer |
| Divya | UI/UX Designer |
| Karthik | Database Engineer |
| Nisha | QA Tester |
| Sanjay | Python Developer |
| Meena | Software Engineer |

## 📡 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/members` | Retrieve all team members |
| PATCH | `/members/<id>` | Update member availability |
| GET | `/health` | Check backend health |

### Example PATCH Request

```json
{
  "available": true
}
```

### API Functionality

- Retrieves team member information.
- Updates availability in SQLite.
- Validates availability values.
- Returns updated member details.
- Returns HTTP 404 for unknown member IDs.
- Handles database and network errors.

## 🗄️ Database Structure

**Database:** SQLite

**Table:** `members`

| Column | Description |
|---|---|
| id | Primary key |
| name | Team member name |
| role | Member role |
| available | Availability status (true/false) |

The database is initialized automatically with sample members when it is first created.

Availability changes are stored permanently using SQLite.

## 📁 Project Structure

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

## 💻 Local Installation

### Step 1: Clone the Repository

```bash
git clone https://github.com/YOUR-USERNAME/team-pulse-availability-tracker.git
```

### Step 2: Navigate to the Project

```bash
cd team-pulse-availability-tracker
```

### Step 3: Install Backend Dependencies

```bash
cd backend
pip install -r requirements.txt
```

### Step 4: Start the Flask Backend

```bash
python app.py
```

### Step 5: Open the Frontend

Open `frontend/index.html` in your browser or use a local development server.

Configure the frontend API URL to point to your Flask backend.

## 🌐 Deployment

### Frontend – Netlify

1. Push the project to GitHub.
2. Connect the GitHub repository to Netlify.
3. Set the frontend folder as the publish directory.
4. Configure the Render backend URL in the frontend JavaScript API configuration.
5. Deploy the website.

### Backend – Render

1. Connect the GitHub repository to Render.
2. Create a new Web Service.
3. Set the Root Directory to `backend`.
4. Configure the Build Command:

```bash
pip install -r requirements.txt
```

5. Configure the Start Command:

```bash
gunicorn app:app
```

6. Configure the required environment variables.
7. Configure CORS to allow the Netlify frontend.
8. Add a Persistent Disk for SQLite database storage.

**Important:** Configure the SQLite database path to use the Render Persistent Disk mount path. Without persistent storage, database changes may not survive service replacement or redeployment.

## 🧪 Testing Checklist

- [ ] All team members are displayed correctly.
- [ ] Available members show green cards.
- [ ] Not Available members show grey cards.
- [ ] Toggle switches work correctly.
- [ ] PATCH requests update the database.
- [ ] Page refresh displays saved availability states.
- [ ] Failed requests restore the original toggle state.
- [ ] Failed requests do not change card colors.
- [ ] Available count matches the actual cards.
- [ ] Search and filter functionality work.
- [ ] Dashboard works on mobile screens.
- [ ] Database persistence works after backend restart.

## 📸 Screenshots

Add your actual application screenshots in the `screenshots/` folder.

Recommended screenshots:

1. Desktop Dashboard.
2. Mobile Dashboard.
3. Available and Not Available member cards.
4. Updated availability status.
5. Availability summary counters.

## 🔮 Future Enhancements

- Admin dashboard.
- User authentication.
- Add and remove team members.
- Team activity reports.
- Availability history.
- Email notifications.
- Export team availability reports.

## 🎯 Project Objective

The main objective of TEAM PULSE is to develop a responsive team availability management system where availability changes are stored in a database and reflected in the dashboard only after successful server confirmation.

## 👨‍💻 Project Information

**Project Name:** TEAM PULSE

**Project Type:** Full-Stack Web Development

**Repository Name:** `team-pulse-availability-tracker`

**Frontend:** HTML, CSS, JavaScript

**Backend:** Python Flask

**Database:** SQLite

**Deployment:** Netlify and Render

---

### 👥 TEAM PULSE
*Know Your Team. Track Availability.*
