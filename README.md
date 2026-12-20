# Velvet & Grain — Open Agentic Cafe

A static HTML/CSS/JS **Open Agentic Website** built for the **Open Agentic Web Challenge** on Devpost.

## Features
- **`agent-manifest.json` & `agent-network.json`**: Publicly discoverable manifests defining 6 WebMCP-style tools (`get_menu`, `add_to_order`, `remove_from_order`, `get_order_summary`, `place_order`, `reserve_table`).
- **Browser-Native Runtime**: Runs 100% client-side with **BYOK (Bring Your Own Key)** support for OpenAI, OpenRouter, or any custom OpenAI-compatible endpoint (e.g., Mozilla Otari), plus a zero-key **Demo Mode**.
- **Guest & Barista Personas**: Switch between placing orders/reservations as a Guest and fulfilling them as a Barista.
- **CORS Ready**: Includes `vercel.json` headers so external agents can fetch `agent-manifest.json` and `agent-network.json`.

## Run Locally
```bash
npx serve .
```
Then open `http://localhost:3000`.
