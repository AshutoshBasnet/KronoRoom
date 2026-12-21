<div align="center">
  <img src="client/public/kronoroom-logo.png" alt="KronoRoom" width="260" />
  <p><strong>Examination Attendance, Seat Allocation &amp; Live Venue Monitoring System</strong></p>
  <p>London Metropolitan University (Islington College) &middot; Student Services</p>
</div>

---

## Overview

**KronoRoom** is a full-stack web application built for Student Services to manage examination room seating, standardized Excel candidate rosters, and real-time attendance tracking across written exam halls and computer practical labs.

> **Branch:** `Examination-Version` &nbsp;|&nbsp; **Legacy Classroom Booking App:** `Classroom-Version`

## Key Features

- **Standardized Excel Workflows (`.xlsx`):** Downloadable 7-column template, bulk candidate import with row-level schema validation (`LMU_ID`, room/seat bounds, duplicate detection), and live attendance export.
- **Manual Candidate Management:** Create, edit, and delete candidate records directly in the Attendance Roster console using the same server-side validation rules.
- **Real-Time Venue & Attendance Sync:** Live WebSocket updates via Socket.io broadcast attendance changes (`Present`, `Late`, `Absent`, `Pending`) and room occupancy across all connected clients without reloading.
- **Interactive Seat Maps & Booking:** Live seat availability (`Available`, `Reserved`, `Occupied`, `Selected`), seat-level conflict prevention, and automatic switching to **Full Venue** scope when all seats in an unoccupied room are selected.
- **Role-Based Access Control (RBAC):** Separate permissions and login portals for Student Services (`admin`), Invigilators/Faculty (`teacher`), and Students (`student`).
- **Zero-Config Database Resilience:** Connects to MongoDB / MongoDB Atlas via `MONGO_URI`, with automatic fallback to an embedded `mongodb-memory-server` instance and initial data seeding when empty.

## Venue Configuration

| Block | Rooms | Capacity | Type | Seat Format |
| :--- | :--- | :--- | :--- | :--- |
| Alumni Block | `AB-101` – `AB-103` (3) | 30 each (90) | Written Exam Hall | `S-01` – `S-30` |
| Computer Labs | `LAB-01` – `LAB-03` (3) | 20 each (60) | Computer Practical Lab | `PC-01` – `PC-20` |
| **Total** | **6 Rooms** | **150 Seats** | — | — |

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS 4, React Router 7, Axios, Socket.io Client, Lucide React, `date-fns` |
| **Backend** | Node.js (ESM), Express 4, MongoDB / Mongoose 8, `mongodb-memory-server`, Socket.io 4, SheetJS (`xlsx`), Multer, JWT, `bcryptjs` |

## Roles & Access

| Role | Access Summary |
| :--- | :--- |
| **Student Services (`admin`)** | Full venue CRUD (`/admin`), Excel template/import/export, candidate CRUD, attendance marking, and full booking management. |
| **Invigilator / Faculty (`teacher`)** | View all candidates, mark live attendance, export `.xlsx` sheets, and schedule room/seat sessions (up to 6h, 30 days ahead). |
| **Student (`student`)** | View live exam venues, inspect their own assigned room/seat/attendance record, and book study sessions (up to 2h, 1 day ahead). |

## Getting Started

### Prerequisites
- Node.js v18+ and npm v9+

### 1. Configure Environment
Create a `.env` file in the **project root** (automatically loaded by `server/server.js`):

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
CLIENT_URL=http://localhost:5173
```

### 2. Install Dependencies

```bash
npm install --prefix server
npm install --prefix client
```

### 3. Run in Development

```bash
# Start backend API & Socket.io server (http://localhost:5000)
npm run dev --prefix server

# Start frontend dev server (http://localhost:5173)
npm run dev --prefix client
```

- Health check: `http://localhost:5000/api/health`
- Production client build: `npm run build --prefix client`

## Application Structure

| Route | Purpose | Access |
| :--- | :--- | :--- |
| `/` | System overview & live venue summary | Public |
| `/dashboard` | Live Exam Venues & interactive seat maps (default post-login view) | Public |
| `/exams` | Attendance Roster, Excel import/export & live marking | Authenticated |
| `/my-bookings` | Personal schedule, check-in & cancellation | Authenticated |
| `/admin` | Venue management & booking logs | `admin` only |
| `/login/student` · `/login/faculty` · `/register` | Authentication portals | Public |

### API Modules
- `/api/auth` — Registration, JWT login, and current user profile
- `/api/rooms` — Venue listing, live occupancy & attendance breakdown, admin CRUD
- `/api/exams` — Summary, candidate CRUD, Excel template/import/export, live attendance marking
- `/api/bookings` — Seat-level booking creation, history, check-in, and cancellation

## Excel Import Schema

Bulk `.xlsx` uploads (max 5 MB) and manual edits strictly enforce these 7 columns:

`LMU_ID` · `Full_Name` · `Email` · `Module_Code` · `Exam_Room` · `Seat_Number` · `Attendance_Status`

Allowed statuses: `Pending`, `Present`, `Absent`, `Late`.

## Project Context

- **Module:** CS6P05NI Project — London Metropolitan University (Islington College)
- **Developer:** Ashutosh Basnet (`23049036`)
- **Client:** Student Services — Examination Office
