# Exo

A practice platform for all your courses. You create courses in the **Studio**, fill them with
quizzes and exercises, and give each class a **join code**. Students create an account, type
the code, and practise. You see every result.

**For students**
- Their courses, with progress and a "Continue" button
- Quizzes one question at a time (keyboard friendly), with explanations at the end
- Coding exercises: editor + live preview + automatic checks (HTML), drafts saved in the browser
- Written exercises: they send an answer, you correct it, they see your mark and comment
- Every text can have a translation shown under it (Arabic, French… right-to-left works)

**For you (Studio)**
- Courses → sessions → activities. Publish a session when the class should see it
- Quiz builder: one answer, several answers, typed answer, code snippets, explanations.
  Or type questions quickly as plain text (see below)
- Coding exercise builder: steps, starter code, automatic checks, and a **Test** box to try the
  checks on a correct answer before students see them
- Results: a class heatmap (students × activities), a CSV export for Excel, question-by-question
  analysis ("worth explaining again in class"), and each student's code and answers
- Review inbox for written answers, with **Save and next**
- **Show to class**: a full-screen page with the join code and a QR code for the projector
- Export a course as a file, import it (next year, or share with a colleague), archive old courses

Built with Next.js, PostgreSQL (Neon), hosted on Vercel.

---

## 1. Create the database (Neon)

1. Go to **neon.tech**, create a project (region: Frankfurt is closest to Algeria).
2. Click **Connect**, choose **Pooled connection**, copy the connection string
   (it looks like `postgresql://…-pooler….neon.tech/neondb?sslmode=require`).
3. In this folder, copy `.env.example` to `.env.local` and fill it:

   ```
   DATABASE_URL="(the Neon connection string)"
   TEACHER_EMAILS="your-email@example.com"
   ```

4. Create the tables and add the Web Development course (once):

   ```powershell
   npm install
   npm run db:setup
   ```

   It prints the join code of the Web Development course. Running it again is safe: it never
   deletes anything and doesn't add a course twice.

## 2. Try it on your computer

```powershell
npm run dev
```

Open http://localhost:3000 and create an account **with the email you put in `TEACHER_EMAILS`**.
You land in the Studio.

## 3. Put it online (Vercel)

1. Push this folder to a GitHub repository.
2. On **vercel.com** → **Add New… → Project** → import the repository.
3. Before clicking Deploy, open **Environment Variables** and add `DATABASE_URL` and
   `TEACHER_EMAILS` (and `NEXT_PUBLIC_SITE_NAME` if you want another name).
   Or: in the Vercel project → **Storage** → connect your Neon database, it adds `DATABASE_URL`.
4. Deploy. If you change an environment variable later, redeploy.

On Vercel, every deploy runs the database setup first (`npm run vercel-build`), so the tables
and the Web Development course are created by themselves. A seed course is imported only once:
renaming or deleting it later never brings it back.

## 4. First day with a class

1. Studio → your course → **Show to class**. Put it on the projector.
2. Students open the site (or scan the QR code), create an account, and type the code.
3. They appear in **Students**. Publish the sessions you want them to practise.

A student can be in several courses. A new code (Settings) stops the old one; students already
in the course stay in.

---

## Writing quiz questions fast

In a quiz, click **Add from text…** and type:

```
Which tag makes the biggest title?
* <h1>
- <h6>
- <title>
> h1 is the most important heading.
~ ما هو الوسم الذي يصنع أكبر عنوان؟

Which are block elements?
* div
* p
- span

What does CSS stand for?
= Cascading Style Sheets
```

| Line starts with | Meaning |
|---|---|
| *(nothing)* | the question |
| `*` | a right option (two or more `*` = "choose all that apply") |
| `-` | a wrong option |
| `=` | an accepted typed answer (capitals, accents and spaces don't matter) |
| `>` | explanation shown after answering |
| `~` | translation of the question |

Leave an empty line between questions. Options are shuffled for each student, so write them in
any order. Use `backticks` around code in any text; it shows as code.

## Automatic checks (coding exercises)

Each check has a **label** (what the student reads, with ✓ or ✗) and a kind:

| Kind | Passes when |
|---|---|
| Element exists | the CSS selector matches at least *min* (and at most *max*) elements |
| Element has text | an element matching the selector has a text matching the pattern |
| Element contains | an element matching the selector has *min* children matching the 2nd selector |
| Each one contains | every element matching the selector contains the 2nd selector |
| Same attribute value | all matching elements share the attribute value (radio buttons with one `name`) |
| Code matches | the code matches a pattern (regular expression, case ignored); can be "must not match" |
| Appears in order | the patterns appear one after the other in the code |
| Special check | ready-made: labels linked to fields, rowspan tables, default radio button |

Write a correct answer in **Test your checks**: every check should pass on it and fail on the
starter code.

## Course files (export / import)

Settings → **Export** downloads the course as JSON (`"format": "course-v1"`), without student data.
Studio → **Import** creates a new course from such a file. `db/seed/*.json` are imported by
`npm run db:setup` (that's where the Web Development course comes from): put another course file
there to have it created on a fresh database.

## Files

```
db/schema.sql                 tables
db/seed/web-development.json  the Web Development course (sessions 1 and 2)
scripts/setup-db.mjs          npm run db:setup
src/lib/                      auth, database, courses, grading, checks, validation
src/app/home, courses, learn  student pages
src/app/studio/               teacher pages (courses, editors, results, students, review)
src/app/actions/              server actions (everything that changes data)
```

If you used the first version of this site, its old tables (`quiz_attempts`,
`exercise_submissions`) are not used anymore; you can leave them or drop them in Neon.
