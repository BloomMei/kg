// Каталог: категории, поиск, сортировка, цена, избранное.
"use strict";

const view = { cat: "", q: "", sort: "", price: "" };

window.onStart = () => {
  view.q = new URLSearchParams(location.search).get("q")?.trim() || "";
  const input = $(".search input");
  input.value = view.q;
  $(".wipe").hidden = !view.q;

  const count = id => PRODUCTS.filter(p => p.cat === id).length;
  const link = (id, sign, name, n) =>
    `<a href="#${id}" data-to="${id}"><i aria-hidden="true">${sign}</i><span>${esc(name)}</span><span>${n}</span></a>`;
  $("#cats").innerHTML = link("all", "全", "Все товары", PRODUCTS.length)
    + link("favorites", "<svg class='icon' style='margin:4px' viewBox='0 0 24 24'>" + ICONS.heart + "</svg>", "Избранное", "")
    + SHOP.categories.map(c => link(c.id, c.sign, c.name, count(c.id))).join("");

  $("#sort").onchange = e => { view.sort = e.target.value; draw(); };
  $("#price").onchange = e => { view.price = e.target.value; draw(); };
  $("#reset").onclick = () => {
    view.q = view.price = "";
    input.value = $("#price").value = "";
    $(".wipe").hidden = true;
    forgetQuery();
    draw();
  };
  draw();
};

function forgetQuery() {
  if (location.search) history.replaceState(null, "", location.pathname + location.hash);
}

window.onSearch = q => {
  // Новый поиск идёт по всем товарам, иначе легко решить, что товара нет.
  if (q && !view.q && view.cat) { view.cat = ""; history.replaceState(null, "", location.pathname + "#all"); }
  view.q = q;
  if (!q) forgetQuery();
  draw();
};

window.onRoute = hash => {
  // Ссылки старого сайта вели на #1 … #14.
  const old = SHOP.categories[Number(hash) - 1];
  const cat = old ? old.id : CATEGORY.has(hash) || hash === "favorites" ? hash : "";
  if (cat === view.cat) return;
  view.cat = cat;
  if (cat) {
    view.q = $(".search input").value = "";
    $(".wipe").hidden = true;
    forgetQuery();
  }
  draw();
  scrollTo({ top: 0 });
};

function draw() {
  let list = view.q ? searchProducts(view.q) : PRODUCTS;
  if (view.cat === "favorites") list = store.favs.map(id => PRODUCT.get(id)).filter(p => list.includes(p));
  else if (view.cat) list = list.filter(p => p.cat === view.cat);

  const [min, max] = view.price ? view.price.split("-").map(Number) : [];
  if (view.price) list = list.filter(p => p.price != null && p.price >= min && p.price <= max);

  if (view.sort) {
    const dir = view.sort === "desc" ? -1 : 1;
    list = [...list].sort((a, b) => view.sort === "name"
      ? a.name.localeCompare(b.name, "ru")
      : (a.price == null) - (b.price == null) || (a.price - b.price) * dir);
  }

  const title = view.q ? `Поиск: ${view.q}` : view.cat === "favorites" ? "Избранное" : CATEGORY.get(view.cat)?.name || "Все товары";
  $("#title").textContent = title;
  document.title = `${title} — ZhenYao`;
  $("#count").textContent = goods(list.length);

  const grouped = !view.cat && !view.q && !view.sort && !view.price;
  $("#list").innerHTML = grouped
    ? SHOP.categories.map(c => `<section class="group"><h2>${esc(c.name)}</h2><ul class="grid">${list.filter(p => p.cat === c.id).map(cardHTML).join("")}</ul></section>`).join("")
    : `<ul class="grid">${list.map(cardHTML).join("")}</ul>`;

  const emptyFavs = view.cat === "favorites" && !store.favs.length;
  $("#none").hidden = list.length > 0;
  $("#none h2").textContent = emptyFavs ? "Здесь пока пусто" : "Ничего не нашлось";
  $("#none p").textContent = emptyFavs
    ? "Нажмите на сердечко у товара, и он сохранится в этом списке."
    : "Попробуйте другое слово или уберите фильтр по цене. Менеджер в WhatsApp подскажет, если товара нет на сайте.";
  $("#reset").hidden = emptyFavs;

  $$("#cats a").forEach(a => {
    const on = a.dataset.to === (view.q && !view.cat ? "all" : view.cat || "all");
    if (on) {
      a.setAttribute("aria-current", "true");
      const box = $("#cats");
      box.scrollTo({ left: a.offsetLeft - box.offsetLeft - 16 });
    } else a.removeAttribute("aria-current");
  });
  $$(".dock a").forEach(a => {
    if (a.dataset.tab) a.toggleAttribute("aria-current", a.dataset.tab === (view.cat === "favorites" ? "favs" : "catalog"));
  });
}
document.addEventListener("shop:change", e => {
  if (e.detail.what === "favs" && view.cat === "favorites") draw();
});
