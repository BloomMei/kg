// Общая логика всех страниц: корзина, избранное, поиск, окно товара.
"use strict";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  heart: '<path d="M12 20S3.5 15 3.5 8.900A4.600 4.600 0 0 1 12 6.500a4.600 4.600 0 0 1 8.500 2.400C20.500 15 12 20 12 20Z"/>',
  bag: '<path d="M5 8h14l1 12.500H4L5 8Z"/><path d="M8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M6 12h12M12 6v12"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  link: '<path d="M10 14a4.500 4.500 0 0 0 6.400 0l3-3A4.500 4.500 0 0 0 13 4.600l-1 1"/><path d="M14 10a4.500 4.500 0 0 0-6.400 0l-3 3a4.500 4.500 0 0 0 6.400 6.400l1-1"/>',
  trash: '<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 13h9l1-13M10.500 11v5M13.500 11v5"/>',
  home: '<path d="M4 11 12 4l8 7v9h-5.500v-6h-5v6H4v-9Z"/>',
  drawers: '<path d="M4 4h16v16H4zM4 12h16M10.500 8h3M10.500 16h3"/>',
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

const PRODUCT = new Map(PRODUCTS.map(p => [p.id, p]));
const CATEGORY = new Map(SHOP.categories.map(c => [c.id, c]));

const number = n => n < 10000 ? String(n) : n.toLocaleString("ru-RU").replace(/\s/g, "\u00a0");
const money = n => `${number(n)}\u00a0${SHOP.currency}`;
const priceHTML = p => p.price == null
  ? '<span class="price ask">Цена по запросу</span>'
  : `<span class="price">${money(p.price)}</span>`;
const plural = (n, one, few, many) => {
  const a = n % 100, b = n % 10;
  return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many;
};
const goods = n => `${n} ${plural(n, "товар", "товара", "товаров")}`;
const whatsapp = (phone, text) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
const productLink = id => new URL(`catalog.html#${id}`, location.href).href;

/* ---------- память браузера ---------- */
// Приставка нужна, чтобы не смешиваться с другими сайтами на том же адресе github.io.
const PREFIX = "zhenyao-";
const memory = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback; } catch { return fallback; }
  },
  oldCart() {
    try { return JSON.parse(localStorage.getItem("cart")) ?? []; } catch { return []; }
  },
  set(key, value) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* приватный режим */ }
  },
};

/* ---------- корзина и избранное ---------- */
const store = {
  cart: [], favs: [], seen: [],

  load() {
    const list = (key, fallback = []) => { const v = memory.get(key, fallback); return Array.isArray(v) ? v : []; };
    // Старый сайт хранил корзину по названию товара: переводим её на id.
    const byName = new Map(PRODUCTS.map(p => [p.name, p.id]));
    const cart = new Map();
    for (const row of list("cart", memory.oldCart())) {
      const id = row?.id ?? byName.get(row?.name);
      const qty = Math.floor(row?.qty);
      if (PRODUCT.has(id) && qty > 0) cart.set(id, Math.min(99, (cart.get(id) || 0) + qty));
    }
    this.cart = [...cart].map(([id, qty]) => ({ id, qty }));
    this.favs = list("favs").filter(id => PRODUCT.has(id));
    this.seen = list("seen").filter(id => PRODUCT.has(id));
  },

  qty(id) { return this.cart.find(r => r.id === id)?.qty || 0; },
  count() { return this.cart.reduce((n, r) => n + r.qty, 0); },
  total() { return this.cart.reduce((n, r) => n + (PRODUCT.get(r.id).price || 0) * r.qty, 0); },
  unpriced() { return this.cart.filter(r => PRODUCT.get(r.id).price == null).length; },

  setQty(id, qty, at) {
    qty = Math.max(0, Math.min(99, qty));
    const i = this.cart.findIndex(r => r.id === id);
    if (qty === 0) { if (i >= 0) this.cart.splice(i, 1); }
    else if (i >= 0) this.cart[i].qty = qty;
    else this.cart.splice(at ?? this.cart.length, 0, { id, qty });
    memory.set("cart", this.cart);
    changed("cart", id);
  },
  toggleFav(id) {
    const on = !this.favs.includes(id);
    this.favs = on ? [id, ...this.favs] : this.favs.filter(x => x !== id);
    memory.set("favs", this.favs);
    changed("favs", id);
    return on;
  },
  see(id) {
    this.seen = [id, ...this.seen.filter(x => x !== id)].slice(0, 12);
    memory.set("seen", this.seen);
  },
};

function changed(what, id) {
  paintBadges();
  if (id) {
    $$(`[data-buy="${id}"]`).forEach(el => {
      const focused = el.contains(document.activeElement);
      const step = document.activeElement?.dataset?.step;
      el.innerHTML = buyHTML(id);
      if (focused) ($(`[data-step="${step}"]`, el) || $("button", el)).focus();
    });
    $$(`[data-fav="${id}"]`).forEach(paintHeart);
  }
  document.dispatchEvent(new CustomEvent("shop:change", { detail: { what, id } }));
}

function paintBadges() {
  const numbers = { cart: store.count(), favs: store.favs.length };
  $$("[data-badge]").forEach(el => {
    const n = numbers[el.dataset.badge];
    el.textContent = n > 99 ? "99+" : n;
    el.hidden = n === 0;
  });
}
function paintHeart(el) {
  const on = store.favs.includes(el.dataset.fav);
  el.setAttribute("aria-pressed", on);
  const label = $("span", el);
  if (label) label.textContent = on ? "В избранном" : "В избранное";
  else el.setAttribute("aria-label", on ? "Убрать из избранного" : "В избранное");
}

/* ---------- кусочки разметки ---------- */
const buyHTML = id => {
  const n = store.qty(id);
  return n
    ? `<div class="step"><button type="button" data-step="-1" aria-label="Убрать одну штуку">${icon("minus")}</button><span aria-live="polite">${n}</span><button type="button" data-step="1" aria-label="Добавить ещё одну">${icon("plus")}</button></div>`
    : '<button type="button" class="btn small" data-step="1">В корзину</button>';
};

const cardHTML = p => `<li class="card">
  <div class="photo"><img src="${esc(p.img)}" alt="" loading="lazy" decoding="async" width="300" height="300"></div>
  <button type="button" class="heart" data-fav="${esc(p.id)}" aria-pressed="${store.favs.includes(p.id)}" aria-label="${store.favs.includes(p.id) ? "Убрать из избранного" : "В избранное"}">${icon("heart")}</button>
  <div class="body">
    <h3><button type="button" data-open="${esc(p.id)}">${esc(p.name)}</button></h3>
    ${priceHTML(p)}
    <div class="buy" data-buy="${esc(p.id)}">${buyHTML(p.id)}</div>
  </div>
</li>`;

/* ---------- всплывающая подсказка ---------- */
let toastTimer;
function toast(text, action, onAction) {
  $(".toast")?.remove();
  const el = document.createElement("div");
  el.className = "toast";
  el.setAttribute("role", "status");
  el.append(text);
  if (action) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = action;
    b.onclick = () => { el.remove(); onAction(); };
    el.append(b);
  }
  // Внутри открытого окна товара подсказка должна быть поверх него.
  ($("dialog[open]") || document.body).append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), action ? 6000 : 2400);
}

async function copy(text, done) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const t = document.createElement("textarea");
    t.value = text;
    ($("dialog[open]") || document.body).append(t);
    t.select();
    const ok = document.execCommand("copy");
    t.remove();
    if (!ok) { toast("Не получилось скопировать"); return; }
  }
  toast(done);
}

/* ---------- поиск ---------- */
const plain = s => " " + s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, " ").trim() + " ";
const INDEX = PRODUCTS.map(p => ({
  p,
  name: plain(p.name),
  cat: plain(CATEGORY.get(p.cat)?.name || ""),
  text: plain(p.info.flat(2).join(" ")),
}));
const LATIN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`";
const CYRIL = "йцукенгшщзхъфывапролджэячсмитьбюё";
const relayout = s => [...s.toLowerCase()].map(c => CYRIL[LATIN.indexOf(c)] ?? c).join("");

function lookup(words) {
  const found = [];
  for (const row of INDEX) {
    let score = 0;
    for (const w of words) {
      const s = row.name.includes(" " + w) ? 9 : row.name.includes(w) && w.length > 3 ? 6
        : row.cat.includes(" " + w) ? 4 : row.text.includes(" " + w) ? 1 : 0;
      if (!s) { score = 0; break; }
      score += s;
    }
    if (score) found.push([score, row.p]);
  }
  return found.sort((a, b) => b[0] - a[0]).map(f => f[1]);
}
function searchProducts(query) {
  const words = q => plain(q).split(" ").filter(Boolean);
  const stems = list => list.map(w => w.length > 4 ? w.slice(0, -2) : w);   // суставов → суставы
  const own = words(query), other = words(relayout(query));                 // xfq → чай
  if (!own.length && !other.length) return [];
  for (const attempt of [own, stems(own), other, stems(other)]) {
    const found = attempt.length ? lookup(attempt) : [];
    if (found.length) return found;
  }
  return [];
}

function setupSearch() {
  const box = $(".search"), input = $("input", box), wipe = $(".wipe", box);
  const live = window.onSearch;                    // каталог фильтрует сетку сам
  const hints = document.createElement("ul");
  hints.className = "hints";
  hints.hidden = true;
  if (!live) box.append(hints);

  const update = () => {
    const q = input.value.trim();
    wipe.hidden = !input.value;
    if (live) return live(q);
    hints.hidden = !q;
    if (!q) return;
    const found = searchProducts(q);
    hints.innerHTML = found.length
      ? found.slice(0, 6).map(p => `<li><button type="button" data-open="${esc(p.id)}"><img src="${esc(p.img)}" alt="" width="48" height="48"><span>${esc(p.name)}</span><b>${p.price == null ? "по запросу" : money(p.price)}</b></button></li>`).join("")
        + (found.length > 6 ? `<li><a href="catalog.html?q=${encodeURIComponent(q)}">Показать все: ${goods(found.length)}</a></li>` : "")
      : "<li><p>Ничего не нашлось. Попробуйте другое слово или спросите менеджера в WhatsApp.</p></li>";
  };
  input.addEventListener("input", update);
  input.addEventListener("focus", () => { if (!live && input.value.trim()) hints.hidden = false; });
  wipe.addEventListener("click", () => { input.value = ""; update(); input.focus(); });
  box.addEventListener("submit", e => {
    e.preventDefault();
    if (live) input.blur();
    else if (input.value.trim()) location.href = `catalog.html?q=${encodeURIComponent(input.value.trim())}`;
  });
  box.addEventListener("keydown", e => {
    if (e.key === "Escape") { hints.hidden = true; input.focus(); }
    if (!["ArrowDown", "ArrowUp"].includes(e.key) || hints.hidden) return;
    const items = [input, ...$$("button,a", hints)];
    const i = items.indexOf(document.activeElement);
    items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
    e.preventDefault();
  });
  document.addEventListener("click", e => { if (!box.contains(e.target)) hints.hidden = true; });
}

/* ---------- окно товара ---------- */
let sheet, sheetId = null, openedHere = false;

function askText(p) {
  return `Здравствуйте! Интересует товар «${p.name}»${p.price == null ? "" : ` (${money(p.price)})`}.\n${productLink(p.id)}`;
}
function sheetHTML(p) {
  const warn = /противопоказан|предосторож|побочн|важн/i;
  const near = PRODUCTS.filter(x => x.cat === p.cat && x.id !== p.id);
  const start = PRODUCTS.filter(x => x.cat === p.cat).indexOf(p);
  const more = [...near.slice(start), ...near.slice(0, start)].slice(0, 3);
  const cat = CATEGORY.get(p.cat);
  return `<button type="button" class="x" data-close aria-label="Закрыть">${icon("close")}</button>
  <div class="pic"><img src="${esc(p.img)}" alt="${esc(p.name)}"></div>
  <div class="side">
    <div class="text" tabindex="-1">
      <p class="in"><a href="catalog.html#${esc(p.cat)}" data-cat>${esc(cat?.name || "")}</a></p>
      <h2 id="sheet-title">${esc(p.name)}</h2>
      <div class="tools">
        <button type="button" data-fav="${esc(p.id)}" aria-pressed="false">${icon("heart")}<span></span></button>
        <button type="button" data-share="${esc(p.id)}">${icon("link")}<span>Скопировать ссылку</span></button>
      </div>
      ${p.info.map(([title, body], i) => `<details${i === 0 || warn.test(title) ? " open" : ""}><summary>${esc(title)}${icon("down")}</summary>${
        Array.isArray(body) ? `<ul>${body.map(l => `<li>${esc(l)}</li>`).join("")}</ul>` : `<p>${esc(body)}</p>`}</details>`).join("")}
      <p class="note">${p.note ? esc(p.note) : "Описание не заменяет консультацию. Перед применением посоветуйтесь с врачом и прочитайте состав на упаковке."}</p>
      ${more.length ? `<div class="more"><h3>Ещё в этой категории</h3><ul>${more.map(x => `<li><button type="button" data-open="${esc(x.id)}"><img src="${esc(x.img)}" alt="" loading="lazy">${esc(x.name)}<b>${x.price == null ? "По запросу" : money(x.price)}</b></button></li>`).join("")}</ul></div>` : ""}
    </div>
    <div class="foot">
      ${priceHTML(p)}
      <a class="btn small wa" target="_blank" rel="noopener" href="${esc(whatsapp(SHOP.managers[0].phone, askText(p)))}">Спросить в WhatsApp</a>
      <div class="buy" data-buy="${esc(p.id)}">${buyHTML(p.id)}</div>
    </div>
  </div>`;
}
function showSheet(id) {
  if (sheetId === id) return;
  sheetId = id;
  if (!sheet) {
    sheet = document.createElement("dialog");
    sheet.className = "sheet";
    sheet.setAttribute("aria-labelledby", "sheet-title");
    document.body.append(sheet);
    sheet.addEventListener("cancel", e => { e.preventDefault(); closeSheet(); });
    sheet.addEventListener("click", e => { if (e.target === sheet) closeSheet(); });
  }
  sheet.innerHTML = sheetHTML(PRODUCT.get(id));
  $$("[data-fav]", sheet).forEach(paintHeart);
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  $(".text", sheet).focus({ preventScroll: true });
  document.body.classList.add("locked");
  store.see(id);
}
function hideSheet() {
  if (sheetId === null) return;
  sheetId = null;
  openedHere = false;
  sheet.close();
  document.body.classList.remove("locked");
  document.dispatchEvent(new CustomEvent("shop:change", { detail: { what: "seen" } }));
}
// Адрес страницы меняется вместе с окном: ссылкой можно поделиться, а «Назад» закрывает товар.
function openProduct(id) {
  if (sheetId !== null) location.replace("#" + id);
  else { openedHere = true; location.hash = id; }
}
function closeSheet() {
  if (openedHere) history.back();
  else { history.replaceState(null, "", location.pathname + location.search); route(); }
}
function route() {
  let hash = "";
  try { hash = decodeURIComponent(location.hash.slice(1)); } catch { /* битая ссылка */ }
  if (PRODUCT.has(hash)) showSheet(hash);
  else { hideSheet(); window.onRoute?.(hash); }
}

/* ---------- клики ---------- */
document.addEventListener("click", e => {
  const el = e.target.closest("[data-open],[data-close],[data-fav],[data-step],[data-share],[data-cat]");
  if (!el) return;
  const d = el.dataset;
  if (d.open) openProduct(d.open);
  else if ("close" in d) closeSheet();
  else if (d.fav) toast(store.toggleFav(d.fav) ? "Добавлено в избранное" : "Убрано из избранного");
  else if (d.share) copy(productLink(d.share), "Ссылка на товар скопирована");
  else if (d.step) {
    const id = el.closest("[data-buy]").dataset.buy;
    const first = !store.qty(id);
    store.setQty(id, store.qty(id) + Number(d.step));
    if (first && !document.body.classList.contains("cart")) toast("Добавлено в корзину", "Открыть", () => { location.href = "cart.html"; });
  }
});

/* ---------- запуск ---------- */
function start() {
  store.load();
  $$("[data-icon]").forEach(el => { el.outerHTML = icon(el.dataset.icon); });
  paintBadges();
  setupSearch();
  window.onStart?.();
  addEventListener("hashchange", route);
  route();
  // Корзина открыта в двух вкладках: держим их одинаковыми.
  addEventListener("storage", e => {
    const key = e.key?.replace(PREFIX, "");
    if (!["cart", "favs"].includes(key)) return;
    store.load();
    PRODUCTS.forEach(p => $$(`[data-buy="${p.id}"]`).forEach(el => { el.innerHTML = buyHTML(p.id); }));
    $$("[data-fav]").forEach(paintHeart);
    changed(key);
  });
}
document.addEventListener("DOMContentLoaded", start);
