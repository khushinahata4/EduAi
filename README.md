# EduAi

**[Open EduAi — live app](https://eduai.boundlesshost512.chatgpt.site/)**

Create an EduAi account with a username and password. No ChatGPT login is required. Each account has its own PDFs, study guides, questions and quiz history.

A personal study library with user accounts, PDF questions, exam practice, quizzes and generated MP4 videos.

## Run locally

Install Node.js 24 or newer. In the repository root run:

```sh
npm start
```

Open http://localhost:8000 and select **Create an account**. No npm dependencies or build step are required. Local accounts and files are separate from the live deployment.

## Study

- Upload a study PDF up to 12 MiB and optionally a previous exam paper. The study PDF and guide are saved. The optional paper is used during generation only.
- Ask questions above the summary. Without a key, use keyword search to locate passages by page. With Gemini, request explanations, examples or exam answers grounded in the PDF. Check references against the original.
- Review concepts, practice a quiz and track scores.
- Open AI videos, choose a material, describe a process and generate a motion clip using Gemini Omni. Download the MP4 before closing the player. No slide fallback.

## API and data

In Settings, supply a personal Google Gemini key for AI answers, scanned documents and generated videos. The key stays in page memory until reload or logout. Google receives selected documents, question context or video prompts and concepts. Model access and billing are required for some features. Do not commit keys.

The local Node server binds to loopback. SQLite stores user records, session token hashes, study data and PDFs in eduai.sqlite. Keep this database private and back it up. Each account has its own library. Guide and chat data are limited to 5 MB per account. Avoid editing in multiple tabs at once. There is no account recovery service. This setup is for local use. Use HTTPS, secure cookies, backups and deployment-specific abuse controls before exposing a server to the internet.

## Hosted version

The public app runs on a Cloudflare Worker with an R2 bucket bound as `BUCKET`. The worker checks the account session before serving saved study data or PDFs. Sessions expire after 24 hours. Each library supports up to 100 PDFs.

## Development and tests

- `src/` contains the shared frontend and bundled dependencies. See `src/licenses.txt` for licenses.
- `server.mjs` runs the local SQLite API with session cookies.
- `worker.mjs` implements the hosted API and serves the frontend.
- `npm run build` packages the worker and assets in `dist/server/index.js`. For a separate deployment, configure your own R2 binding and hosting project. The build uses `.openai/hosting.example.json` unless you supply a private `.openai/hosting.json`.
- `npm test` checks local account isolation, file persistence, deletion and logout, then builds and tests the worker using in-memory storage. These tests do not call paid AI APIs.
