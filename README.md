# Iron Log — Workout Tracker

A mobile-first Progressive Web App (PWA) workout tracker built with Next.js and Supabase. Designed for a single user — fast, intuitive, and built around the gym workflow.

## Tech Stack

- **Frontend**: Next.js 14 (App Router), Tailwind CSS, shadcn/ui
- **Backend/DB**: Supabase (PostgreSQL + Auth + Storage)
- **Offline**: IndexedDB via Dexie.js with sync queue
- **Charts**: Recharts
- **State**: Zustand (active workout persistence)

## Getting Started

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.local.example .env.local
# Edit .env.local with your Supabase credentials

# Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) on your phone or browser.

## Supabase Setup

1. Create a Supabase project at [supabase.com](https://supabase.com)
2. Run the migration in `supabase/migrations/001_initial_schema.sql` in the SQL editor
3. Copy your project URL and anon key to `.env.local`

> The app works fully offline without Supabase configured — data persists locally in IndexedDB.

## Features

- **Workout Logging** — Start blank or from a routine, log sets with weight/reps, auto-timer
- **PR Detection** — Real-time personal record tracking (max weight, max reps, max volume, estimated 1RM)
- **183+ Exercises** — Pre-loaded exercise library across all muscle groups
- **Routines** — Create, edit, and start workouts from saved routines
- **Progress Charts** — Volume over time, workouts per week, body weight tracking, muscle frequency
- **Streaks & Stats** — Day/week/month streaks, total volume, favourite exercise
- **Rest Timer** — Auto-starts after completing a set with configurable duration
- **Offline-First** — Full functionality offline, syncs to Supabase when online
- **PWA** — Installable on iOS/Android, works without network after first load
- **Dark Mode** — Optimized for gym environments

## App Structure

```
/src
  /app
    /feed          — Workout history
    /workout       — Active workout + finish flow
    /routines      — Saved routines (CRUD)
    /progress      — Charts & analytics
    /profile       — Stats, body weight, settings
  /components
    /workout       — Exercise picker
    /ui            — shadcn/ui components
  /lib
    /supabase      — Supabase client
    /dexie         — IndexedDB schema
    /pr-engine     — Personal record detection
    /sync          — Offline sync queue
  /stores          — Zustand state
  /hooks           — Custom hooks
```
