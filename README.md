# Rollcall — Attendance Monitoring System

An institutional attendance monitoring web application built with React, TypeScript, Tailwind CSS, and Firebase Cloud Firestore.

## Core Capabilities

- **Overview (`#overview`)**: Summary of active courses, enrolled students, today's attendance rate, students below the 80% attendance threshold, recent check-ins, and an optional sample roster loader.
- **Daily Roll Call (`#roll-call`)**: Select a course section and session date, mark students as `Present`, `Late`, `Absent`, or `Excused`, record optional remarks, or mark all active students present in one batch.
- **Student Roster (`#roster`)**: Full CRUD directory for enrolled students with live search, course/status filtering, input validation, cascade delete confirmation, and per-student attendance history.
- **Courses & Sections (`#courses`)**: Full CRUD management for course sections, meeting schedules, rooms, and assigned instructors.
- **Attendance Reports (`#reports`)**: Filterable student standing analytics and audit ledger with inline record editing, deletion, and CSV export.

## Project Structure

```text
├── firebase-blueprint.json       # Firestore entities & collection schema
├── firestore.rules               # Hardened Firestore Security Rules
├── firestore.rules.test.ts       # Adversarial security rule test matrix
├── src/
│   ├── components/
│   │   ├── auth/AuthGate.tsx     # Google Sign-In screen
│   │   ├── layout/AppShell.tsx   # Responsive sidebar, header, & mobile drawer
│   │   ├── ui/                   # Reusable accessible UI primitives
│   │   └── ErrorBoundary.tsx     # React error boundary
│   ├── context/AuthContext.tsx   # Firebase Auth state & profile sync
│   ├── lib/
│   │   ├── firebase.ts           # Firebase SDK initialization & error wrapper
│   │   └── validation.ts         # Schema-aligned form validation & CSV export
│   ├── services/
│   │   └── attendanceService.ts  # Firestore CRUD & live subscriptions
│   ├── types/attendance.ts       # TypeScript domain models
│   └── views/                    # Five primary application views
```

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Ensure `firebase-applet-config.json` contains your Firebase project configuration (`projectId`, `apiKey`, `authDomain`, `appId`, `firestoreDatabaseId`) and that Google Authentication and Cloud Firestore are enabled in your Firebase project.
3. Deploy Firestore Security Rules from `firestore.rules` and lint them with:
   ```bash
   npx eslint firestore.rules
   ```
4. Start the development server on port 3000:
   ```bash
   npm run dev
   ```
5. Build for production:
   ```bash
   npm run build
   ```
