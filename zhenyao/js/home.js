// Главная: шкаф с категориями, подборка товаров, недавно просмотренное.
"use strict";

window.onStart = () => {
  const drawer = (href, sign, name, cls = "") =>
    `<li class="${cls}"><a class="drawer" href="${href}"><span class="sign" aria-hidden="true">${sign}</span><span class="name">${esc(name)}</span></a></li>`;
  $("#drawers").innerHTML =
    SHOP.categories.map(c => drawer(`catalog.html#${c.id}`, c.sign, c.short)).join("")
    + drawer("catalog.html", "全", `Все товары, ${PRODUCTS.length}`, "wide");

  $("#picks").innerHTML = PRODUCTS.filter(p => p.featured).slice(0, 8).map(cardHTML).join("");
  showSeen();
};

function showSeen() {
  const list = store.seen.slice(0, 4);
  $("#seen").hidden = list.length === 0;
  $("#seen-list").innerHTML = list.map(id => cardHTML(PRODUCT.get(id))).join("");
}
document.addEventListener("shop:change", e => { if (e.detail.what === "seen") showSeen(); });
