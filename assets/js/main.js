/* MC Spine · interacciones compartidas (sin dependencias) */
window.__mcBoot = true;
import { PRODUCTS, CATEGORY_LABEL, SUB_LABEL, ZONE_LABEL, brandInfo, isFeaturedBrand } from "../data/products.js";
import { quote, initQuoteUI, toast, openQuote, waLink, mailLink, quoteMessage } from "./quote.js";
import { initPrefs } from "./prefs.js";

export const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Header: estado al hacer scroll (IntersectionObserver, sin listener de scroll) ---------- */
function initHeader() {
  const sentinel = document.createElement("div");
  sentinel.style.cssText = "position:absolute;top:0;left:0;height:40px;width:1px;pointer-events:none";
  document.body.prepend(sentinel);
  new IntersectionObserver(([e]) => document.documentElement.classList.toggle("is-scrolled", !e.isIntersecting)).observe(sentinel);
}

/* ---------- Hero de inicio: avance del scroll (0 → 1) en --hp ---------- */
function initHeroPin() {
  const pin = document.querySelector("[data-hero-pin]");
  const stage = pin?.querySelector(".hero3d");
  if (!pin || !stage) return;
  // El avance se interpola cuadro a cuadro: la transición se siente suave aunque el scroll sea brusco
  let target = 0, cur = -1, raf = 0;
  const still = () => reduceMotion || document.documentElement.classList.contains("a11y-motion");
  const measure = () => {
    const r = pin.getBoundingClientRect();
    const range = Math.max(pin.offsetHeight - window.innerHeight, 1);
    target = Math.min(Math.max(-r.top / range, 0), 1);
  };
  const tick = () => {
    raf = 0;
    cur = cur < 0 || still() ? target : cur + (target - cur) * 0.1;
    if (Math.abs(target - cur) < 0.0005) cur = target;
    stage.style.setProperty("--hp", cur.toFixed(4));
    stage.classList.toggle("is-open", cur > 0.55);
    stage.classList.toggle("logo-gone", cur > 0.44); // MC · SPINE fuera antes de que entre el contenido
    if (cur !== target) raf = requestAnimationFrame(tick);
  };
  const req = () => { measure(); if (!raf) raf = requestAnimationFrame(tick); };
  window.addEventListener("scroll", req, { passive: true });
  window.addEventListener("resize", req);
  req();
}

/* ---------- Menú móvil ---------- */
function initMenu() {
  const menu = document.querySelector("[data-menu]");
  const openBtn = document.querySelector("[data-menu-open]");
  if (!menu || !openBtn) return;
  openBtn.addEventListener("click", () => { menu.showModal(); openBtn.setAttribute("aria-expanded", "true"); });
  menu.addEventListener("close", () => openBtn.setAttribute("aria-expanded", "false"));
  menu.addEventListener("click", (e) => {
    if (e.target.closest("[data-menu-close]") || e.target === menu) menu.close();
    if (e.target.closest("[data-quote-open], [data-prefs-open]")) menu.close();
  });
}

/* ---------- Aparición al entrar en pantalla ---------- */
export function initReveal(root = document) {
  root.querySelectorAll("[data-stagger]").forEach((g) => {
    [...g.children].forEach((c, i) => { if (!c.hasAttribute("data-reveal")) c.setAttribute("data-reveal", g.dataset.stagger || ""); c.style.setProperty("--d", `${i * 90}ms`); });
  });
  const els = root.querySelectorAll("[data-reveal]:not(.is-in)");
  if (!("IntersectionObserver" in window) || reduceMotion || document.documentElement.classList.contains("a11y-motion")) { els.forEach((el) => el.classList.add("is-in")); return; }
  // Los títulos con efecto "clip" no tienen área visible al inicio: se observa su contenedor
  const targetOf = (el) => (el.dataset.reveal === "clip" || el.dataset.reveal === "img" ? el.parentElement : el);
  const byTarget = new Map();
  els.forEach((el) => { const t = targetOf(el); if (!byTarget.has(t)) byTarget.set(t, []); byTarget.get(t).push(el); });
  const show = (t) => { (byTarget.get(t) || []).forEach((el) => el.classList.add("is-in")); io.unobserve(t); byTarget.delete(t); };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => e.isIntersecting && show(e.target));
    // Si el usuario saltó la sección (ancla, salto rápido), también se revela
    [...byTarget.keys()].forEach((t) => { if (t.getBoundingClientRect().bottom < 0) show(t); });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  byTarget.forEach((_, t) => io.observe(t));
}

/* ---------- Contadores ---------- */
function initCounters() {
  const els = document.querySelectorAll("[data-count]");
  if (!els.length) return;
  const run = (el) => {
    const target = +el.dataset.count;
    if (reduceMotion) { el.textContent = target; return; }
    const start = performance.now(), dur = 1600;
    const tick = (now) => {
      const t = Math.min((now - start) / dur, 1);
      el.textContent = Math.round((1 - Math.pow(1 - t, 4)) * target);
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { run(e.target); io.unobserve(e.target); }
  }), { threshold: 0.6 });
  els.forEach((el) => io.observe(el));
}

/* ---------- Botones "Cotizar" (delegado, cualquier página) ---------- */
export function paintAddButtons(root = document) {
  root.querySelectorAll("[data-add]").forEach((b) => {
    const on = quote.has(b.dataset.add);
    b.setAttribute("aria-pressed", String(on));
    const label = b.querySelector("[data-add-label]");
    const icon = b.querySelector("i");
    if (label) label.textContent = on ? (b.dataset.onLabel || "En lista") : (b.dataset.offLabel || "Cotizar");
    if (icon) icon.className = on ? "ph ph-check" : "ph ph-plus";
  });
}
function initAddButtons() {
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]");
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    const p = PRODUCTS.find((x) => x.slug === b.dataset.add);
    const added = quote.toggle(b.dataset.add);
    toast(added ? `${p.name} agregado a tu cotización` : `${p.name} quitado de tu cotización`,
      added ? { label: "Ver lista", onClick: openQuote } : { label: "Deshacer", onClick: () => quote.add(p.slug) });
  });
  paintAddButtons();
  quote.subscribe(() => paintAddButtons());
}

/* ---------- Tarjeta de producto reutilizable ---------- */
export function productCard(p, i = 0, highlight = (s) => s) {
  const zones = p.zones.map((z) => `<span>${ZONE_LABEL[z]}</span>`).join("");
  const bi = brandInfo(p.brand);
  return `
  <article class="p-card${bi ? " p-card--featured" : ""}" style="--i:${i}">
    <div class="p-card__media"><img src="${p.img}" alt="${p.name}" width="500" height="500" loading="lazy"></div>
    <div class="p-card__body">
      ${bi
        ? `<span class="p-card__mark"><img src="${bi.mark}" alt="${p.brand}" width="${bi.mw}" height="${bi.mh}" loading="lazy"></span>`
        : p.brand ? `<small class="p-card__brand" data-no-i18n>${p.brand}</small>` : ""}
      <div class="p-card__meta"><span class="p-card__sub">${SUB_LABEL[p.sub]}</span>${zones}</div>
      <h3><a class="p-card__open" href="/catalogo?p=${p.slug}" data-open="${p.slug}">${highlight(p.name)}</a></h3>
      <p>${highlight(p.desc)}</p>
      <div class="p-card__actions">
        <span class="p-card__more">Ver ficha<i class="ph ph-arrow-up-right"></i></span>
        <button class="add-btn" type="button" data-add="${p.slug}" aria-pressed="false"><i class="ph ph-plus"></i><span data-add-label>Cotizar</span></button>
      </div>
    </div>
  </article>`;
}

/* ============================================================
   INICIO
   ============================================================ */
const ZONE_COPY = {
  cervical: { title: "Columna cervical", text: "Cajas stand-alone con fijación integrada y prótesis de disco cervical." },
  toracica: { title: "Columna torácica", text: "Fijación pedicular e interespinosa para la región torácica." },
  lumbar: { title: "Columna lumbar y sacra", text: "Cajas para fusión ALIF, TLIF, PLIF y lateral, cajas expandibles, prótesis de disco lumbar, estabilización dinámica y fijación posterior." },
};

function initSpineExplorer() {
  const root = document.querySelector("[data-explorer]");
  if (!root) return;
  const svg = root.querySelector("[data-spine]");
  const panel = root.querySelector("[data-zone-panel]");
  const btns = root.querySelectorAll("[data-zone]");

  // Columna dibujada con el mismo motivo de vértebras del logotipo
  const groups = [
    { id: "cervical", n: 7, w: [20, 30], h: 10, gap: 5 },
    { id: "toracica", n: 12, w: [32, 44], h: 13, gap: 5 },
    { id: "lumbar", n: 5, w: [48, 58], h: 19, gap: 6 },
  ];
  let y = 4, idx = 0, out = "";
  const total = 24;
  groups.forEach((g) => {
    out += `<g class="zone" data-zone-svg="${g.id}" role="presentation">`;
    for (let i = 0; i < g.n; i++) {
      const w = g.w[0] + ((g.w[1] - g.w[0]) * i) / Math.max(g.n - 1, 1);
      const x = 80 + Math.sin((idx / total) * Math.PI * 2 - 0.6) * 14 - w / 2;
      out += `<rect class="v" style="--i:${i}" x="${x.toFixed(1)}" y="${y}" width="${w.toFixed(1)}" height="${g.h}" rx="${g.h / 2}"/>`;
      y += g.h + g.gap; idx++;
    }
    out += "</g>";
    y += 6;
  });
  out += `<path class="v" d="M58 ${y} q22 6 44 0 l-8 34 q-14 12 -28 0z" style="fill:#d5dddf"/>`;
  svg.setAttribute("viewBox", `0 0 160 ${y + 40}`);
  svg.innerHTML = out;

  const select = (zone) => {
    btns.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.zone === zone)));
    svg.querySelectorAll(".zone").forEach((g) => g.classList.toggle("is-active", g.dataset.zoneSvg === zone));
    const items = PRODUCTS.filter((p) => p.zones.includes(zone)).sort((a, b) => (isFeaturedBrand(b.brand) - isFeaturedBrand(a.brand)));
    const c = ZONE_COPY[zone];
    panel.innerHTML = `
      <div class="zone-panel__head">
        <div><h3 class="h3">${c.title}</h3><p>${c.text}</p></div>
        <a class="btn btn--ghost btn--sm" href="/catalogo?zona=${zone}">Ver ${items.length} en catálogo<i class="ph ph-arrow-up-right"></i></a>
      </div>
      <div class="zone-products">
        ${items.slice(0, 6).map((p, i) => `
          <a class="mini-card" style="--i:${i}" href="/catalogo?p=${p.slug}">
            <span class="mini-card__img"><img src="${p.img}" alt="" width="250" height="250" loading="lazy"></span>
            <span><strong>${p.name}</strong><small>${CATEGORY_LABEL[p.category]}</small></span>
          </a>`).join("")}
      </div>`;
  };
  btns.forEach((b) => {
    const n = PRODUCTS.filter((p) => p.zones.includes(b.dataset.zone)).length;
    const small = b.querySelector("small");
    if (small) small.textContent = `${n} productos`;
    b.addEventListener("click", () => select(b.dataset.zone));
  });
  svg.addEventListener("click", (e) => { const g = e.target.closest("[data-zone-svg]"); if (g) select(g.dataset.zoneSvg); });
  // Navegación con flechas entre pestañas
  root.querySelector("[role=tablist]").addEventListener("keydown", (e) => {
    if (!["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].includes(e.key)) return;
    e.preventDefault();
    const arr = [...btns];
    const cur = arr.findIndex((b) => b.getAttribute("aria-selected") === "true");
    const next = arr[(cur + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : -1) + arr.length) % arr.length];
    next.focus(); select(next.dataset.zone);
  });
  select("cervical");
}

// Anotaciones tomadas de la ficha de cada producto (sin datos inventados).
// x / y: posición del punto sobre la foto, en % del cuadro de la imagen.
const TECH = [
  {
    slug: "px-titan", word: "PRECISIÓN",
    points: [
      { t: "Recubrimiento BONIT®", d: "Favorece la integración ósea.", x: 36, y: 42, side: "l" },
      { t: "Aumento con cemento", d: "Mayor fijación en hueso osteoporótico.", x: 35, y: 72, side: "l" },
      { t: "Colocación precisa", d: "Más precisa y adaptable, en técnica abierta o mínimamente invasiva.", x: 64, y: 17, side: "r" },
      { t: "Listo para usar", d: "Esterilizado y empaquetado en individual.", x: 66, y: 60, side: "r" },
    ],
    specs: [["Tipo", "Sistema de fijación"], ["Técnica", "Abierta y MIS"], ["Origen", "Alemania"]],
  },
  {
    slug: "mecta-c", word: "INTEGRACIÓN",
    points: [
      { t: "Caja + fijación anterior", d: "En un solo implante, sin placa adicional.", x: 34, y: 30, side: "l" },
      { t: "Perfil reducido", d: "Minimiza la irritación de tejidos.", x: 34, y: 57, side: "l" },
      { t: "Híbrido TiPEEK", d: "Cuerpo TiPEEK con placa de titanio.", x: 38, y: 44, side: "r" },
      { t: "4 configuraciones", d: "Flush, Trio, Quattro e Hybrid.", x: 35, y: 72, side: "r" },
    ],
    specs: [["Lordosis", "7°"], ["Tipo", "Caja stand-alone"], ["Origen", "Suiza"]],
  },
  {
    slug: "mectalif-anterior", word: "ANCLAJE",
    points: [
      { t: "Tornillos Standard y Rescue", d: "Con guía impresa para orientar cada tornillo.", x: 21, y: 42, side: "l" },
      { t: "Stand-alone", d: "Caja y fijación anterior en un solo sistema.", x: 40, y: 58, side: "l" },
      { t: "Tecnología TiPEEK", d: "PEEK radiolúcido con titanio y marcadores de tantalio.", x: 82, y: 40, side: "r" },
      { t: "Diseño modular", d: "Flush, Long, L5-S1, Lateral e Hybrid.", x: 62, y: 13, side: "r" },
    ],
    specs: [["Lordosis", "5° · 10° · 15° · 20°"], ["Abordaje", "Anterior y anterolateral"], ["Origen", "Suiza"]],
  },
  {
    slug: "cp-esp", word: "MOVILIDAD",
    points: [
      { t: "Núcleo móvil", d: "Poliuretano quirúrgico, movilidad multidireccional.", x: 45, y: 56, side: "l" },
      { t: "Hidroxiapatita", d: "Recubrimiento que mejora la integración con el hueso.", x: 30, y: 72, side: "l" },
      { t: "Pinchos de anclaje", d: "Fijación a los platillos superior e inferior.", x: 73, y: 27, side: "r" },
      { t: "Alternativa a ACDF", d: "Conserva la movilidad y la altura intervertebral.", x: 88, y: 55, side: "r" },
    ],
    specs: [["Tipo", "Prótesis de disco"], ["Movilidad", "Multidireccional"], ["Colocación", "Poco instrumental"]],
  },
];

// Mini columna (motivo del logotipo) con la zona del producto resaltada
function miniSpine(zones) {
  const g = [["cervical", 7, 4.5], ["toracica", 12, 5.5], ["lumbar", 5, 7.5]];
  let y = 3, out = "";
  g.forEach(([z, n, r]) => {
    for (let i = 0; i < n; i++) {
      const rx = r + i * 0.15;
      out += `<ellipse cx="${(12 + Math.sin(y / 18) * 3).toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${(r * 0.5).toFixed(1)}" class="${zones.includes(z) ? "on" : ""}"/>`;
      y += r * 0.5 * 2 + 1.6;
    }
    y += 1.5;
  });
  return `<svg viewBox="0 0 24 ${y.toFixed(0)}" class="mini-spine" aria-hidden="true">${out}</svg>`;
}

function initTech() {
  const root = document.querySelector("[data-tech]");
  if (!root) return;
  const $ = (s) => root.querySelector(s);
  const img = $("[data-tech-img]"), word = $("[data-tech-word]"), name = $("[data-tech-name]");
  const left = $("[data-tech-left]"), right = $("[data-tech-right]"), link = $("[data-tech-link]"), atlas = $("[data-tech-atlas]");
  const spots = $("[data-tech-spots]"), specs = $("[data-tech-specs]"), lines = $("[data-tech-lines]");
  const stage = $("[data-tech-stage]"), tilt = $("[data-tech-tilt]"), figure = $("[data-tech-figure]");
  const tabsBox = $("[data-tech-tabs]");
  const AUTO_MS = 7000;
  const prod = (t) => PRODUCTS.find((x) => x.slug === t.slug);
  tabsBox.innerHTML = TECH.map((t, i) => {
    const p = prod(t);
    return `<button class="tech-tab" role="tab" type="button" data-tech-tab="${i}" aria-selected="false"><span class="tech-tab__n">${String(i + 1).padStart(2, "0")}</span><span class="tech-tab__txt"><strong>${p.name.replace(/ (Expertise Integration|Stand Alone)$/, "")}</strong><small data-no-i18n>${p.brand}</small></span><span class="tech-tab__bar"><i></i></span></button>`;
  }).join("");
  $("[data-tech-total]").textContent = String(TECH.length).padStart(2, "0");
  const tabs = [...tabsBox.querySelectorAll("[data-tech-tab]")];
  const co = (t, side) => t.points.map((pt, k) => ({ pt, k })).filter(({ pt }) => pt.side === side)
    .map(({ pt, k }) => `<button type="button" class="callout" data-pt="${k}"><b><span class="callout__n">${k + 1}</span>${pt.t}</b><p>${pt.d}</p></button>`).join("");
  let current = -1, timer, auto = !reduceMotion, paused = false;

  const drawLines = () => {
    if (current < 0 || window.matchMedia("(max-width: 900px)").matches) { lines.innerHTML = ""; return; }
    const r = stage.getBoundingClientRect();
    lines.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
    lines.innerHTML = [...stage.querySelectorAll(".callout")].map((c) => {
      const s = spots.querySelector(`[data-pt="${c.dataset.pt}"]`);
      if (!s) return "";
      const a = c.querySelector(".callout__n").getBoundingClientRect(), b = s.getBoundingClientRect();
      const ax = (c.closest(".callouts--left") ? a.right + 6 : a.left - 6) - r.left, ay = a.top + a.height / 2 - r.top;
      const bx = b.left + b.width / 2 - r.left, by = b.top + b.height / 2 - r.top;
      const mx = ax + (bx - ax) * 0.5;
      return `<path class="${c.classList.contains("is-active") ? "is-on" : ""}" d="M${ax.toFixed(1)} ${ay.toFixed(1)} C${mx.toFixed(1)} ${ay.toFixed(1)} ${mx.toFixed(1)} ${by.toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}"/>`;
    }).join("");
  };
  const activate = (k) => {
    stage.querySelectorAll("[data-pt]").forEach((el) => el.classList.toggle("is-active", k !== null && el.dataset.pt === String(k)));
    stage.classList.toggle("has-active", k !== null);
    drawLines();
  };
  const restartBar = () => {
    tabs.forEach((b) => b.classList.remove("is-running"));
    if (auto && !paused) { void tabs[current].offsetWidth; tabs[current].classList.add("is-running"); }
  };
  const schedule = () => { clearTimeout(timer); if (auto && !paused && visible) timer = setTimeout(() => show((current + 1) % TECH.length), AUTO_MS); restartBar(); };

  const show = (i, user) => {
    i = (i + TECH.length) % TECH.length;
    if (user) { auto = false; clearTimeout(timer); tabs.forEach((b) => b.classList.remove("is-running")); }
    if (i === current) return;
    const first = current === -1;
    current = i;
    const t = TECH[i], p = prod(t);
    tabs.forEach((b, j) => { b.setAttribute("aria-selected", String(j === i)); b.tabIndex = j === i ? 0 : -1; });
    $("[data-tech-num]").textContent = String(i + 1).padStart(2, "0");
    const swapping = [img, spots, ...left.children, ...right.children, specs];
    swapping.forEach((el) => el.classList.add("is-swapping"));
    lines.classList.add("is-swapping");
    setTimeout(() => {
      img.src = p.img; img.alt = p.name;
      word.textContent = t.word;
      name.textContent = p.name;
      link.href = `/catalogo?p=${p.slug}`;
      atlas.href = `/catalogo?zona=${p.zones[0]}&p=${p.slug}`;
      left.innerHTML = co(t, "l"); right.innerHTML = co(t, "r");
      spots.innerHTML = t.points.map((pt, k) => `<button type="button" class="spot" data-pt="${k}" style="left:${pt.x}%;top:${pt.y}%;--k:${k}" aria-label="${pt.t}"><span>${k + 1}</span></button>`).join("");
      const bi = brandInfo(p.brand);
      specs.innerHTML = `
        <div class="spec spec--zone">${miniSpine(p.zones)}<span><small>Zona</small><b>${p.zones.map((z) => ZONE_LABEL[z]).join(" · ")}</b></span></div>
        ${t.specs.map(([k, v]) => `<div class="spec"><span><small>${k}</small><b>${v}</b></span></div>`).join("")}
        <div class="spec spec--brand">${bi ? `<img src="${bi.mark}" alt="${p.brand}" width="${bi.mw}" height="${bi.mh}">` : `<span><small>Marca</small><b data-no-i18n>${p.brand}</b></span>`}</div>`;
      [...left.children, ...right.children].forEach((el) => el.classList.add("is-swapping"));
      requestAnimationFrame(() => requestAnimationFrame(() => {
        [img, spots, specs, lines].forEach((el) => el.classList.remove("is-swapping"));
        [...left.children, ...right.children].forEach((el, k) => { el.style.transitionDelay = `${k * 70}ms`; el.classList.remove("is-swapping"); });
        activate(null);
        setTimeout(drawLines, 450);
      }));
    }, first || reduceMotion ? 0 : 380);
    schedule();
  };

  tabsBox.addEventListener("click", (e) => { const b = e.target.closest("[data-tech-tab]"); if (b) show(+b.dataset.techTab, true); });
  tabsBox.addEventListener("keydown", (e) => {
    if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
    e.preventDefault();
    show(current + (e.key === "ArrowRight" ? 1 : -1), true);
    tabs[current].focus();
  });
  root.querySelectorAll("[data-tech-step]").forEach((b) => b.addEventListener("click", () => show(current + +b.dataset.techStep, true)));
  stage.addEventListener("pointerover", (e) => { const el = e.target.closest("[data-pt]"); if (el) activate(+el.dataset.pt); });
  stage.addEventListener("focusin", (e) => { const el = e.target.closest("[data-pt]"); if (el) activate(+el.dataset.pt); });
  stage.addEventListener("click", (e) => { const el = e.target.closest("[data-pt]"); if (el) { auto = false; clearTimeout(timer); tabs.forEach((b) => b.classList.remove("is-running")); activate(+el.dataset.pt); } });
  stage.addEventListener("pointerleave", () => activate(null));
  // Pausa mientras se explora la pieza
  stage.addEventListener("pointerenter", () => { paused = true; schedule(); });
  stage.addEventListener("pointerleave", () => { paused = false; schedule(); });

  // Inclinación 3D de la pieza siguiendo el puntero
  if (!reduceMotion) {
    let raf = 0;
    figure.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = figure.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { tilt.style.transform = `rotateY(${(px * 14).toFixed(2)}deg) rotateX(${(-py * 14).toFixed(2)}deg)`; drawLines(); });
    });
    figure.addEventListener("pointerleave", () => { tilt.style.transform = ""; setTimeout(drawLines, 650); });
  }
  // Deslizar en celular
  let sx = null;
  figure.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
  figure.addEventListener("touchend", (e) => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) show(current + (dx < 0 ? 1 : -1), true); sx = null; });

  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; schedule(); if (visible) drawLines(); }, { threshold: 0.35 }).observe(root);
  window.addEventListener("resize", drawLines);
  img.addEventListener("load", drawLines);
  show(0);
}

function initRail() {
  const rail = document.querySelector("[data-rail]");
  if (!rail) return;
  const featured = ["px-titan", "mectalif-anterior", "mectalif-transforaminal", "cp-esp", "regatta", "megafix", "perfect-c", "orthoblast-ii", "surgi-max-ultra"];
  rail.innerHTML = featured.map((s, i) => productCard(PRODUCTS.find((p) => p.slug === s), i)).join("");
  paintAddButtons(rail);
  document.querySelectorAll("[data-rail-dir]").forEach((b) => b.addEventListener("click", () => {
    rail.scrollBy({ left: +b.dataset.railDir * (rail.clientWidth * 0.8), behavior: reduceMotion ? "auto" : "smooth" });
  }));
}


/* ---------- Certificado ISO 9001:2015 en ventana ---------- */
function initCert() {
  const dlg = document.querySelector("[data-cert]");
  if (!dlg) return;
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-cert-open]")) { e.preventDefault(); dlg.showModal(); dlg.querySelector(".cert-modal__body").scrollTop = 0; }
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-cert-close]")) dlg.close(); });
}

/* ============================================================
   CONTACTO
   ============================================================ */
function initContact() {
  const form = document.querySelector("[data-contact]");
  if (!form) return;
  const box = form.querySelector("[data-form-products]");
  const paintProducts = () => {
    const ps = quote.products;
    box.classList.toggle("is-visible", ps.length > 0);
    box.innerHTML = ps.length ? `<b>Productos de tu cotización</b>${ps.map((p) => `<span>${p.name}</span>`).join("")}` : "";
  };
  paintProducts();
  quote.subscribe(paintProducts);

  const params = new URLSearchParams(location.search);
  if (params.has("cotizacion") && quote.items.length) form.asunto.value = "Solicitud de cotización";
  if (params.get("producto")) {
    const p = PRODUCTS.find((x) => x.slug === params.get("producto"));
    if (p) form.asunto.value = `Información sobre ${p.name}`;
  }

  const validate = (field) => {
    const wrap = field.closest(".field");
    const ok = field.checkValidity();
    wrap.classList.toggle("is-invalid", !ok);
    field.setAttribute("aria-invalid", String(!ok));
    return ok;
  };
  form.querySelectorAll("input[required], textarea[required], input[type=email]").forEach((f) => {
    f.addEventListener("blur", () => f.value && validate(f));
    f.addEventListener("input", () => f.closest(".field").classList.contains("is-invalid") && validate(f));
  });

  const build = () => {
    const d = new FormData(form);
    const lines = [
      d.get("mensaje"),
      "",
      `Nombre: ${d.get("nombre")}`,
      d.get("institucion") ? `Institución: ${d.get("institucion")}` : "",
      `Correo: ${d.get("correo")}`,
      d.get("telefono") ? `Teléfono: ${d.get("telefono")}` : "",
    ].filter((l) => l !== "");
    if (quote.items.length) lines.push("", "Productos de interés:", ...quote.products.map((p) => `• ${p.name}`));
    return { subject: d.get("asunto") || "Contacto desde el sitio web", body: lines.join("\n") };
  };
  const check = () => {
    const fields = [...form.querySelectorAll("input, textarea")].filter((f) => f.required || f.type === "email");
    const bad = fields.filter((f) => !validate(f));
    if (bad.length) { bad[0].focus(); return false; }
    return true;
  };
  const done = () => {
    const s = form.querySelector("[data-form-status]");
    s.classList.add("is-visible");
  };
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!check()) return;
    const { subject, body } = build();
    location.href = mailLink(subject, body);
    done();
  });
  form.querySelector("[data-send-wa]").addEventListener("click", () => {
    if (!check()) return;
    const { subject, body } = build();
    window.open(waLink(`${subject}\n\n${body}`), "_blank", "noopener");
    done();
  });
}

/* ============================================================
   LEGAL: índice lateral
   ============================================================ */
function initLegalToc() {
  const toc = document.querySelector("[data-toc]");
  const article = document.querySelector(".legal-content");
  if (!toc || !article) return;
  const heads = [...article.querySelectorAll("h2")];
  heads.forEach((h, i) => { h.id = h.id || `s${i + 1}`; });
  toc.insertAdjacentHTML("beforeend", heads.map((h) => `<a href="#${h.id}">${h.textContent.replace(/^[IVXLC]+\.\s*/, "")}</a>`).join(""));
  const links = toc.querySelectorAll("a");
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) links.forEach((a) => a.classList.toggle("is-current", a.hash === `#${e.target.id}`));
  }), { rootMargin: "-20% 0px -70% 0px" });
  heads.forEach((h) => io.observe(h));
}

/* ---------- Preloader (una vez por sesión) ---------- */
function runPreloader() {
  const el = document.querySelector("[data-preloader]");
  const root = document.documentElement;
  if (!el || root.classList.contains("pl-seen")) { el?.remove(); return Promise.resolve(); }
  const minTime = reduceMotion ? 300 : 1700;
  const loaded = new Promise((r) => (document.readyState === "complete" ? r() : window.addEventListener("load", r, { once: true })));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  return Promise.race([Promise.all([loaded, wait(minTime)]), wait(4000)]).then(() => {
    el.classList.add("is-done");
    try { sessionStorage.setItem("mc-pl", "1"); } catch { /* sin almacenamiento */ }
    setTimeout(() => el.remove(), 1100);
    return wait(reduceMotion ? 0 : 350);
  });
}

/* ---------- Arranque ---------- */
function safe(fn) { try { fn(); } catch (err) { console.warn("[MC Spine]", fn.name, err); } }
[initPrefs, initHeader, initHeroPin, initMenu, initQuoteUI, initAddButtons, initSpineExplorer, initTech, initRail, initCert, initContact, initLegalToc].forEach(safe);
// Las animaciones de entrada arrancan cuando el preloader se retira
runPreloader().then(() => {
  window.__mcReady = true;
  window.dispatchEvent(new Event("mc:ready"));
  [initReveal, initCounters].forEach(safe);
});

export { quoteMessage };
