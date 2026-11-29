# Stratum — AI Academic Project Mentor

Team project for the Infosys **AI Academic Project Mentor** brief (the PDF in this folder).
A student describes a project idea in 2–3 lines. Four AI agents turn it into a full blueprint: feasibility, scope and technology, a week-by-week plan, and risks. The student then tracks progress, talks to a mentor, and generates reports.

## Milestone status

| Milestone (from the brief) | Status |
|---|---|
| **1** – Research, architecture, student onboarding, idea submission | Done |
| **2** – Feasibility, scope, technology and planning agents; end-to-end validation | Done |
| **3** – Risk agent, mentor check-ins, progress tracking with plan adjustment, documentation | Done |
| **4** – Faculty dashboard, end-to-end testing, prompt tuning, final documentation | **Faculty dashboard not started** (planned for a teammate). Testing and documentation partly done. |

## What the app does

### Landing page (signed out)
- Hero with a live **idea estimator**: type an idea and see a rough feasibility preview.
- How it works, features, FAQ, and real screenshots of the app in light and dark.
- One header and a one-line footer, with no repeated links or buttons.

### Accounts and Settings
- Register, sign in, sign out, and forgot password (demo mode).
- **Settings page** (left menu, or the account menu on a phone):
  - **Profile photo** – upload, change or remove. Cropped to a square; shown in the top bar and on the profile.
  - **Personal details** (all optional) – bio, roll / register number, phone, GitHub and LinkedIn links. Each is checked before saving.
  - **Appearance** – Light, Dark or System theme.
  - **Account** – edit name and email. Changing the email asks for the current password and shows which email to use next time.
  - **Password** – change it after entering the current one.
- The name is the same everywhere (account, profile, top bar). It is edited only in Settings.

### Student profile and skill assessment (Module 1)
- A 4-step setup: **About you** (college, degree, branch, year) → **Your project** (mini or final-year project, team size, past projects, hours per week, interests) → **Skills** → **Skill quiz**.
- 13 built-in skills, plus **"Other"** to add any skill. About 47 more technologies are recognised, including other names such as *k8s* or *golang*.
- Every new or changed skill gets a **technology-specific quiz** (one easy, one medium, one hard question). A skill with no bank questions gets three experience questions instead.
- The profile page shows the student's details, bio and links, skill levels, strengths and areas worth growing.

### Idea submission and the agent pipeline (Modules 2–5)
- Validated idea form (title, description, project type, duration).
- Four agents run in order, each with a visible status, one retry, and cancel:
  **Feasibility → Scope and technology → Planning → Risk**.
- The **project page** shows four summary boxes (feasibility score, timeline, progress, top risk) and five tabs named after the agents: **Feasibility · Scope · Technology · Milestones · Risks**.
- Demo mode uses a deterministic engine (`src/agents/engine.ts`). It detects features in the idea text, matches them with the student's skills, team size and hours, and builds a realistic plan.

### Dashboard (signed in)
- Three summary tiles: projects, milestones completed, up next.
- **Current project card**
  - **Roadmap as week steps** – one numbered circle per week. Click a week to see its tasks.
  - **Real task checklist** – ticks are saved. First tick → week in progress. All ticked → week completed and the next week opens.
  - Days left or days late, a short **mentor tip** from the project's own plan, and "1 of 3 tasks done".
  - **I am stuck** – sends the problem to the mentor and opens the chat with the reply.
  - A completed week shows a short summary, **Go to next week** and **Reopen week**. The last week offers **Create final report**.
- **Project health** – feasibility score, four ratings and the top risks.
- **Skills for this project** – the skills the project needs, marked Ready / Basic / To learn, and which to learn first.
- Recent projects table and tips for a strong idea.

### Mentor chat (Module 6)
- One conversation per project, with dates, times and day dividers. History is kept per project.
- Replies are short and simple: *In short*, numbered steps, and a code example when useful. Follow-ups such as "explain simpler" work.
- The mentor knows the project's plan, the current week and the student's skills. If asked, it says it is not a person.

### Documentation (Module 7)
- On-demand synopsis, methodology, progress and final reports from the saved blueprint and progress.
- Export as PDF, Word or Markdown.

### Removed on purpose
- **Readiness score** – replaced by "Skills for this project". The score is still calculated and stored, because the backend expects it.
- **Pace tile** and **notifications** – removed at the user's request.
- **Hackathon, internship and personal-learning** project purposes – the brief is about academic projects, so only mini and final-year projects remain.

## Project structure

```
src/
  agents/      demo analysis engine and agent registry
  components/  shared UI: avatar, skill quiz, idea estimator, markdown, theme switch, user menu
  hooks/       project summaries and pipeline polling
  lib/         skills, question bank, mentor replies, weekly tasks, avatar, personal details, storage
  pages/       Home (landing + dashboard), Auth, Onboarding (profile), Settings, CreateProject,
               Projects, ProjectRun (blueprint), Mentor, Documentation
  services/    API layer (demo and live), auth, session, demo pipeline
server/        Node API with SQLite: accounts, profiles, projects, agents, integration tests
docs/          ARCHITECTURE.md and DEMO_GUIDE.md
```

## Tests

```bash
npm test        # 37 unit tests (vitest) + 21 server integration tests
npm run build   # type check and production build
```

## Known limitations

- **Live AI mode is not tested** after the latest changes (mentor prompt, AI-written quiz questions, new profile fields). Demo mode is fully tested.
- In demo mode the mentor and the quiz are built in, not real AI. The extra quiz questions should be reviewed by a subject expert.
- Saved **in this browser only**: profile photo, personal details, and the ticks on weekly tasks. The week status itself is saved normally and reaches the server.
- Email change and password change work in demo mode only. With the server, the email field is locked and the password card is hidden.
- No confirmation email is sent when the email changes.
- The landing page screenshots were taken before the latest dashboard changes.
- `docs/ARCHITECTURE.md` still mentions the readiness score and needs a refresh.

## Notes for Milestone 4 (faculty dashboard)

The faculty dashboard needs the **server (live mode)**. Demo data lives in one browser, so faculty cannot see it. Data already available per project:

- week-by-week milestone status – `GET /projects/:id/milestones`
- the full blueprint (feasibility score, risks, plan) – `GET /pipeline-runs/:id`
- the mentor conversation, including "I am stuck" messages – `GET /projects/:id/mentor/messages`
- generated reports – `POST /projects/:id/reports`

Still to add: a faculty role, faculty sign-in, and an endpoint that lists all students' projects.

See **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** for the seven modules and their milestone status, the research basis, agent roles, data models and the proposed API contract.

**Demo mode:** leave `VITE_API_BASE_URL` blank to use deterministic project-specific analysis and browser storage.

**Live mode:** configure `LLM_API_KEY` in the backend `.env`. The key stays in the Node process and is never sent to or bundled into the frontend. Live mode requires the backend and uses SQLite for accounts, profiles, projects, and pipeline runs.

## Stack

- React + Vite + TypeScript
- Tailwind CSS v4
- Motion for React
- Lucide React icons
- React Router, React Hook Form and Zod

## Run locally

Requires Node.js 22.13+ (uses the built-in SQLite module).

```bash
npm install
npm run dev
```

### Run with the authenticated backend and OpenAI

1. Copy `.env.example` to `.env` in the project root. The backend also reads `server/.env` for compatibility with setups that created the file from inside the `server` folder; values in `server/.env` take precedence if both files define the same setting.
2. Set `JWT_SECRET` to a random secret and `LLM_API_KEY` to your OpenAI API key in `.env`. Never put either value in a `VITE_` variable or share it in chat.
3. Leave `VITE_API_BASE_URL=http://127.0.0.1:3000`; it switches account and project data to the server. The SQLite database lives at `server/data/projectmentor.sqlite`, resolved from the project folder regardless of which terminal folder starts the server. The API prints the full database path at startup.
4. Open two terminals in the project folder:

```powershell
npm run dev:api
```

```powershell
npm run dev
```

5. Open the Vite URL, register/sign in, complete your profile, and submit an idea. The project page polls SQLite-backed run state and displays each agent step. Failed runs can be retried; active runs can be cancelled.

Check backend readiness at `http://127.0.0.1:3000/health`. It reports whether a key is configured; it does not verify the key or make a billable request.

Each initial live analysis makes four OpenAI requests, one per agent. Each agent retries once after a failure, so a run can make up to eight requests. A mentor reply or milestone plan adjustment makes one request (with one retry). Responses are capped at 1,600 tokens per attempt. API usage may incur charges; monitor your OpenAI API billing and use synthetic student data for demos. The provider receives project details, relevant student context (skills, course/year, experience, available hours, assessment), and recent mentor conversation text, but not account name or email.

### Security and known limitations

- The API binds to `127.0.0.1`; it is a classroom/demo server, not ready for public deployment.
- Password reset is disabled until a verified email recovery flow exists.
- Sessions are bearer tokens held by the frontend in local storage; use HTTPS and secure, httpOnly cookies before production deployment.
- SQLite is appropriate for a single-machine demo. Use a managed database, migrations, backups, and a durable job queue before multi-user hosting.
- The server enforces record ownership and login throttling, but needs additional production controls such as CSRF protection, audit logging, secret rotation, and deployment-level rate limits.

See [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) for the presentation flow and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for agent and data-flow details.

Build check:

```bash
npm run build
```

## Git collaboration

1. Create a **public** repository on GitHub named `ai-academic-project-mentor-frontend`.
2. Do **not** initialize the GitHub repo with another README if you are pushing this starter as-is.
3. Extract this project folder, open a terminal inside it, then run:

```bash
git init
git add .
git commit -m "feat: add Milestone 1 frontend starter"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/ai-academic-project-mentor-frontend.git
git push -u origin main
```

4. Share the repository link with the team. For the public repo, anyone can view and clone it; to push directly, teammates need write access. Add teammates in **Settings → Collaborators** or use pull requests from their own forks.
5. Agree on branch names and avoid everyone editing the same files at once. Suggested branches: `feat/onboarding`, `feat/project-submission`, `feat/api-integration`.

## Suggested team split

- Frontend owner: landing page, shared design system, integration coordination
- Teammate: onboarding and skill assessment improvements
- Teammate: project idea submission and API integration
- Teammate: AI/backend endpoints and OpenAPI contract
- Teammate: database/auth or testing/documentation (confirm the real team allocation together)

## Integration checklist

- [ ] Share `docs/ARCHITECTURE.md` §4 with the backend team and reconcile it with their OpenAPI/Swagger document
- [ ] Confirm API base URL, authentication, request/response schemas, and error formats
- [ ] Add `VITE_API_BASE_URL` to `.env.local` (never commit secrets)
- [x] API service layer (`src/services/api.ts`). Pages already call it.
- [x] Loading, success, empty, and error states
- [ ] Faculty role and dashboard (Milestone 4)
- [ ] Test student and faculty access separately

## UI library policy

This starter uses a custom design built on React, Tailwind CSS, Motion, and Lucide. Before copying in components from shadcn/ui, Aceternity UI, Magic UI, Kokonut UI, React Bits, or other repositories, verify current framework compatibility, dependencies, component-specific licensing, and attribution requirements.

## Security

- Never commit API keys, tokens, passwords, private `.env` files, or real student data.
- `.env*` files are ignored by Git except the tracked `.env.example`; it contains configuration examples and no key.
- A public repository makes its source code visible to everyone. Keep secrets and sensitive information out of it.
- The LLM proxy binds to `127.0.0.1` and is intended for local demos. Do not expose it publicly without adding authentication, rate limiting, abuse controls, and production-grade data handling.
