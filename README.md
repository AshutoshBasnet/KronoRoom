# 🏛️ KronoRoom — Examination Attendance & Monitoring System (`Examination-Version`)

**KronoRoom (`Examination-Version`)** is a real-time Full-Stack MERN (MongoDB, Express.js, React 19, Node.js) **Examination Attendance and Monitoring System** tailored for **Student Services** at **London Metropolitan University** (Islington College).

Pivoted from the original classroom booking platform (preserved on the `Classroom-Version` branch), this version streamlines examination administration across **10 examination venues (260 total seats)** with standardized fixed-schema Excel bulk imports, manual candidate management, strict Role-Based Access Control (RBAC), and live WebSocket-powered attendance monitoring.

> **Branch:** `Examination-Version` &nbsp;|&nbsp; **Original Booking App:** `Classroom-Version` &nbsp;|&nbsp; **Primary Client:** Student Services

---

## 🚀 Key Features & Capabilities

- 🏢 **10-Venue Examination Setup (260 Seats Total):** Pre-configured for **6 Alumni Block written examination halls** (`AB-101` to `AB-106`, 30 seats each = 180 seats) and **4 Computer Practical Labs** (`LAB-01` to `LAB-04`, 20 seats each = 80 seats).
- 📊 **Standardized Excel Student Database (`.xlsx`):**
  - Download a standardized `.xlsx` template with locked schema columns.
  - **Bulk Excel import** with strict server-side validation (header schema match, email format, active venue check, seat prefix/capacity bounds, duplicate `LMU_ID` and duplicate `Exam_Room + Seat_Number` detection).
  - **Atomic-style upsert** per `LMU_ID` (adds new candidates, updates existing records seamlessly).
  - **Excel export** of the live examination attendance roster.
- ✍️ **Manual Candidate Management:** Add, edit, and delete individual candidate records directly from the `/exams` console using the exact same fixed-schema validation rules.
- ⚡ **Real-Time Live Monitoring & Socket.io Sync:** Instant attendance updates (`Present`, `Late`, `Absent`, `Pending`) broadcast via `Socket.io` (`exam:updated`, `exam:attendanceUpdated`) across the `/exams` console and `/dashboard` venue grid without page reloads.
- 🔐 **Role-Based Access Control (RBAC):** Distinct server-enforced and route-guarded permissions for **Student Services (`admin`)**, **Invigilators / Faculty (`teacher`)**, and **Students (`student`)**.
- 💺 **Interactive Seat Map & Live Venue Status:** Aggregated live occupancy combining active sessions and checked-in exam candidates (`Present` / `Late`) per venue, with a `Live Status` indicator.
- 🌊 **Modern Institutional UI:** React 19 + Tailwind CSS v4 with obsidian slate surfaces, Royal Blue accents, Framer Motion transitions, 3D adaptive navigation bar, and WebGL fluid background (`ogl`).
- 💾 **Dual-Mode Zero-Config Database:** Connects to MongoDB / MongoDB Atlas via `MONGO_URI`, or automatically falls back to an embedded `mongodb-memory-server` instance with automatic seeding of the 10-venue examination dataset.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4, Framer Motion, WebGL / OGL (`MetaBalls`), Lucide React, Axios, Socket.io Client, React Router v7, `date-fns` |
| **Backend** | Node.js (ES Modules), Express.js 4, Socket.io 4, Mongoose 8, MongoDB / `mongodb-memory-server`, JSON Web Tokens (JWT), Bcrypt.js, Multer 2, SheetJS (`xlsx`), CORS |
| **Architecture & Tools** | RESTful APIs, Full-Duplex WebSockets, Role-Based Access Control (RBAC), Strict Excel Schema Validation, Oxlint |

---

## 🏗️ Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                               │
│  React 19 (Vite) • Tailwind CSS v4 • Exam Monitoring Console (/exams)   │
│  Live Venue Dashboard (/dashboard) • Interactive Seat Map • RBAC Routes │
└──────────────────┬─────────────────────────────────────▲────────────────┘
                   │ HTTP REST (Axios + Bearer JWT)      │ WebSockets
                   │ & Multipart .xlsx Upload            │ (Socket.io Events)
                   ▼                                     │
┌────────────────────────────────────────────────────────┴────────────────┐
│                           APPLICATION SERVER                            │
│  Node.js (ESM) • Express.js • Socket.io Event Bus • RBAC Middleware     │
│  - /api/auth     : JWT Authentication & User Profiles                   │
│  - /api/rooms    : 10 Exam Venues & Live Status (with Attendance)       │
│  - /api/exams    : Roster, Excel Template/Import/Export & Attendance    │
│  - /api/bookings : Session/Seat Booking Support                         │
└──────────────────┬──────────────────────────────────────────────────────┘
                   │ Mongoose ODM
                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                          PERSISTENCE LAYER                              │
│  MongoDB / Atlas  OR  Embedded mongodb-memory-server (Auto-Seeded)      │
│  - Users           : Credentials, ID cards & RBAC roles                 │
│  - Rooms           : 10 exam venues (6 Alumni Block + 4 Computer Labs)  │
│  - ExamCandidates  : Fixed-schema roster, unique room+seat, attendance  │
│  - Bookings        : Active exam sessions & legacy room reservations    │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 📄 Standardized Excel Import Schema

Every bulk `.xlsx` upload (max **5 MB**) and manual record creation/edit is strictly validated against these exact 7 columns:

| Column Header | Validation Rules | Example |
| :--- | :--- | :--- |
| `LMU_ID` | Required, unique, trimmed & uppercased | `23049036` |
| `Full_Name` | Required | `Ashutosh Basnet` |
| `Email` | Required, valid email format, lowercased | `np01cp4a230190@islingtoncollege.edu.np` |
| `Module_Code` | Required, trimmed & uppercased | `CS6P05NI` |
| `Exam_Room` | Required, must match an active venue (`AB-101`–`AB-106`, `LAB-01`–`LAB-04`) | `AB-101` |
| `Seat_Number` | Required, unique per room; format `S-01`–`S-30` (Alumni Block) or `PC-01`–`PC-20` (Labs) | `S-01` / `PC-01` |
| `Attendance_Status` | Must be one of: `Pending`, `Present`, `Absent`, `Late` | `Pending` |

Uploads with missing columns, unexpected extra columns, invalid venues, out-of-range seat numbers, or duplicate `LMU_ID` / seat assignments are rejected with row-level error details.

---

## 🔐 Role-Based Access Control (RBAC)

| Role | Label | Portal | Permissions |
| :--- | :--- | :--- | :--- |
| `admin` | **Student Services** | `/login/faculty` | Full access: download `.xlsx` template, bulk Excel import, export attendance, add/edit/delete candidates, mark live attendance, manage venues (`/admin`). *(Security policy enforces `admin@londonmet.ac.uk` as the sole master admin during auto-seed.)* |
| `teacher` | **Invigilator / Faculty** | `/login/faculty` | View all candidates across venues, filter by room/status, mark live attendance (`Present`, `Late`, `Absent`, `Pending`), and export attendance `.xlsx` sheets. |
| `student` | **Student** | `/login/student` | Read-only view scoped strictly to their own assigned exam room, seat number, module, and attendance status on `/exams`, plus live venue overview on `/dashboard`. |

---

## 🏢 Examination Venue Roster (10 Rooms • 260 Seats)

### Alumni Block — Written Examination Halls (180 Seats)
| Room Number | Building | Capacity | Type | Seat Format |
| :--- | :--- | :--- | :--- | :--- |
| `AB-101` – `AB-106` | Alumni Block | 30 seats each (180 total) | `written_exam_hall` | `S-01` – `S-30` |

### Computer Labs — Practical Examinations (80 Seats)
| Room Number | Building | Capacity | Type | Seat Format |
| :--- | :--- | :--- | :--- | :--- |
| `LAB-01` – `LAB-04` | Computer Labs | 20 seats each (80 total) | `computer_lab` | `PC-01` – `PC-20` |

---

## ⚡ Quick Start Guide

### 1. Prerequisites
- **Node.js** (v18+ recommended)
- **npm** (v9+ recommended)

### 2. Switch to This Branch
```bash
git checkout Examination-Version
```

### 3. Environment Setup
Create a `.env` file in the project root (or `server/`):
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/smart-classroom
JWT_SECRET=your_secure_jwt_secret_key
CLIENT_URL=http://localhost:5173
```
*(If local/remote MongoDB is unreachable, the server automatically starts an in-memory `mongodb-memory-server` database and auto-seeds all 10 venues, users, and sample candidates via `server/utils/autoSeed.js`.)*

### 4. Install Dependencies
```bash
# Server dependencies
npm install --prefix server

# Client dependencies
npm install --prefix client
```

### 5. Run the Application
```bash
# Backend API & Socket.io server (http://localhost:5000)
npm run server

# Frontend Vite dev server (http://localhost:5173)
npm run client
```
- **API Health Check:** `http://localhost:5000/api/health`
- **Production Build Check:** `npm run build` (outputs to `client/dist`)

> **Note on Seeding:** On startup against an empty database, `server/utils/autoSeed.js` automatically seeds the 10-venue examination dataset and sample `ExamCandidate` records. The standalone `npm run seed` script (`server/seed.js`) is retained from the legacy classroom-booking setup.

---

## 🔑 Preloaded Test Accounts (Password: `Password123`)

| Role | Name | Email | ID Number | Portal |
| :--- | :--- | :--- | :--- | :--- |
| **Student Services (`admin`)** | Student Services Admin | `admin@londonmet.ac.uk` | `SS-ADM-001` | `/login/faculty` |
| **Invigilator (`teacher`)** | Subigyan Adhikari | `s.adhikari@londonmet.ac.uk` | `LM-INV-101` | `/login/faculty` |
| **Student (`student`)** | Ashutosh Basnet | `np01cp4a230190@islingtoncollege.edu.np` | `23049036` | `/login/student` |
| **Student (`student`)** | Anmol Poudel | `a.poudel@londonmet.ac.uk` | `24046712` | `/login/student` |
| **Student (`student`)** | Parjun Rai | `p.rai@londonmet.ac.uk` | `23049041` | `/login/student` |

---

## 📡 API Reference Summary

### Examination Attendance & Monitoring (`/api/exams`)
| Method | Endpoint | Access (RBAC) | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/exams/summary` | Public | Live aggregated counts across all 10 venues (260 seats) |
| `GET` | `/api/exams/candidates` | `student`, `teacher`, `admin` | List candidates (students see only their own record) |
| `GET` | `/api/exams/template` | `admin` | Download standardized `.xlsx` template (`KronoRoom_Exam_Template.xlsx`) |
| `GET` | `/api/exams/export` | `admin`, `teacher` | Export current roster & attendance as `.xlsx` |
| `POST` | `/api/exams/import` | `admin` | Bulk upload `.xlsx` (`multipart/form-data`, field: `file`) with strict validation |
| `POST` | `/api/exams/candidates` | `admin` | Manually add a candidate within fixed schema |
| `PUT` | `/api/exams/candidates/:id` | `admin` | Manually update a candidate record |
| `DELETE` | `/api/exams/candidates/:id` | `admin` | Remove a candidate record |
| `PATCH` | `/api/exams/candidates/:id/attendance` | `admin`, `teacher` | Mark live attendance (`Present`, `Late`, `Absent`, `Pending`) |

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new user account
- `POST /api/auth/login` — Authenticate and receive JWT token
- `GET /api/auth/me` — Retrieve authenticated user profile

### Examination Venues (`/api/rooms`)
- `GET /api/rooms` — List active venues with optional filters (`type`, `building`, `minCapacity`, `search`)
- `GET /api/rooms/live-status` — Real-time venue occupancy combined with exam attendance breakdown (`assigned`, `present`, `late`, `absent`, `pending`)
- `GET /api/rooms/:id` — Retrieve single venue details
- `POST /api/rooms` • `PUT /api/rooms/:id` • `DELETE /api/rooms/:id` — Manage venues *(Admin only)*

### Bookings & Sessions (`/api/bookings`)
- `POST /api/bookings` — Create session/seat booking with conflict detection
- `GET /api/bookings/my-bookings` — Personal session history
- `GET /api/bookings/room/:roomId` — Active bookings for a venue
- `GET /api/bookings/all` — Campus-wide logs *(Admin only)*
- `PATCH /api/bookings/:id/cancel` — Cancel booking *(Owner or Admin)*
- `PATCH /api/bookings/:id/check-in` — Check in to session

---

## 🧭 Frontend Routes

| Route | View | Access |
| :--- | :--- | :--- |
| `/` | Landing page (Examination Attendance & Monitoring overview) | Public |
| `/dashboard` | Live Exam Venue Monitoring grid (10 venues, `Live Status`) | Public |
| `/exams` | Examination Attendance & Monitoring Console (Excel import/export, live marking) | Authenticated (`admin`, `teacher`, `student`) |
| `/login/student` | Student Portal login (with quick-fill demo accounts) | Public |
| `/login/faculty` | Student Services & Invigilator login (with quick-fill demo accounts) | Public |
| `/register` | New account registration | Public |
| `/my-bookings` | Personal schedule / reservations | Authenticated |
| `/admin` | Venue & system administration console | `admin` only |

---

## 🎓 Academic Project Context

- **Module:** CS6P05NI Project (London Metropolitan University / Islington College)
- **Student:** Ashutosh Basnet (`23049036` • `np01cp4a230190@islingtoncollege.edu.np`)
- **Client:** Student Services
