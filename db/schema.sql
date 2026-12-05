-- Creates every table. Safe to run again: npm run db:setup

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

-- A course: Web Development, Networks, Python…
CREATE TABLE IF NOT EXISTS courses (
  id          SERIAL PRIMARY KEY,
  title       TEXT NOT NULL,
  title_tr    TEXT,                       -- optional translation of the title
  description TEXT NOT NULL DEFAULT '',
  color       TEXT NOT NULL DEFAULT 'teal',
  icon        TEXT NOT NULL DEFAULT '📘',
  join_code   TEXT NOT NULL UNIQUE,       -- students type it to join
  archived    BOOLEAN NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS enrollments (
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, course_id)
);

-- A session (class) inside a course. Students only see published sessions.
CREATE TABLE IF NOT EXISTS units (
  id         SERIAL PRIMARY KEY,
  course_id  INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  position   INTEGER NOT NULL DEFAULT 0,
  title      TEXT NOT NULL,
  title_tr   TEXT,
  published  BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS units_course_idx ON units(course_id);

-- A quiz or an exercise inside a session. Its content is in data (JSON).
CREATE TABLE IF NOT EXISTS activities (
  id         SERIAL PRIMARY KEY,
  unit_id    INTEGER NOT NULL REFERENCES units(id) ON DELETE CASCADE,
  position   INTEGER NOT NULL DEFAULT 0,
  kind       TEXT NOT NULL CHECK (kind IN ('quiz', 'exercise')),
  title      TEXT NOT NULL,
  title_tr   TEXT,
  data       JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS activities_unit_idx ON activities(unit_id);

-- Every time a student submits a quiz.
CREATE TABLE IF NOT EXISTS attempts (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  score       INTEGER NOT NULL,
  total       INTEGER NOT NULL,
  answers     JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS attempts_user_idx ON attempts(user_id, activity_id);
CREATE INDEX IF NOT EXISTS attempts_activity_idx ON attempts(activity_id);

-- The latest work of a student on an exercise.
-- Coding exercises: passed/total checks. Written exercises: status, points, feedback.
CREATE TABLE IF NOT EXISTS submissions (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_id INTEGER NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
  content     TEXT NOT NULL,
  passed      INTEGER,
  total       INTEGER,
  best_passed INTEGER,
  status      TEXT NOT NULL DEFAULT 'checked' CHECK (status IN ('checked', 'pending', 'reviewed')),
  points      INTEGER,
  feedback    TEXT,
  attempts    INTEGER NOT NULL DEFAULT 1,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  PRIMARY KEY (user_id, activity_id)
);
CREATE INDEX IF NOT EXISTS submissions_activity_idx ON submissions(activity_id);
CREATE INDEX IF NOT EXISTS submissions_status_idx ON submissions(status);

-- Seed files already imported (so a deploy never adds a course twice, even if it was renamed or deleted)
CREATE TABLE IF NOT EXISTS seeds (
  file TEXT PRIMARY KEY,
  imported_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
