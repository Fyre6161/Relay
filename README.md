# Relay — Personal Project Chat & Collaboration

Relay is a static-hostable workspace built for small friend groups collaborating on personal projects (hardware builds, indie games, weekend apps, creative sprints). It turns casual chat into structured progress without leaving the conversation.

## Key Features

- **High-Signal Channel Chat**: Organize conversations by project and channel (`#general`, `#ship-log`, custom channels) with `**bold**`, `` `code` ``, `@mentions`, and auto-linked URLs.
- **Slash Commands & Inline Productivity**:
  - `/task <title> !high|!medium|!low` — Creates a linked task on the Kanban board and renders a clickable status card directly in chat.
  - `/decision <summary> — <context>` — Logs key project agreements into the Decisions Log so they never get buried in scrollback.
  - `/poll <question> | <option 1> | <option 2>` — Runs live multi-option polls right inside the message stream.
- **One-Click Message Promotion**: Turn any normal chat message into a tracked Task or Decision, pin important updates, or open a dedicated right-hand Reply Thread.
- **Bi-Directional Tasks Board & Shared Brief**: Track To Do, In Progress, and Done work alongside a shared project scratchpad.
- **Two Working Modes**:
  - **Local Sandbox**: Starts immediately with seeded example projects and persists edits to `localStorage` with zero setup.
  - **Cloud Sync (Firebase)**: Sign in with Google to collaborate in real time across friends' browsers using Firestore and 8-character invite codes (`?invite=CODE`).

## Repository Structure

```text
.
├── .github/workflows/deploy.yml   # Automated GitHub Pages build & deploy
├── public/                        # Static Pages helpers (.nojekyll, 404.html)
├── src/
│   ├── components/                # Modular UI views (Sidebar, ChatFeed, TasksBoard, etc.)
│   ├── data/                      # Deterministic sandbox seed data
│   ├── lib/                       # Firebase initialization & error handling
│   ├── services/                  # Cloud Firestore & Local Sandbox data layers
│   ├── types/                     # Shared TypeScript interfaces & limits
│   └── utils/                     # Pure command parsers, filters & unit tests
├── firebase-blueprint.json        # Firestore entity & collection blueprint
├── firestore.rules                # Hardened Firestore security rules
└── vite.config.ts                 # Configured with relative base './' for Pages
```

## Local Development

```bash
npm install
npm run dev
```

Verify types, unit tests, security rules, and production build:

```bash
npm run lint
npm test
npm run lint:rules
npm run build
```

## Hosting on GitHub Pages

This repository is pre-configured for static hosting on GitHub Pages (`vite.config.ts` sets `base: './'` and `package.json` pins `esbuild` to `^0.27.0` for clean Vite 8 builds):

1. Push this repository to GitHub (`main` branch).
2. Open **Settings -> Pages** in your GitHub repository.
3. Under **Build and deployment**, set **Source** to **GitHub Actions**.
4. Push a commit to `main` (or run **Actions -> Deploy Relay to GitHub Pages -> Run workflow**).
5. If using Cloud Sync on your custom `github.io` domain, add `<username>.github.io` to **Firebase Console -> Authentication -> Settings -> Authorized domains**.
