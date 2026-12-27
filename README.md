# EduAi

**[Open EduAi — live app](https://eduai.boundlesshost512.chatgpt.site/)**

Create a username and password to save PDFs, ask questions, practice quizzes and track progress. No ChatGPT login is required. Each student has a separate library.

## Windows quick start

1. Install [Node.js 24 or newer](https://nodejs.org/).
2. [Download the project ZIP](https://github.com/khushinahata4/EduAi/archive/refs/heads/main.zip), extract it and open the folder containing `package.json`.
3. To enable AI locally, run **Configure.cmd**. It opens `.env` in Notepad. Paste your [Gemini API key](https://aistudio.google.com/apikey) after `GEMINI_API_KEY=`, save and close Notepad. Leave it empty for basic text extraction, passage search and quizzes.
4. Run **Start.cmd**, keep the terminal open and visit [localhost:8000](http://localhost:8000).
5. Create a local account. Local accounts and documents are independent of the live site. Press Ctrl+C to stop the server. Restart it after editing `.env`.

## Terminal setup

```sh
git clone https://github.com/khushinahata4/EduAi.git
cd EduAi
npm start
```

No package installation or build is required for local use. To enable AI, copy `.env.example` to `.env` beside `server.mjs`, fill in the value and restart. Never put the key in `src/`, a commit or a screenshot.

## Study

- Upload a study PDF up to 12 MiB and optionally a previous exam paper. The study PDF and guide are saved. The optional paper is used during generation only.
- Ask questions above the summary. When AI is disabled, use keyword search to locate passages by page. With Gemini, request explanations, examples or exam answers grounded in the PDF. Check references against the original.
- Review concepts, practice a quiz and track scores.
- Open AI videos, choose a material, describe a process and generate a motion clip using Gemini Omni. Download the MP4 before closing the player. No slide fallback.

## API and data

Students do not enter API keys. The backend reads `GEMINI_API_KEY` and calls Google after verifying the account session. With AI enabled, Google receives selected PDFs, questions, recent context or video prompts and concepts. The operator pays for provider usage. Video generation requires access to Gemini Omni. Check AI output against the original PDF.

The backend limits each account to 40 text requests and 2 video requests per 24-hour window, with shared limits of 250 and 10 respectively. Attempts can count even if generation fails.

The local Node server binds to loopback. SQLite stores user records, session token hashes, study data and PDFs in eduai.sqlite. Keep this database private and back it up. Each account has its own library. Guide and chat data are limited to 5 MB per account. Avoid editing in multiple tabs at once. There is no account recovery service. This setup is for local use. Use HTTPS, secure cookies, backups and deployment-specific abuse controls before exposing a server to the internet.

## Hosted version

The site owner must set **GEMINI_API_KEY** as a secret in the hosting environment and publish the site again. A local `.env` file or GitHub push does not change the live secret.

The public app runs on a Cloudflare Worker with an R2 bucket bound as `BUCKET`. The worker checks the account session before serving saved study data or PDFs. Sessions expire after 24 hours. Each library supports up to 100 PDFs.

## Development and tests

- `src/` contains the shared frontend and bundled dependencies. See `src/licenses.txt` for licenses.
- `server.mjs` runs the local SQLite API with session cookies.
- `worker.mjs` implements the hosted API and serves the frontend.
- `npm run build` packages the worker and assets in `dist/server/index.js`. For a separate deployment, configure your own R2 binding and hosting project. The build uses `.openai/hosting.example.json` unless you supply a private `.openai/hosting.json`.
- `npm test` checks local account isolation, file persistence, deletion and logout, then builds and tests the worker using in-memory storage. Mocked AI checks cover authorization, missing keys, generation routes and rate limits. Tests do not call paid AI APIs.
