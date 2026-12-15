/* MC Spine · Guía de soluciones quirúrgicas (catálogo digital interactivo)
   Índice por necesidad quirúrgica, filtros por región (columna anatómica), búsqueda,
   dos niveles de consulta, tabla comparativa, evidencia y visor de fichas tipo catálogo. */
import { CATEGORIES, REGIONS, SYSTEMS, COMPARE } from "../data/guia.js";
import { drawSpine } from "./spine.js";
import { reduceMotion } from "./main.js";
import { waLink, toast } from "./quote.js";

const $ = (s, r = document) => r.querySelector(s);
const esc = (s = "") => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const CAT = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
const REGION = Object.fromEntries(REGIONS.map((r) => [r.id, r]));
const bySlug = (slug) => SYSTEMS.find((s) => s.slug === slug);
const brandMark = (b) => (b === "Peter Brehm"
  ? `<img src="/assets/img/marcas/peter-brehm-h.png" alt="Peter Brehm" width="677" height="120">`
  : `<img src="/assets/img/marcas/medacta.png" alt="Medacta International" width="480" height="187">`);

const grid = $("[data-g-grid]");
const chips = $("[data-g-chips]");
const search = $("[data-g-search]");
const status = $("[data-g-status]");
const sheet = $("[data-g-sheet]");
const page = $("[data-gs-page]");

const params = new URLSearchParams(location.search);
const initialHash = location.hash.slice(1);
const state = {
  cat: CAT[params.get("necesidad")] ? params.get("necesidad") : "all",
  region: REGION[params.get("region")] ? params.get("region") : "all",
  q: params.get("q") || "",
  mode: params.get("vista") === "clinica" ? "clinical" : "quick",
};
search.value = state.q;

/* ---------- Columna de la portada: filtra por región ---------- */
const spine = drawSpine($("[data-g-spine]"), { onSelect: (z) => setRegion(state.region === z ? "all" : z) });
const regionsBox = $("[data-g-regions]");
function renderRegions() {
  const n = (id) => SYSTEMS.filter((s) => id === "all" || s.regions.includes(id)).length;
  regionsBox.innerHTML = [{ id: "all", label: "Toda la columna" }, ...REGIONS].map((r) =>
    `<button type="button" class="g-region" data-region="${r.id}" aria-pressed="${state.region === r.id}">${r.label}<span>${n(r.id)}</span></button>`).join("");
  spine.setActive(state.region);
}
function setRegion(id) { state.region = id; render(); scrollToSystems(); }

/* ---------- Índice por necesidad quirúrgica ---------- */
function renderIndex() {
  $("[data-g-index]").innerHTML = CATEGORIES.map((c, i) => {
    const items = SYSTEMS.filter((s) => s.cats.includes(c.id));
    const pages = [...new Set(items.map((s) => s.page))].join(", ");
    return `
    <button type="button" class="g-idx" style="--c:${c.color};--i:${i}" data-cat="${c.id}">
      <span class="g-idx__icon"><i class="ph ${c.icon}"></i></span>
      <span class="g-idx__body">
        <strong>${c.label}</strong>
        <small>${items.map((s) => esc(s.name.replace(/[®™]/g, ""))).join(" · ")}</small>
      </span>
      <span class="g-idx__pg">pág. ${pages}</span>
      <i class="ph ph-arrow-right g-idx__go" aria-hidden="true"></i>
    </button>`;
  }).join("");
}

/* ---------- Filtros ---------- */
function matches(s) {
  if (state.cat !== "all" && !s.cats.includes(state.cat)) return false;
  if (state.region !== "all" && !s.regions.includes(state.region)) return false;
  const terms = norm(state.q).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = norm([s.name, s.tagline, s.claim, s.application, s.area, s.brand, ...s.approach,
    ...s.diffs.flatMap((d) => [d.t, d.d]), ...s.specs.flatMap((x) => [x.label, x.value, x.note]),
    ...s.cats.map((c) => CAT[c].label), ...(s.compat || []).map((c) => c.label)].join(" "));
  return terms.every((t) => hay.includes(t));
}
function renderChips() {
  const n = (id) => SYSTEMS.filter((s) => (id === "all" || s.cats.includes(id)) && (state.region === "all" || s.regions.includes(state.region))).length;
  chips.innerHTML = [{ id: "all", short: "Todas", color: "var(--ink)" }, ...CATEGORIES].map((c) =>
    `<button class="chip g-chip" type="button" style="--c:${c.color}" data-cat="${c.id}" aria-pressed="${state.cat === c.id}"><span class="g-dot"></span>${c.short}<span class="count">${n(c.id)}</span></button>`).join("");
}

/* ---------- Tarjetas (nivel 1 y 2) ---------- */
function card(s, i) {
  const c = CAT[s.cats[0]];
  return `
  <article class="g-card" style="--c:${c.color};--i:${Math.min(i, 10)}">
    <button class="g-card__hit" type="button" data-g-open="${s.slug}" aria-label="Abrir ficha de ${esc(s.name)}"></button>
    <header class="g-card__top">
      <span class="g-card__cat"><span class="g-dot"></span>${c.label}</span>
      <span class="g-card__pg">pág. ${s.page}</span>
    </header>
    <div class="g-card__media"><img src="${s.img}" alt="" loading="lazy" decoding="async"></div>
    <div class="g-card__body">
      <span class="g-card__brand">${brandMark(s.brand)}</span>
      <h3>${esc(s.name)}</h3>
      <p class="g-card__claim">${esc(s.claim)}</p>
      <ul class="g-tags" aria-label="Abordaje">${s.approach.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>
      <dl class="g-card__specs">${s.specs.map((x) => `<div><dt>${esc(x.label)}</dt><dd>${esc(x.value)}</dd></div>`).join("")}</dl>
      <div class="g-card__clinical">
        <h4>Diferenciadores</h4>
        <ol>${s.diffs.map((d) => `<li><strong>${esc(d.t)}.</strong> ${esc(d.d)}</li>`).join("")}</ol>
        ${s.compat?.length ? `<h4>Compatibilidad</h4><p>${s.compat.map((x) => esc(x.label)).join(" · ")}</p>` : ""}
        ${s.evidence?.length ? `<p class="g-card__ev"><i class="ph ph-chart-bar"></i>${s.evidence.length} ${s.evidence.length === 1 ? "dato clínico reportado" : "datos clínicos reportados"}</p>` : ""}
      </div>
      <span class="g-card__more">Ver ficha clínica<i class="ph ph-arrow-up-right"></i></span>
    </div>
  </article>`;
}

let visible = SYSTEMS;
function render() {
  visible = SYSTEMS.filter(matches);
  grid.classList.toggle("is-clinical", state.mode === "clinical");
  grid.innerHTML = visible.length ? visible.map(card).join("") : `
    <div class="empty"><i class="ph ph-magnifying-glass"></i><h3>Sin resultados</h3>
    <p>No encontramos sistemas con esos filtros. Prueba otro término o consulta a nuestro equipo.</p>
    <button class="btn btn--sm" type="button" data-g-reset>Limpiar filtros</button></div>`;
  const on = state.cat !== "all" || state.region !== "all" || state.q;
  const parts = [state.cat !== "all" && CAT[state.cat].label, state.region !== "all" && REGION[state.region].label].filter(Boolean);
  status.innerHTML = `<span>Mostrando <strong>${visible.length}</strong> de ${SYSTEMS.length} sistemas${parts.length ? ` · ${parts.join(" · ")}` : ""}</span>${on ? `<button class="link-btn" type="button" data-g-reset>Limpiar filtros</button>` : ""}`;
  document.querySelectorAll("[data-g-mode] [data-mode]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.mode === state.mode)));
  renderChips();
  renderRegions();
  syncURL();
}

function syncURL(slug) {
  const u = new URLSearchParams();
  if (state.cat !== "all") u.set("necesidad", state.cat);
  if (state.region !== "all") u.set("region", state.region);
  if (state.q) u.set("q", state.q);
  if (state.mode === "clinical") u.set("vista", "clinica");
  const open = slug === undefined ? (sheet.open ? sheet.dataset.slug : null) : slug;
  const qs = u.toString();
  history.replaceState(null, "", `${location.pathname}${qs ? `?${qs}` : ""}${open ? `#${open}` : ""}`);
}

const scrollToSystems = () => {
  const top = $("#sistemas").getBoundingClientRect().top + window.scrollY - 90;
  window.scrollTo({ top, behavior: reduceMotion ? "auto" : "smooth" });
};

/* ---------- Tabla comparativa ---------- */
function renderCompare() {
  $("[data-g-compare]").innerHTML = COMPARE.map((r) => {
    const s = bySlug(r.slug), c = CAT[s.cats[0]];
    return `<tr style="--c:${c.color}">
      <th scope="row"><button type="button" data-g-open="${s.slug}"><img src="${s.img}" alt="" loading="lazy"><span><strong>${esc(s.name)}</strong><small>${esc(s.brand)}</small></span></button></th>
      <td><span class="g-pill">${esc(r.approach)}</span></td>
      <td>${esc(r.region)}</td>
      <td><span class="g-key">${esc(r.key)}</span></td>
      <td><button type="button" class="g-table__go" data-g-open="${s.slug}" aria-label="Abrir ficha de ${esc(s.name)}"><i class="ph ph-arrow-up-right"></i></button></td>
    </tr>`;
  }).join("");
}

/* ---------- Evidencia (TiPEEK) ---------- */
function bars(list) {
  return list.map((b) => `
    <figure class="g-bars">
      <figcaption>${esc(b.title)}</figcaption>
      <div class="g-bar g-bar--a"><span class="g-bar__l">${esc(b.a.label)}</span><span class="g-bar__track"><span class="g-bar__fill" style="--v:${b.a.v}"></span></span><b>${b.a.v}%</b></div>
      <div class="g-bar g-bar--b"><span class="g-bar__l">${esc(b.b.label)}</span><span class="g-bar__track"><span class="g-bar__fill" style="--v:${b.b.v}"></span></span><b>${b.b.v}%</b></div>
      <p class="g-bars__diff"><strong>+${b.a.v - b.b.v}</strong> puntos porcentuales</p>
    </figure>`).join("");
}
function renderEvidence() {
  const t = bySlug("tipeek");
  const box = $("[data-g-evidence]");
  box.innerHTML = `<div class="g-evcard__head"><span>Datos reportados en el catálogo</span><span class="g-flag"><i class="ph ph-hourglass-medium"></i>Pendiente de validación</span></div>${bars(t.bars)}
    <p class="g-evcard__src">Fuente: catálogo MC Spine, pág. 19. Comparación reportada; no permite establecer superioridad clínica sin revisar el estudio original.</p>`;
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { box.classList.add("is-in"); io.disconnect(); } }, { threshold: 0.3 }).observe(box);
}

/* ---------- Ficha clínica (nivel 2 + acceso a nivel 3) ---------- */
function sheetHTML(s) {
  const c = CAT[s.cats[0]];
  const section = (n, title, body) => `<section class="gp-sec"><h3 class="gp-h"><span>${n}</span>${title}</h3>${body}</section>`;
  const gallery = (items, title) => items?.length ? `
    <section class="gp-sec gp-sec--wide"><h3 class="gp-h gp-h--plain">${title}</h3>
      <div class="gp-gallery">${items.map((g) => `<figure><span><img src="${g.img}" alt="${esc(g.label)}" loading="lazy"></span><figcaption>${esc(g.label)}</figcaption></figure>`).join("")}</div>
    </section>` : "";
  const evidence = s.bars ? `<div class="gp-ev is-in">${bars(s.bars)}</div>` : s.evidence?.length ? `
    <div class="gp-stats">${s.evidence.map((e) => `<div><b>${esc(e.value)}</b><span>${esc(e.label)}</span></div>`).join("")}</div>` : "";
  const msg = `Hola MC Spine, me gustaría recibir la documentación técnica (IFU, técnica quirúrgica y referencias) de ${s.name}.`;
  return `
  <header class="gp-top" style="--c:${c.color}">
    <svg class="logo-svg gp-logo" viewBox="${LOGO.vb}" role="img" aria-label="MC Spine">${LOGO.inner}</svg>
    <span class="gp-top__brand">${brandMark(s.brand)}</span>
  </header>
  <div class="gp-crumb" style="--c:${c.color}"><span class="g-dot"></span>${esc(s.area)}<span class="gp-kind">${esc(s.kind)}</span></div>
  <div class="gp-hero">
    <div class="gp-hero__copy">
      <h2 id="gs-title">${esc(s.name)}</h2>
      <p class="gp-tagline">${esc(s.tagline)}</p>
      <p class="gp-claim">${esc(s.claim)}</p>
      <ul class="g-tags g-tags--lg" aria-label="Abordaje quirúrgico">${s.approach.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>
    </div>
    <div class="gp-hero__img"><img src="${s.img}" alt="${esc(s.name)}"></div>
  </div>
  <div class="gp-grid">
    ${section("01", "Aplicación quirúrgica", `<p class="gp-lead">${esc(s.application)}</p>${s.caution ? `<p class="g-pending"><i class="ph ph-warning-circle"></i><span>${esc(s.caution)}</span></p>` : ""}
      <p class="gp-regions">${s.regions.map((r) => `<span>${REGION[r].label}</span>`).join("")}</p>`)}
    ${section("02", "Diferenciadores", `<ol class="gp-diffs">${s.diffs.map((d, i) => `<li><span>${i + 1}</span><div><strong>${esc(d.t)}</strong><p>${esc(d.d)}</p></div></li>`).join("")}</ol>`)}
    <section class="gp-sec gp-sec--wide"><h3 class="gp-h"><span>03</span>Especificaciones clave</h3>
      <div class="gp-specs">${s.specs.map((x) => `<div><span>${esc(x.label)}</span><b>${esc(x.value)}</b><small>${esc(x.note || "")}</small></div>`).join("")}</div>
      ${s.specsNote ? `<p class="gp-note">${esc(s.specsNote)}</p>` : ""}
    </section>
    ${gallery(s.configs, s.configsTitle || "Configuraciones disponibles")}
    ${s.steps ? `<section class="gp-sec gp-sec--wide"><h3 class="gp-h gp-h--plain">Flujo de trabajo</h3><ol class="gp-steps">${s.steps.map((st, i) => `<li>${st.img ? `<span class="gp-steps__img"><img src="${st.img}" alt="" loading="lazy"></span>` : `<span class="gp-steps__img gp-steps__img--icon"><i class="ph ph-scan"></i></span>`}<b>${i + 1}. ${esc(st.t)}</b><p>${esc(st.d)}</p></li>`).join("")}</ol></section>` : ""}
    ${gallery(s.gallery, "Componentes")}
    ${section("04", "Compatibilidad", s.compat?.length ? `<ul class="gp-compat">${s.compat.map((x) => x.slug ? `<li><button type="button" data-g-goto="${x.slug}">${esc(x.label)}<i class="ph ph-arrow-right"></i></button></li>` : `<li><span>${esc(x.label)}</span></li>`).join("")}</ul>` : `<p class="gp-muted">Consultar instrumental y sistemas complementarios con nuestro equipo.</p>`)}
    ${section("05", "Evidencia clínica", evidence ? `${evidence}<p class="g-pending"><i class="ph ph-hourglass-medium"></i><span>Datos reportados en el catálogo. Pendiente incorporar la referencia del estudio original, población y metodología.</span></p>` : `<p class="gp-muted">Referencias clínicas disponibles bajo solicitud en la documentación del fabricante.</p>`)}
    <section class="gp-sec gp-doc">
      <h3 class="gp-h"><span>06</span>Documentación técnica</h3>
      <p>Indicaciones, contraindicaciones, advertencias, técnica quirúrgica y referencias científicas.</p>
      <a class="btn btn--accent btn--sm" href="${waLink(msg)}" target="_blank" rel="noopener"><i class="ph ph-file-text"></i>Solicitar documentación</a>
      <a class="btn btn--ghost btn--sm" href="/contacto"><i class="ph ph-envelope-simple"></i>Contactar a un asesor</a>
    </section>
  </div>
  <footer class="gp-foot">
    <span>Material de consulta para profesionales de la salud. Validar indicaciones, contraindicaciones y especificaciones con las instrucciones de uso del fabricante.</span>
    <span>Fuente: catálogo MC Spine, pág. ${s.page} · mcspine.mx</span>
  </footer>`;
}

// Logotipo oficial reutilizado desde el encabezado del sitio
const headerLogo = document.querySelector(".site-header .logo-svg");
const LOGO = { vb: headerLogo?.getAttribute("viewBox") || "0 0 96 53", inner: headerLogo?.innerHTML || "" };

function navList() { return visible.length ? visible : SYSTEMS; }
function fillSheet(slug, animate) {
  const s = bySlug(slug);
  if (!s) return false;
  sheet.dataset.slug = slug;
  page.innerHTML = sheetHTML(s);
  if (animate && !reduceMotion) { page.classList.remove("is-swap"); void page.offsetWidth; page.classList.add("is-swap"); }
  const list = navList();
  const i = list.findIndex((x) => x.slug === slug);
  $("[data-gs-count]").innerHTML = `<b>${CAT[s.cats[0]].label}</b>${i >= 0 ? `<span> · Ficha ${i + 1} de ${list.length}</span><em>${i + 1} / ${list.length}</em>` : ""}`;
  $("[data-gs-scroll]").scrollTop = 0;
  return true;
}
function openSheet(slug) {
  if (!fillSheet(slug)) return;
  if (!sheet.open) sheet.showModal();
  syncURL(slug);
}
function step(dir) {
  const list = navList();
  const i = list.findIndex((x) => x.slug === sheet.dataset.slug);
  const next = list[(i + dir + list.length) % list.length];
  fillSheet(next.slug, true);
  syncURL(next.slug);
}

/* ---------- Eventos ---------- */
document.addEventListener("click", (e) => {
  const open = e.target.closest("[data-g-open]");
  if (open) { e.preventDefault(); openSheet(open.dataset.gOpen); return; }
  const cat = e.target.closest("[data-cat]");
  if (cat) {
    const fromIndex = cat.classList.contains("g-idx");
    state.cat = fromIndex ? cat.dataset.cat : (state.cat === cat.dataset.cat ? "all" : cat.dataset.cat);
    render();
    if (fromIndex) scrollToSystems();
    return;
  }
  const reg = e.target.closest("[data-region]");
  if (reg) { setRegion(reg.dataset.region); return; }
  const mode = e.target.closest("[data-mode]");
  if (mode) { state.mode = mode.dataset.mode; render(); return; }
  if (e.target.closest("[data-g-reset]")) { Object.assign(state, { cat: "all", region: "all", q: "" }); search.value = ""; render(); }
});
let timer;
search.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(() => { state.q = search.value.trim(); render(); }, 140); });
document.addEventListener("keydown", (e) => {
  const typing = /input|textarea|select/i.test(document.activeElement.tagName);
  if (e.key === "/" && !typing && !sheet.open) { e.preventDefault(); search.focus(); }
});

sheet.addEventListener("click", (e) => {
  if (e.target === sheet || e.target.closest("[data-gs-close]")) { sheet.close(); return; }
  const st = e.target.closest("[data-gs-step]");
  if (st) { step(+st.dataset.gsStep); return; }
  const go = e.target.closest("[data-g-goto]");
  if (go) { fillSheet(go.dataset.gGoto, true); syncURL(go.dataset.gGoto); return; }
  if (e.target.closest("[data-gs-print]")) { window.print(); return; }
  if (e.target.closest("[data-gs-share]")) {
    const url = location.href;
    (navigator.clipboard?.writeText(url) || Promise.reject()).then(() => toast?.("Enlace copiado"), () => prompt("Copia el enlace de la ficha:", url));
  }
});
sheet.addEventListener("keydown", (e) => {
  if (e.key === "ArrowRight") step(1);
  if (e.key === "ArrowLeft") step(-1);
});
sheet.addEventListener("close", () => { delete sheet.dataset.slug; syncURL(null); });
// Deslizar en celular para cambiar de ficha
let sx = null, sy = null;
sheet.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
sheet.addEventListener("touchend", (e) => {
  if (sx === null) return;
  const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
  if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  sx = sy = null;
});

renderIndex();
renderCompare();
renderEvidence();
render();
if (initialHash && bySlug(initialHash)) openSheet(initialHash);
