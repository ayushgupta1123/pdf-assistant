# Chat with PDF

A full-stack chat application for uploading a PDF, extracting its contents, chunking and indexing the text, and asking questions about the document through a grounded chat experience.

## Stack
- Frontend: React + TypeScript + Tailwind CSS
- Backend: Node.js + Express
- PDF parsing: pdf-parse
- Storage: local uploads directory for development

## Requirements
- Node.js 20+
- npm 10+

## Local setup
1. Install dependencies:
   - `npm install`
2. Copy the environment template:
   - `copy .env.example .env` (Windows)
3. Fill in any required values in `.env`.
4. Start the backend:
   - `npm run dev`
5. In a second terminal, start the frontend:
   - `cd frontend && npm run dev -- --host 0.0.0.0`
6. Open http://localhost:5173

## Environment variables
Create a `.env` file with the following variables:
- `PORT` (optional): backend port, defaults to `3001`
- `ANTHROPIC_API_KEY` (optional): if you want the app to call Claude instead of the built-in fallback answer

## Security notes
- Only upload PDFs under 20MB.
- Uploaded files are stored in the local `backend/uploads` directory.
- Do not commit `.env`, uploaded PDFs, or generated build artifacts.

## Expected behavior
- Upload a PDF
- The app extracts text, chunks it, and stores it in memory for the current session
- Ask a grounded question about the document through the chat UI

## Troubleshooting
- If the frontend cannot reach the backend, confirm the backend is running on port `3001`.
- If the network URL is not reachable, check Windows firewall and the network profile.
