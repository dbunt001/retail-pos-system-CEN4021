/* =====================================================
   Retail POS System - Frontend Prototype
   Author: Rody Leyva (SEG 10)

   Vanilla JavaScript SPA that talks to Don's FastAPI
   backend running on http://127.0.0.1:8000.

   Implements the function list from frontend/README.md:
     - Login
     - Create New Basket
     - Add Item to Basket
     - Update Item Quantity
     - Delete Item from Basket
     - Pay Basket
     - Format and Display Receipt
   ===================================================== */

// ---------- Configuration ----------

const API_BASE = "http://127.0.0.1:8000";

// The backend seeds these product IDs on startup. Hardcoding here
// because the backend does not expose a /products endpoint yet.
const PRODUCTS = [
  { id: 1, name: "Coke",  price: 2.00 },
  { id: 2, name: "Chips", price: 3.50 },
  { id: 3, name: "Candy", price: 1.25 },
  { id: 4, name: "Water", price: 1.00 },
];

// ---------- Application State ----------

const state = {
  token: null,
  username: null,
  basket: null,   // Latest basket object returned from the backend.
};

// ---------- DOM helpers ----------

const $ = (id) => document.getElementById(id);
const fmt = (n) => `$${Number(n).toFixed(2)}`;

function showView(viewId) {
  ["view-login", "view-main", "view-payment", "view-receipt"].forEach(v => {
    $(v).classList.add("hidden");
  });
  $(viewId).classList.remove("hidden");

  // The header bar is shown on every screen except the login screen.
  if (viewId === "view-login") {
    $("app-header").classList.add("hidden");
  } else {
    $("app-header").classList.remove("hidden");
  }
}

function showError(elementId, message) {
  const el = $(elementId);
  el.textContent = message;
  el.classList.remove("hidden");
}

function clearError(elementId) {
  const el = $(elementId);
  el.textContent = "";
  el.classList.add("hidden");
}

// ---------- API helper ----------

/**
 * Wrap fetch() with:
 *   - JSON body handling
 *   - Bearer token injection
 *   - Consistent error propagation
 */
async function api(path, options = {}) {
  const opts = {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  };

  if (state.token) {
    opts.headers["Authorization"] = `Bearer ${state.token}`;
  }

  if (options.body !== undefined) {
    opts.body = JSON.stringify(options.body);
  }

  const response = await fetch(`${API_BASE}${path}`, opts);

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const detail =
      (payload && payload.detail) ||
      `Request failed with status ${response.status}`;
    const err = new Error(detail);
    err.status = response.status;
    err.detail = detail;
    throw err;
  }

  return payload;
}

// ==========================================================
// LOGIN
// ==========================================================

async function handleLogin(event) {
  event.preventDefault();
  clearError("login-error");

  const username = $("login-username").value.trim();
  const password = $("login-password").value;

  if (!username || !password) {
    showError("login-error", "Please enter both username and password.");
    return;
  }

  try {
    const response = await api("/login", {
      method: "POST",
      body: { username, password },
    });

    state.token = response.token;
    state.username = response.username;

    // Store the token so a browser refresh does not log the user out.
    // localStorage is used here for a real webpage (not a Claude artifact).
    localStorage.setItem("pos_token", state.token);
    localStorage.setItem("pos_username", state.username);

    $("current-user").textContent = state.username;

    await startNewBasket();
    renderProductList();
    showView("view-main");
  } catch (err) {
    if (err.status === 401) {
      showError("login-error", "Invalid username or password.");
    } else {
      showError("login-error", `Could not sign in: ${err.detail || err.message}`);
    }
    // Clear the password field for security so the user can retry.
    $("login-password").value = "";
  }
}

function handleLoginClear() {
  $("login-username").value = "";
  $("login-password").value = "";
  clearError("login-error");
}

function handleLogout() {
  state.token = null;
  state.username = null;
  state.basket = null;
  localStorage.removeItem("pos_token");
  localStorage.removeItem("pos_username");
  $("login-username").value = "";
  $("login-password").value = "";
  clearError("login-error");
  showView("view-login");
}

// ==========================================================
// PRODUCTS
// ==========================================================

function renderProductList(filter = "") {
  const container = $("product-list");
  container.innerHTML = "";

  const term = filter.trim().toLowerCase();
  const filtered = PRODUCTS.filter(p => !term || p.name.toLowerCase().includes(term));

  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.textContent = "No products match your search.";
    empty.style.color = "#6c757d";
    empty.style.gridColumn = "1 / -1";
    empty.style.textAlign = "center";
    empty.style.padding = "1rem";
    container.appendChild(empty);
    return;
  }

  filtered.forEach(p => {
    const card = document.createElement("div");
    card.className = "product-card";
    card.dataset.productId = p.id;
    card.innerHTML = `
      <div class="product-name">${p.name}</div>
      <div class="product-price">${fmt(p.price)}</div>
    `;
    card.addEventListener("click", () => addItemToBasket(p.id));
    container.appendChild(card);
  });
}

// ==========================================================
// BASKET
// ==========================================================

async function startNewBasket() {
  clearError("main-error");
  try {
    state.basket = await api("/baskets", { method: "POST" });
    renderBasket();
  } catch (err) {
    showError("main-error", `Could not start a new basket: ${err.detail || err.message}`);
  }
}

async function addItemToBasket(productId) {
  clearError("main-error");
  if (!state.basket) return;

  try {
    state.basket = await api(`/baskets/${state.basket.basketId}/items`, {
      method: "POST",
      body: { productId },
    });
    renderBasket();
  } catch (err) {
    showError("main-error", `Could not add item: ${err.detail || err.message}`);
  }
}

async function updateItemQuantity(productId, newQuantity) {
  clearError("main-error");
  if (!state.basket) return;

  const qty = parseInt(newQuantity, 10);
  if (!qty || qty < 1) {
    // Invalid quantity — refresh the display and inform the cashier.
    renderBasket();
    showError("main-error", "Quantity must be at least 1. Use Remove to delete an item.");
    return;
  }

  try {
    state.basket = await api(
      `/baskets/${state.basket.basketId}/items/${productId}`,
      { method: "PUT", body: { quantity: qty } },
    );
    renderBasket();
  } catch (err) {
    showError("main-error", `Could not update quantity: ${err.detail || err.message}`);
  }
}

async function deleteItemFromBasket(productId) {
  clearError("main-error");
  if (!state.basket) return;

  try {
    state.basket = await api(
      `/baskets/${state.basket.basketId}/items/${productId}`,
      { method: "DELETE" },
    );
    renderBasket();
  } catch (err) {
    showError("main-error", `Could not remove item: ${err.detail || err.message}`);
  }
}

async function clearCart() {
  clearError("main-error");
  if (!state.basket) return;

  // Remove every item, then keep the same basket open.
  const items = [...state.basket.items];
  for (const item of items) {
    try {
      state.basket = await api(
        `/baskets/${state.basket.basketId}/items/${item.productId}`,
        { method: "DELETE" },
      );
    } catch (err) {
      showError("main-error", `Could not clear cart: ${err.detail || err.message}`);
      break;
    }
  }
  renderBasket();
}

function renderBasket() {
  const body = $("cart-body");
  body.innerHTML = "";

  if (!state.basket || state.basket.items.length === 0) {
    const tr = document.createElement("tr");
    tr.className = "cart-empty-row";
    tr.innerHTML = `<td colspan="5">Cart is empty</td>`;
    body.appendChild(tr);
  } else {
    state.basket.items.forEach(item => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${item.name}</td>
        <td>
          <div class="qty-cell">
            <button class="qty-button" data-action="dec" data-product="${item.productId}">−</button>
            <input class="qty-input" type="number" min="1" value="${item.quantity}" data-product="${item.productId}" />
            <button class="qty-button" data-action="inc" data-product="${item.productId}">+</button>
          </div>
        </td>
        <td>${fmt(item.unitPrice)}</td>
        <td>${fmt(item.lineTotal)}</td>
        <td><button class="remove-button" data-product="${item.productId}">Remove</button></td>
      `;
      body.appendChild(tr);
    });

    // Wire up the row-level controls.
    body.querySelectorAll(".qty-button").forEach(btn => {
      btn.addEventListener("click", () => {
        const productId = parseInt(btn.dataset.product, 10);
        const action = btn.dataset.action;
        const item = state.basket.items.find(i => i.productId === productId);
        if (!item) return;
        const newQty = action === "inc" ? item.quantity + 1 : item.quantity - 1;
        if (newQty < 1) {
          deleteItemFromBasket(productId);
        } else {
          updateItemQuantity(productId, newQty);
        }
      });
    });

    body.querySelectorAll(".qty-input").forEach(input => {
      input.addEventListener("change", () => {
        const productId = parseInt(input.dataset.product, 10);
        updateItemQuantity(productId, input.value);
      });
    });

    body.querySelectorAll(".remove-button").forEach(btn => {
      btn.addEventListener("click", () => {
        const productId = parseInt(btn.dataset.product, 10);
        deleteItemFromBasket(productId);
      });
    });
  }

  // Totals.
  const b = state.basket;
  $("cart-subtotal").textContent = fmt(b ? b.subtotal : 0);
  $("cart-tax").textContent      = fmt(b ? b.tax : 0);
  $("cart-total").textContent    = fmt(b ? b.total : 0);

  // Enable Proceed to Payment only when there is something to charge for.
  $("proceed-payment-button").disabled = !b || b.items.length === 0;
}

// ==========================================================
// PAYMENT
// ==========================================================

function goToPayment() {
  if (!state.basket || state.basket.items.length === 0) return;
  clearError("payment-error");

  $("pay-subtotal").textContent = fmt(state.basket.subtotal);
  $("pay-tax").textContent      = fmt(state.basket.tax);
  $("pay-total").textContent    = fmt(state.basket.total);

  $("cash-received").value = "";
  $("change-due").textContent = fmt(0);

  showView("view-payment");
  $("cash-received").focus();
}

function updateChangePreview() {
  const cash = parseFloat($("cash-received").value);
  if (!isNaN(cash) && state.basket) {
    const change = cash - state.basket.total;
    $("change-due").textContent = change >= 0 ? fmt(change) : fmt(0);
  } else {
    $("change-due").textContent = fmt(0);
  }
}

async function handlePayment(event) {
  event.preventDefault();
  clearError("payment-error");

  const cashReceived = parseFloat($("cash-received").value);

  if (isNaN(cashReceived) || cashReceived <= 0) {
    showError("payment-error", "Please enter a valid cash amount.");
    return;
  }

  if (cashReceived < state.basket.total) {
    showError(
      "payment-error",
      `Insufficient payment. Total is ${fmt(state.basket.total)}, please enter at least that amount.`,
    );
    return;
  }

  try {
    state.basket = await api(`/baskets/${state.basket.basketId}/payment`, {
      method: "POST",
      body: { cashReceived },
    });
    showReceipt();
  } catch (err) {
    if (err.status === 400 && /insufficient/i.test(err.detail || "")) {
      showError("payment-error", "Insufficient payment. Please increase the cash amount.");
    } else {
      showError("payment-error", `Payment failed: ${err.detail || err.message}`);
    }
  }
}

// ==========================================================
// RECEIPT
// ==========================================================

function showReceipt() {
  const b = state.basket;

  $("receipt-number").textContent = `R${String(b.basketId).padStart(4, "0")}`;
  $("receipt-date").textContent   = new Date().toLocaleString();
  $("receipt-cashier").textContent = state.username;

  const body = $("receipt-items-body");
  body.innerHTML = "";
  b.items.forEach(item => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.name}</td>
      <td>${item.quantity}</td>
      <td>${fmt(item.lineTotal)}</td>
    `;
    body.appendChild(tr);
  });

  $("receipt-subtotal").textContent = fmt(b.subtotal);
  $("receipt-tax").textContent      = fmt(b.tax);
  $("receipt-total").textContent    = fmt(b.total);
  $("receipt-cash").textContent     = fmt(b.cashReceived);
  $("receipt-change").textContent   = fmt(b.change);

  showView("view-receipt");
}

async function handleNewTransaction() {
  await startNewBasket();
  showView("view-main");
}

// ==========================================================
// INITIALIZATION
// ==========================================================

function restoreSessionIfPresent() {
  const savedToken = localStorage.getItem("pos_token");
  const savedUser  = localStorage.getItem("pos_username");
  if (savedToken && savedUser) {
    state.token = savedToken;
    state.username = savedUser;
    $("current-user").textContent = savedUser;
    startNewBasket().then(() => {
      renderProductList();
      showView("view-main");
    }).catch(() => {
      // Saved token no longer works. Return to login.
      handleLogout();
    });
  } else {
    showView("view-login");
  }
}

function wireEvents() {
  $("login-form").addEventListener("submit", handleLogin);
  $("login-clear").addEventListener("click", handleLoginClear);
  $("logout-button").addEventListener("click", handleLogout);

  $("product-search").addEventListener("input", (e) => renderProductList(e.target.value));

  $("clear-cart-button").addEventListener("click", clearCart);
  $("proceed-payment-button").addEventListener("click", goToPayment);

  $("cash-received").addEventListener("input", updateChangePreview);
  $("payment-form").addEventListener("submit", handlePayment);
  $("cancel-payment-button").addEventListener("click", () => showView("view-main"));

  $("print-receipt-button").addEventListener("click", () => window.print());
  $("new-transaction-button").addEventListener("click", handleNewTransaction);
}

document.addEventListener("DOMContentLoaded", () => {
  wireEvents();
  restoreSessionIfPresent();
});
