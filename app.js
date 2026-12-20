const MENU = [
  { id: "espresso", name: "Double Espresso", category: "coffee", price: 3.5, tags: "vegan, hot" },
  { id: "oat-latte", name: "Oat Milk Latte", category: "coffee", price: 5.0, tags: "vegan, dairy-free" },
  { id: "cold-brew", name: "Vanilla Cold Brew", category: "coffee", price: 4.75, tags: "iced" },
  { id: "matcha", name: "Ceremonial Matcha Latte", category: "tea", price: 5.25, tags: "antioxidant" },
  { id: "chai", name: "Spiced Chai", category: "tea", price: 4.5, tags: "hot" },
  { id: "croissant", name: "Butter Croissant", category: "pastry", price: 3.75, tags: "fresh-baked" },
  { id: "muffin", name: "Blueberry Muffin", category: "pastry", price: 3.5, tags: "vegetarian" }
];

const state = {
  cart: [],
  reservations: [],
  history: JSON.parse(localStorage.getItem("vg_history") || "[]"),
  filter: "all",
  byok: {
    provider: localStorage.getItem("byok_provider") || "demo",
    key: localStorage.getItem("byok_key") || "",
    model: localStorage.getItem("byok_model") || "gpt-4o-mini",
    baseUrl: localStorage.getItem("byok_base_url") || ""
  }
};

// --- Tool implementations (exposed for both UI & Agent Runtime) ---
const tools = {
  get_menu({ category = "all" } = {}) {
    return category === "all" ? MENU : MENU.filter((m) => m.category === category);
  },
  add_to_order({ itemId, quantity = 1, notes = "" }) {
    const item = MENU.find((m) => m.id === itemId || m.name.toLowerCase().includes(itemId.toLowerCase()));
    if (!item) return { error: `Item '${itemId}' not found.` };
    const existing = state.cart.find((c) => c.id === item.id && c.notes === notes);
    if (existing) existing.quantity += quantity;
    else state.cart.push({ ...item, quantity, notes });
    renderCart();
    return { added: item.name, quantity, cartTotal: getCartTotal() };
  },
  remove_from_order({ index }) {
    if (index < 0 || index >= state.cart.length) return { error: "Invalid item index." };
    const [removed] = state.cart.splice(index, 1);
    renderCart();
    return { removed: removed.name, cartTotal: getCartTotal() };
  },
  get_order_summary() {
    return { items: state.cart, total: getCartTotal() };
  },
  place_order({ customerName }) {
    if (!state.cart.length) return { error: "Cart is empty." };
    const safeName = String(customerName || "Guest").replace(/[<>]/g, "").slice(0, 40);
    const total = getCartTotal();
    const count = state.cart.reduce((s, i) => s + i.quantity, 0);
    state.cart = [];
    renderCart();
    const msg = `Order confirmed for ${safeName} (${count} items, $${total.toFixed(2)}). Ready in ~10 mins!`;
    document.getElementById("order-status").textContent = msg;
    saveHistory(`Order · ${safeName} (${count} items, $${total.toFixed(2)})`);
    return { status: "confirmed", message: msg };
  },
  reserve_table({ name, partySize, time }) {
    const safeName = String(name || "Guest").replace(/[<>]/g, "").slice(0, 40);
    state.reservations.push({ name: safeName, partySize, time });
    const msg = `Table reserved for ${safeName} (party of ${partySize}) at ${time}.`;
    document.getElementById("reservation-status").textContent = msg;
    saveHistory(`Table · ${safeName} (party of ${partySize} at ${time})`);
    return { status: "reserved", message: msg };
  }
};

function saveHistory(entry) {
  state.history.unshift({ entry, at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) });
  state.history = state.history.slice(0, 10);
  localStorage.setItem("vg_history", JSON.stringify(state.history));
  renderHistory();
}

function renderHistory() {
  const el = document.getElementById("history-list");
  if (!state.history.length) {
    el.innerHTML = `<p class="muted">No recent activity yet.</p>`;
    return;
  }
  el.innerHTML = state.history
    .map((h) => `<div class="cart-row"><span>${h.entry}</span><span class="muted">${h.at}</span></div>`)
    .join("");
}

function getCartTotal() {
  return state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
}

// --- UI Rendering ---
function renderMenu() {
  const grid = document.getElementById("menu-grid");
  const items = tools.get_menu({ category: state.filter });
  grid.innerHTML = items
    .map(
      (item) => `
      <div class="menu-item">
        <div>
          <h3>${item.name}</h3>
          <div class="tags">${item.category} · ${item.tags}</div>
        </div>
        <div class="menu-item-footer">
          <div class="price">$${item.price.toFixed(2)}</div>
          <button class="btn btn-secondary" onclick="tools.add_to_order({ itemId: '${item.id}' })">+ Add</button>
        </div>
      </div>`
    )
    .join("");
}

function renderCart() {
  const container = document.getElementById("cart-items");
  if (!state.cart.length) {
    container.innerHTML = `<p class="muted">Your cart is empty.</p>`;
  } else {
    container.innerHTML = state.cart
      .map(
        (i, idx) => `<div class="cart-row"><span>${i.quantity}x ${i.name}${i.notes ? ` <em class="muted">(${i.notes})</em>` : ""}</span><span>$${(i.price * i.quantity).toFixed(2)} <button class="btn-remove" onclick="tools.remove_from_order({ index: ${idx} })" title="Remove">×</button></span></div>`
      )
      .join("");
  }
  document.getElementById("cart-total").textContent = `$${getCartTotal().toFixed(2)}`;
}

function appendChat(role, text, toolBadge = "") {
  const log = document.getElementById("chat-log");
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  if (toolBadge) {
    const badge = document.createElement("div");
    badge.className = "tool-badge";
    badge.textContent = `⚡ Called ${toolBadge}`;
    div.appendChild(badge);
  }
  const span = document.createElement("span");
  span.textContent = text;
  div.appendChild(span);
  log.appendChild(div);
  log.scrollTop = log.scrollHeight;
}

// --- Agent Runtime (BYOK + Demo Fallback) ---
async function handleAgentPrompt(prompt) {
  if (state.byok.provider === "demo" || !state.byok.key) {
    return runDemoAgent(prompt);
  }
  const endpoint =
    state.byok.provider === "custom" && state.byok.baseUrl
      ? state.byok.baseUrl
      : state.byok.provider === "openrouter"
        ? "https://openrouter.ai/api/v1/chat/completions"
        : "https://api.openai.com/v1/chat/completions";

  const manifest = await fetch("agent-network.json").then((r) => r.json());
  const openAiTools = manifest.tools.map((t) => ({ type: "function", function: t }));

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${state.byok.key}`
    },
    body: JSON.stringify({
      model: state.byok.model,
      messages: [
        { role: "system", content: "You are the Velvet & Grain Cafe agent. Use the provided tools to help the user." },
        { role: "user", content: prompt }
      ],
      tools: openAiTools
    })
  });
  const data = await res.json();
  const msg = data.choices?.[0]?.message;
  if (msg?.tool_calls?.length) {
    const results = msg.tool_calls.map((tc) => {
      const args = JSON.parse(tc.function.arguments || "{}");
      return { tool: tc.function.name, result: tools[tc.function.name]?.(args) };
    });
    return {
      text: `Executed: ${results.map((r) => `${r.tool} -> ${JSON.stringify(r.result)}`).join("; ")}`,
      tool: results.map((r) => r.tool).join(", ")
    };
  }
  return { text: msg?.content || "Done!" };
}

function runDemoAgent(prompt) {
  const lower = prompt.toLowerCase().trim();
  if (/^(hi|hello|hey|yo|good morning|good afternoon|good evening)\b/.test(lower)) {
    return { text: "Hello! Welcome to Velvet & Grain. Would you like to see our menu, order a drink or pastry, or reserve a table?" };
  }
  if (/^(ok|okay|cool|great|nice|sounds good|got it|thanks|thank you)\b/.test(lower)) {
    return { text: "You're welcome! Let me know if you'd like to add anything else, place your order, or book a table." };
  }
  if (lower.includes("cart") || lower.includes("summary") || lower.includes("total")) {
    const summary = tools.get_order_summary();
    if (!summary.items.length) return { text: "Your tray is currently empty. Try asking me to add an oat latte or croissant!", tool: "get_order_summary" };
    return {
      text: `You have ${summary.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")} (Total: $${summary.total.toFixed(2)}).`,
      tool: "get_order_summary"
    };
  }
  if (lower.includes("menu")) {
    return {
      text: "Our menu: " + MENU.map((m) => `${m.name} ($${m.price.toFixed(2)})`).join(", "),
      tool: "get_menu"
    };
  }
  if (lower.includes("place order") || lower.includes("checkout") || lower.includes("submit order")) {
    const nameMatch = prompt.match(/for\s+([a-zA-Z]+)/i);
    const res = tools.place_order({ customerName: nameMatch ? nameMatch[1] : "Guest" });
    return { text: res.message || res.error, tool: "place_order" };
  }
  if (lower.includes("reserve") || lower.includes("table")) {
    const partyMatch = lower.match(/for\s+(\d+)/);
    const timeMatch = lower.match(/(\d{1,2}:\d{2})/);
    const res = tools.reserve_table({
      name: "Guest",
      partySize: partyMatch ? parseInt(partyMatch[1], 10) : 2,
      time: timeMatch ? timeMatch[1] : "15:00"
    });
    return { text: res.message, tool: "reserve_table" };
  }
  let added = [];
  for (const item of MENU) {
    if (lower.includes(item.id) || lower.includes(item.name.toLowerCase().split(" ")[0])) {
      tools.add_to_order({ itemId: item.id });
      added.push(item.name);
    }
  }
  if (added.length) return { text: `Added ${added.join(" and ")} to your order!`, tool: "add_to_order" };
  return { text: "I can show the menu, add items (e.g. 'oat latte', 'croissant'), place your order, or reserve a table!" };
}

// --- Event Listeners ---
document.querySelectorAll(".tab").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.filter = btn.dataset.category;
    document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const input = document.getElementById("chat-input");
    input.value = chip.dataset.prompt;
    document.getElementById("chat-form").requestSubmit();
  });
});

// Theme toggle
const themeBtn = document.getElementById("theme-toggle-btn");
if (localStorage.getItem("vg_theme") === "dark") {
  document.documentElement.setAttribute("data-theme", "dark");
  themeBtn.textContent = "☀️";
}
themeBtn.addEventListener("click", () => {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  if (isDark) {
    document.documentElement.removeAttribute("data-theme");
    localStorage.setItem("vg_theme", "light");
    themeBtn.textContent = "🌙";
  } else {
    document.documentElement.setAttribute("data-theme", "dark");
    localStorage.setItem("vg_theme", "dark");
    themeBtn.textContent = "☀️";
  }
});

renderMenu();
  });
});

document.getElementById("place-order-btn").addEventListener("click", () => {
  const name = document.getElementById("pickup-name").value.trim() || "Guest";
  tools.place_order({ customerName: name });
});

document.getElementById("reservation-form").addEventListener("submit", (e) => {
  e.preventDefault();
  tools.reserve_table({
    name: document.getElementById("res-name").value.trim(),
    partySize: parseInt(document.getElementById("res-party").value, 10),
    time: document.getElementById("res-time").value
  });
});

document.getElementById("chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("chat-input");
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  appendChat("user", text);
  try {
    const reply = await handleAgentPrompt(text);
    appendChat("agent", reply.text, reply.tool);
  } catch (err) {
    appendChat("agent", `Error: ${err.message}`);
  }
});

// BYOK Modal
const modal = document.getElementById("settings-modal");
document.getElementById("open-settings-btn").addEventListener("click", () => {
  document.getElementById("byok-provider").value = state.byok.provider;
  document.getElementById("byok-key").value = state.byok.key;
  document.getElementById("byok-model").value = state.byok.model;
  document.getElementById("byok-base-url").value = state.byok.baseUrl;
  modal.showModal();
});
document.getElementById("close-settings-btn").addEventListener("click", () => modal.close());
document.getElementById("save-settings-btn").addEventListener("click", () => {
  state.byok.provider = document.getElementById("byok-provider").value;
  state.byok.key = document.getElementById("byok-key").value.trim();
  state.byok.model = document.getElementById("byok-model").value.trim() || "gpt-4o-mini";
  state.byok.baseUrl = document.getElementById("byok-base-url").value.trim();
  localStorage.setItem("byok_provider", state.byok.provider);
  localStorage.setItem("byok_key", state.byok.key);
  localStorage.setItem("byok_model", state.byok.model);
  localStorage.setItem("byok_base_url", state.byok.baseUrl);
  document.getElementById("runtime-badge").textContent =
    state.byok.provider === "demo" ? "Demo Mode" : `BYOK: ${state.byok.provider}`;
});

// Persona switch (Guest vs Barista)
document.querySelectorAll("[data-persona]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-persona]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const isBarista = btn.dataset.persona === "barista";
    document.getElementById("barista-panel").hidden = !isBarista;
    if (isBarista) renderBaristaQueue();
  });
});

function renderBaristaQueue() {
  const q = document.getElementById("barista-queue");
  if (!state.history.length) {
    q.innerHTML = `<p class="muted">No active orders or reservations.</p>`;
    return;
  }
  q.innerHTML = state.history
    .map(
      (h, idx) => `<div class="cart-row"><span>${h.entry} <em class="muted">(${h.at})</em></span><button class="btn btn-secondary" style="padding:0.2rem 0.6rem;font-size:0.75rem;" onclick="fulfillItem(${idx})">✓ Fulfill</button></div>`
    )
    .join("");
}

window.fulfillItem = function (idx) {
  state.history.splice(idx, 1);
  localStorage.setItem("vg_history", JSON.stringify(state.history));
  renderHistory();
  renderBaristaQueue();
};

document.querySelectorAll(".chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    const input = document.getElementById("chat-input");
    input.value = chip.dataset.prompt;
    document.getElementById("chat-form").requestSubmit();
  });
});

document.getElementById("clear-history-btn").addEventListener("click", () => {
  state.history = [];
  localStorage.removeItem("vg_history");
  renderHistory();
});

// Theme toggle
const themeBtn = document.getElementById("theme-toggle-btn");
if (localStorage.getItem("vg_theme") === "dark") {
  document.documentElement.setAttribute("data-theme", "dark");
  themeBtn.textContent = "☀️";
}
themeBtn.addEventListener("click", () => {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  if (isDark) {
    document.documentElement.removeAttribute("data-theme");
    localStorage.setItem("vg_theme", "light");
    themeBtn.textContent = "🌙";
  } else {
    document.documentElement.setAttribute("data-theme", "dark");
    localStorage.setItem("vg_theme", "dark");
    themeBtn.textContent = "☀️";
  }
});

renderMenu();
renderCart();
renderHistory();
