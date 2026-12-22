// Корзина и оформление заказа в WhatsApp.
"use strict";

const fields = ["name", "place", "comment"];

window.onStart = () => {
  $("#managers").insertAdjacentHTML("beforeend", SHOP.managers.map((m, i) =>
    `<label><input type="radio" name="manager" id="manager-${i}" value="${esc(m.phone)}"${i ? "" : " checked"}>${esc(m.name)}</label>`).join(""));

  const saved = memory.get("customer", {});
  $("#name").value = saved.name || "";
  $("#place").value = saved.place || "";

  $("#order").addEventListener("input", () => {
    memory.set("customer", { name: $("#name").value, place: $("#place").value });
    message();
  });
  $("#order").addEventListener("submit", e => e.preventDefault());
  $("#copy").onclick = () => copy(orderText(), "Текст заказа скопирован");
  $("#clear").onclick = () => {
    const before = store.cart.map(r => ({ ...r }));
    before.forEach(r => store.setQty(r.id, 0));
    toast("Корзина очищена", "Вернуть", () => before.forEach(r => store.setQty(r.id, r.qty)));
  };
  $("#lines").addEventListener("click", e => {
    const id = e.target.closest("[data-del]")?.dataset.del;
    if (id) removeLine(id);
  });
  draw();
};

function removeLine(id) {
  const at = store.cart.findIndex(r => r.id === id), qty = store.qty(id);
  store.setQty(id, 0);
  toast("Товар убран", "Вернуть", () => store.setQty(id, qty, at));
}

function draw() {
  const rows = store.cart, empty = rows.length === 0;
  $("#full").hidden = empty;
  $("#empty").hidden = !empty;
  if (empty) return;

  const focused = document.activeElement?.closest?.("[data-buy]")?.dataset.buy;
  const step = document.activeElement?.dataset?.step;
  $("#lines").innerHTML = rows.map(r => {
    const p = PRODUCT.get(r.id);
    return `<li>
      <img src="${esc(p.img)}" alt="" width="84" height="84">
      <div class="what"><button type="button" class="title" data-open="${esc(p.id)}">${esc(p.name)}</button>${p.price == null ? "" : `<small>${money(p.price)} за штуку</small>`}</div>
      <div data-buy="${esc(p.id)}" class="qty">${buyHTML(p.id)}</div>
      ${p.price == null ? '<span class="price ask">по запросу</span>' : `<span class="price">${money(p.price * r.qty)}</span>`}
      <button type="button" class="del" data-del="${esc(p.id)}" aria-label="Убрать из корзины">${icon("trash")}</button>
    </li>`;
  }).join("");
  if (focused) $(`[data-buy="${focused}"] [data-step="${step}"]`)?.focus();

  $("#count").textContent = goods(store.count());
  $("#total").textContent = money(store.total());
  const ask = store.unpriced();
  $("#unpriced").hidden = !ask;
  $("#unpriced").textContent = `Без ${ask} ${plural(ask, "позиции", "позиций", "позиций")} с ценой по запросу: её назовёт менеджер.`;
  message();
}

function orderText() {
  const lines = store.cart.map((r, i) => {
    const p = PRODUCT.get(r.id);
    return `${i + 1}. ${p.name}, ${r.qty} шт. — ${p.price == null ? "цена по запросу" : money(p.price * r.qty)}`;
  });
  const [name, place, comment] = fields.map(id => $("#" + id).value.trim());
  return [
    "Здравствуйте! Хочу заказать:", "", ...lines, "",
    `Итого: ${money(store.total())}${store.unpriced() ? " + товары с ценой по запросу" : ""}`,
    ...(name ? [`Имя: ${name}`] : []),
    ...(place ? [`Город и адрес: ${place}`] : []),
    ...(comment ? [`Комментарий: ${comment}`] : []),
  ].join("\n").replace(/\u00a0/g, " ");
}

function message() {
  const text = orderText();
  $("#preview").textContent = text;
  $("#send").href = whatsapp($("[name=manager]:checked").value, text);
}

document.addEventListener("shop:change", e => { if (e.detail.what === "cart") draw(); });
