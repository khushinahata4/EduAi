# Lumen Study

A browser-based study app that turns academic PDFs into summaries, practice questions and animated revision lessons.

## Run locally

Install Python 3 and run this command from the project root.

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory src
```

Open http://127.0.0.1:8000 in a modern browser. On Windows, use py instead of python if needed. No build or package installation is required. Serve the entire src directory so the PDF.js worker loads correctly.

## Study workflow

1. Open a sample lesson or upload a PDF and optionally a previous exam paper.
2. Review the summary and concepts. Local mode extracts sentences and prioritizes terms shared with the exam paper.
3. Take the quiz and review explanations. Scores persist in browser storage.
4. Open AI videos for animated captioned lessons. Browser speech synthesis provides optional live narration. Export runs in real time and saves a silent video.

## Gemini

Enter a personal Gemini API key in Settings before uploading to enable scanned PDF analysis, exam-style questions and AI storyboards. Select a model supporting PDF input and JSON output. Gemini receives selected documents or lesson content. API charges may apply. Check generated answers against your sources.

The key stays in page memory until refresh or disconnect. Never commit a key. This personal app calls Google directly from the browser. Use a trusted backend for shared credentials. Guides and attempts are saved locally, without cross-device sync.

## Project structure

- src/index.html contains the app shell.
- src/app.js handles PDF parsing, Gemini calls, study guides, quizzes and Canvas video recording.
- src/style.css contains the responsive layout.
- src/licenses.txt includes third-party licenses for bundled fonts, Lucide and PDF.js.

## Smoke test

Run node --check src/app.js with Node.js. Then open a sample, finish a quiz, refresh to confirm history, and play a lesson. Test local uploads with a selectable-text PDF. AI integration requires a valid key.
