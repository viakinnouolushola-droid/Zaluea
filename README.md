# Unkown

Unkown is a browser-style gaming and discovery hub built on the existing Zaluea/Ultraviolet codebase.

## Run locally

```bash
npm install
OPENAI_API_KEY=your_key_here npm start
```

On Windows PowerShell:

```powershell
$env:OPENAI_API_KEY="your_key_here"
npm start
```

Open http://localhost:8080.

## AI setup

The AI chat uses the OpenAI Responses API through the Node.js server. Set `OPENAI_API_KEY` as a server environment variable. Never put the key in frontend JavaScript or commit it to Git. Optional: set `OPENAI_MODEL` to choose a supported model; the default is `gpt-4.1-mini`.

The AI health status is available at `/api/health`. Chat requests are handled at `/api/chat` and include basic per-IP rate limiting.

## Existing game content

The existing Flappy Bird game remains at `Site/games/flappybird` and is listed in the game library.

## Notes

The Chat page is a local scratchpad stored in the current browser, not a public messaging service. Marketplace is a planned section and does not process purchases yet. The browser continues to use the existing Ultraviolet service worker and Bare server.
