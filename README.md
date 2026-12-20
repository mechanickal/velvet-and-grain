# velvet & grain - open agentic cafe

a static html/css/js **open agentic website** built for the **open agentic web challenge** on devpost.

## features
- **`agent-manifest.json` & `agent-network.json`**: publicly discoverable manifests defining 6 webmcp-style tools (`get_menu`, `add_to_order`, `remove_from_order`, `get_order_summary`, `place_order`, `reserve_table`).
- **browser-native runtime**: runs 100% client-side with **byok (bring your own key)** support for openai, openrouter, or any custom openai-compatible endpoint (e.g., mozilla otari), plus a zero-key **demo mode**.
- **guest & barista personas**: switch between placing orders/reservations as a guest and fulfilling them as a barista.
- **cors ready**: includes `vercel.json` headers so external agents can fetch `agent-manifest.json` and `agent-network.json`.

## run locally
```bash
npx serve .
```
then open `http://localhost:3000`.
