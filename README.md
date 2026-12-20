# Brew & Byte — Open Agentic Cafe

A static HTML/CSS/JS **Open Agentic Website** built for the **Open Agentic Web Challenge** on Devpost.

## Features
- **`agent-network.json`**: Publicly discoverable manifest describing the cafe's tools (`get_menu`, `add_to_order`, `get_order_summary`, `place_order`, `reserve_table`).
- **Browser-Native Runtime**: Runs 100% client-side with **BYOK (Bring Your Own Key)** support for OpenRouter / OpenAI, plus a built-in **Demo Mode** that works without an API key.
- **CORS Ready**: Includes `vercel.json` headers so external agents can fetch `agent-network.json`.

## Run Locally
```bash
npx serve .
```
Then open `http://localhost:3000`.
