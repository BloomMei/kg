/* Логика магазина. Цены, товары и контакты меняются в products.js */
{
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const money = n => `${n.toLocaleString("ru-RU")}\u00a0${esc(SHOP.currency)}`;
  const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c;
  const norm = s => s.toLowerCase().replaceAll("ё", "е");
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  const items = PRODUCTS.filter(p => !p.hidden);
  const byId = id => items.find(p => p.id === id);
  const photo = (p, n = 1) => `photo/${p.id}${n > 1 ? "-" + n : ""}.webp`;
  const wa = text => `https://wa.me/${SHOP.whatsapp}?text=${encodeURIComponent(text)}`;

  let cart = load("shop-cart", {});                       // { id: количество }
  for (const id in cart) if (!byId(id) || !(cart[id] > 0)) delete cart[id];
  let favs = load("shop-favs", []).filter(byId);
  const f = { need: "", main: "", fav: false };

  /* ---------- Контакты ---------- */
  $$("[data-shop=name]").forEach(e => e.textContent = SHOP.name);
  $$("[data-wa]").forEach(e => { e.href = wa(e.dataset.wa); e.target = "_blank"; e.rel = "noopener"; });
  $("#contact-list").innerHTML = [
    ["Телефон и WhatsApp", SHOP.phone, `tel:+${SHOP.whatsapp}`],
    ["Город", SHOP.city], ["Адрес", SHOP.address],
    ["Почта", SHOP.email, `mailto:${SHOP.email}`],
    ["Telegram", SHOP.telegram, SHOP.telegram], ["Instagram", SHOP.instagram, SHOP.instagram]
  ].filter(r => r[1]).map(([t, v, href]) =>
    `<div><dt>${t}</dt><dd>${href ? `<a href="${esc(href)}">${esc(v.replace("https://", ""))}</a>` : esc(v)}</dd></div>`).join("");

  /* ---------- Ингредиенты ---------- */
  const mains = [...new Set(items.map(p => p.main).filter(Boolean))];
  // корень слова, по которому ищем компонент в составе
  const ROOT = { "Алоэ вера": "алоэ", "Икра": "икр", "Клюква": "клюкв", "Роза": "роз", "Улитка": "улитк", "Плацента": "плацент", "Огурец": "огурц", "Гранат": "гранат", "Тибетские травы": "высокогорн", "Фруктовые кислоты": "фруктов", "Эссенция змеи": "змеи" };
  // маленькие картинки компонентов; если картинки нет, берётся фото товара
  const PIC = { "Алоэ вера": "i-aloe", "Икра": "i-ikra", "Коллаген": "i-zolotoy", "Клюква": "i-klyukva", "Тибетские травы": "i-tibet", "Ганодерма": "i-ganoderma", "Фруктовые кислоты": "i-frukty", "Эссенция змеи": "i-zmeya", "Гранат": "i-granat", "Роза": "i-roza", "Улитка": "i-ulitka", "Плацента": "i-placenta", "Огурец": "i-ogurec", "Масло ши": "i-karite" };
  const has = (p, main) => p.main === main || p.contains.some(c => norm(c).includes(ROOT[main] || norm(main)));
  $("#ingredients").innerHTML = mains.map(m => {
    const p = items.find(x => x.main === m);
    return `<li><button type="button" data-main="${esc(m)}"><img src="photo/${PIC[m] || p.id}.webp" alt="">${esc(m)}</button></li>`;
  }).join("");

  /* ---------- Каталог ---------- */
  const buy = p => cart[p.id]
    ? `<div class="step" role="group" aria-label="Количество"><button type="button" data-dec="${p.id}" aria-label="Убрать одну">−</button><span>${cart[p.id]}</span><button type="button" data-inc="${p.id}" aria-label="Добавить ещё">+</button></div>`
    : `<button class="add" type="button" data-inc="${p.id}">В корзину</button>`;
  const heart = p => `<button class="fav" type="button" data-fav="${p.id}" aria-pressed="${favs.includes(p.id)}" aria-label="В избранное: ${esc(p.name)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-9.2-9.1C1.6 7.6 3.6 4.5 6.8 4.500c2.2 0 3.9 1.2 5.2 3 1.3-1.8 3-3 5.2-3 3.2 0 5.2 3.1 4 6.400C19.5 15.4 12 20 12 20z"/></svg></button>`;

  function drawChips() {
    $("#needs").innerHTML =
      `<button class="chip" type="button" data-need="" aria-pressed="${!f.need && !f.fav}">Все</button>` +
      Object.entries(NEEDS).map(([k, t]) => `<button class="chip" type="button" data-need="${k}" aria-pressed="${f.need === k}">${t}</button>`).join("") +
      `<button class="chip" type="button" data-favs aria-pressed="${f.fav}">Избранное${favs.length ? " " + favs.length : ""}</button>`;
  }

  function drawGrid() {
    const words = norm($("#q").value).split(/\s+/).filter(Boolean);
    const kind = $("#kind").value, sort = $("#sort").value;
    let list = items.filter(p => {
      if (kind && p.kind !== kind) return false;
      if (f.need && !p.needs.includes(f.need)) return false;
      if (f.main && !has(p, f.main)) return false;
      if (f.fav && !favs.includes(p.id)) return false;
      const text = norm([p.name, p.main, p.short, ...p.effect, ...p.contains, ...p.needs.map(n => NEEDS[n])].join(" "));
      return words.every(w => text.includes(w));
    });
    if (sort) list = [...list].sort((a, b) => sort === "asc" ? a.price - b.price : b.price - a.price);

    $("#grid").innerHTML = list.map(p => `<li class="card">
      <button class="pic" type="button" data-show="${p.id}" tabindex="-1" aria-hidden="true"><img src="${photo(p)}" alt="" width="720" height="720" loading="lazy"></button>
      ${heart(p)}
      <h3><a href="#${p.id}">${esc(p.name)}</a></h3>
      <p>${esc(p.short)}</p>
      <div class="buy"><span class="price">${money(p.price)}</span><span data-buy="${p.id}">${buy(p)}</span></div>
    </li>`).join("") || `<li class="empty" style="grid-column:1/-1">${f.fav && !favs.length
      ? "В избранном пока пусто. Нажмите на сердечко на фото товара, и он появится здесь."
      : "Ничего не нашлось. Попробуйте другое слово или сбросьте фильтры."}</li>`;

    const active = words.length || kind || f.need || f.main || f.fav;
    $("#found").textContent = `${list.length} ${plural(list.length, "товар", "товара", "товаров")}${f.main ? `, в составе: ${f.main.toLowerCase()}` : ""}`;
    $("#reset").hidden = !active;
  }
  const draw = () => { drawChips(); drawGrid(); };
  const reset = () => { f.need = f.main = ""; f.fav = false; $("#q").value = $("#kind").value = $("#sort").value = ""; };

  /* ---------- Карточка товара ---------- */
  const dlg = $("#product"), box = $("#cart");
  function showProduct(id) {
    const p = byId(id);
    if (!p) return;
    const n = p.photos || 1, list = a => a.map(x => `<li>${esc(x)}</li>`).join("");
    const same = items.filter(x => x !== p).map(x => [x, x.needs.filter(k => p.needs.includes(k)).length + (x.kind === p.kind)])
      .sort((a, b) => b[1] - a[1]).slice(0, 3).map(r => r[0]);
    dlg.innerHTML = `<button class="x" type="button" data-close aria-label="Закрыть">×</button>
    <div class="p">
      <div class="gal">
        <div class="rail" tabindex="${n > 1 ? 0 : -1}" aria-label="Фото товара">${Array.from({ length: n }, (_, i) => `<img src="${photo(p, i + 1)}" alt="${esc(p.name)}${i ? ", фото " + (i + 1) : ""}">`).join("")}</div>
        ${n > 1 ? `<div class="thumbs">${Array.from({ length: n }, (_, i) => `<button type="button" data-slide="${i}" aria-label="Фото ${i + 1}"><img src="${photo(p, i + 1)}" alt=""></button>`).join("")}</div>` : ""}
      </div>
      <div class="about">
        <div class="scroll" tabindex="0">
          <h2>${esc(p.name)}</h2>
          ${p.size ? `<p class="size">${esc(p.size)}</p>` : ""}
          <button class="link" type="button" data-share="${p.id}">Скопировать ссылку на товар</button>
          <h3 style="margin-top:8px">Эффект</h3><ul>${list(p.effect)}</ul>
          <h3>Активные компоненты</h3><p>${esc(p.contains.map((c, i) => i ? c[0].toLowerCase() + c.slice(1) : c).join(", "))}</p>
          ${p.full ? `<p class="full">Полный состав: ${esc(p.full)}</p>` : ""}
          ${p.use.length ? `<h3>Как применять</h3><ol>${list(p.use)}</ol>` : ""}
          ${p.course ? `<h3>Курс</h3><p>${esc(p.course)}</p>` : ""}
          ${p.step2 ? `<h3>Второй этап: церамиды с биозолотом</h3><p>После маски нанесите тонким слоем и дайте впитаться. Помогают удерживать влагу и восстанавливают липидный слой кожи.</p><p class="full">Состав: церамиды-3, биозолото, коллаген, гиалуроновая кислота, витамины C, B5, E, ледниковая вода. Может содержать глицерин.</p>` : ""}
          <h3>Похожие средства</h3>
          <div class="same">${same.map(x => `<a href="#${x.id}"><img src="${photo(x)}" alt="">${esc(x.name)}</a>`).join("")}</div>
          <p class="note">Только для наружного применения. Не используйте при аллергии на компоненты. Если появилось раздражение, прекратите применение и обратитесь к врачу.</p>
        </div>
        <div class="bar"><span class="price">${money(p.price)}</span><span data-buy="${p.id}">${buy(p)}</span></div>
      </div>
    </div>`;
    if (!dlg.open) dlg.showModal();
    $(".p", dlg).scrollTop = 0;
  }

  // У каждого товара своя ссылка: сайт/#granat
  const setHash = h => { try { history.replaceState(null, "", h || location.pathname + location.search); } catch {} };
  function route() {
    const h = decodeURIComponent(location.hash.slice(1));
    if (byId(h)) { if (box.open) box.close(); showProduct(h); }
    else if (h === "cart") openCart();
    else if (dlg.open) dlg.close();
  }
  addEventListener("hashchange", route);
  dlg.addEventListener("close", () => { if (byId(decodeURIComponent(location.hash.slice(1)))) setHash(""); });
  box.addEventListener("close", () => { if (location.hash === "#cart") setHash(""); });

  /* ---------- Корзина ---------- */
  const total = () => Object.entries(cart).reduce((s, [id, q]) => s + byId(id).price * q, 0);
  const count = () => Object.values(cart).reduce((a, b) => a + b, 0);
  function orderText() {
    const v = id => $(id).value.trim();
    const lines = Object.entries(cart).map(([id, q], i) => `${i + 1}. ${byId(id).name}, ${q} шт. — ${byId(id).price * q} ${SHOP.currency}`);
    const extra = [["Имя", v("#o-name")], ["Доставка", v("#o-address")], ["Комментарий", v("#o-note")]].filter(r => r[1]).map(r => r.join(": "));
    return ["Здравствуйте! Хочу заказать:", ...lines, "", `Итого: ${total()} ${SHOP.currency}`, ...extra].join("\n");
  }
  function drawCart() {
    const ids = Object.keys(cart), n = ids.length > 0;
    $("#count").textContent = count();
    $("#rows").innerHTML = n ? ids.map(id => { const p = byId(id); return `<div class="row">
      <img src="${photo(p)}" alt=""><div><b>${esc(p.name)}</b>
      <div class="buy"><span data-buy="${id}">${buy(p)}</span><span class="price">${money(p.price * cart[id])}</span></div>
      <button class="link" type="button" data-del="${id}">Удалить</button></div></div>`; }).join("")
      : `<div class="empty"><p>Корзина пуста. Добавьте средства из каталога, и заказ соберётся здесь.</p><button class="btn" type="button" data-close style="margin-top:20px">Вернуться к каталогу</button></div>`;
    $("#order").hidden = $("#pay").hidden = !n;
    if (n) { $("#sum").innerHTML = money(total()); $("#send").href = wa(orderText()); }
  }
  function openCart() { if (dlg.open) dlg.close(); drawCart(); if (!box.open) box.showModal(); }
  function setQty(id, q) {
    if (q > 0) cart[id] = q; else delete cart[id];
    save("shop-cart", cart);
    $$(`[data-buy="${id}"]`).forEach(e => { if (!e.closest("#rows")) e.innerHTML = buy(byId(id)); });
    drawCart();
  }

  const draft = load("shop-order", {});
  for (const id of ["o-name", "o-address", "o-note"]) $("#" + id).value = draft[id] || "";
  $("#order").addEventListener("submit", e => e.preventDefault());
  $("#order").addEventListener("input", e => { draft[e.target.id] = e.target.value; save("shop-order", draft); $("#send").href = wa(orderText()); });

  /* ---------- Сообщения ---------- */
  let toastT;
  const t = $("#toast");
  function toast(text, undo) {
    t.textContent = text;
    if (undo) { const b = document.createElement("button"); b.type = "button"; b.textContent = "Вернуть"; b.onclick = () => { undo(); hide(); }; t.append(b); }
    const hide = () => { try { t.hidePopover(); } catch {} };
    // сообщение должно быть поверх открытого окна
    ($("dialog[open]") || document.body).append(t);
    hide(); try { t.showPopover(); } catch {}
    clearTimeout(toastT); toastT = setTimeout(hide, undo ? 6000 : 2500);
  }

  /* ---------- Нажатия ---------- */
  document.addEventListener("click", async e => {
    const el = e.target.closest("button, a");
    if (e.target === dlg || e.target === box) return e.target.close();
    if (!el) return;
    const d = el.dataset;
    if (d.inc || d.dec) {
      const id = d.inc || d.dec, wrap = el.closest("[data-buy]"), inRows = !!el.closest("#rows");
      setQty(id, (cart[id] || 0) + (d.inc ? 1 : -1));
      const again = inRows ? $(`#rows [data-buy="${id}"]`) : wrap;    // вернуть фокус на ту же кнопку
      ($(d.dec ? "[data-dec]" : "[data-inc]", again || document.createElement("i")) || (again && $("button", again)))?.focus({ preventScroll: true });
    }
    else if (d.del) { const q = cart[d.del]; setQty(d.del, 0); toast("Товар удалён", () => setQty(d.del, q)); }
    else if (d.show) location.hash = d.show;
    else if (d.fav) {
      favs = favs.includes(d.fav) ? favs.filter(x => x !== d.fav) : [...favs, d.fav];
      save("shop-favs", favs); el.setAttribute("aria-pressed", favs.includes(d.fav)); drawChips(); if (f.fav) drawGrid();
    }
    else if ("need" in d) { f.need = d.need; f.fav = false; if (!d.need) f.main = ""; draw(); }
    else if ("favs" in d) { f.fav = !f.fav; f.need = f.main = ""; draw(); }
    else if (d.main) { reset(); f.main = d.main; draw(); $("#catalog").scrollIntoView(); }
    else if (el.id === "reset") { reset(); draw(); }
    else if ("openCart" in d) openCart();
    else if ("close" in d) el.closest("dialog").close();
    else if (d.slide) { const r = $(".rail", dlg); r.scrollTo({ left: r.clientWidth * d.slide, behavior: "smooth" }); }
    else if (d.share) {
      const url = location.href.split("#")[0] + "#" + d.share;
      try { await navigator.clipboard.writeText(url); toast("Ссылка скопирована"); } catch { toast(url); }
    }
    else if (d.min) { stop(); mins = +d.min; $$("[data-min]").forEach(b => b.setAttribute("aria-pressed", b === el)); left = mins * 60; tick(); }
    else if (el.id === "go") run ? stop() : start();
  });
  for (const id of ["#q", "#kind", "#sort"]) $(id).addEventListener("input", drawGrid);

  /* ---------- Таймер ---------- */
  let mins = 15, left = 900, run = 0, end = 0, sound;
  const tick = () => { $("#time").textContent = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`; };
  function start() {
    try { sound ??= new AudioContext(); sound.resume(); } catch {}
    if (!left) left = mins * 60;
    end = Date.now() + left * 1000; $("#go").textContent = "Пауза"; tick();
    run = setInterval(() => {
      left = Math.max(0, Math.round((end - Date.now()) / 1000)); tick();
      if (!left) { stop(); beep(); toast("Время вышло, маску можно снимать"); }
    }, 500);
  }
  function stop() { clearInterval(run); run = 0; $("#go").textContent = left && left < mins * 60 ? "Продолжить" : "Запустить"; }
  function beep() {
    try { [0, .35, .7].forEach(t => { const o = sound.createOscillator(), g = sound.createGain(); o.frequency.value = 740; g.gain.value = .15; o.connect(g).connect(sound.destination); o.start(sound.currentTime + t); o.stop(sound.currentTime + t + .2); }); } catch {}
  }

  draw(); drawCart(); route();
}
