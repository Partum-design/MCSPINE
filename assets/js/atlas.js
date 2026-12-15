/* MC Spine · Atlas interactivo de columna
   Columna vertebral en vista lateral (C1 – cóccix) con cámara que hace zoom a cada región,
   productos anclados a su zona, recorrido tipo presentación, pantalla completa y
   buscador con sugerencias. Se comunica con el listado mediante eventos:
   mc:catalog-open (slug) y mc:catalog-filter ({ zone, q }). */
import { PRODUCTS, ZONES, ZONE_LABEL, SUB_LABEL, CATEGORY_LABEL, brandInfo, isFeaturedBrand } from "../data/products.js";
import { reduceMotion, paintAddButtons } from "./main.js";
import { waLink } from "./quote.js";
import { EN } from "../data/i18n-en.js";

const root = document.querySelector("[data-atlas]");

const norm = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const still = () => reduceMotion || document.documentElement.classList.contains("a11y-motion");

/* Información clínica general de cada región (anatomía, no datos de producto) */
const ZONE_INFO = {
  cervical: {
    title: "Columna cervical", word: "CERVICAL", n: 7,
    text: "Siete vértebras que sostienen el cráneo y concentran la mayor movilidad de la columna. Aquí se resuelven discopatías y mielopatías por vía anterior.",
    procs: ["ACDF", "Stand-alone", "Artroplastia de disco"],
  },
  toracica: {
    title: "Columna torácica", word: "TORÁCICA", n: 12,
    text: "Doce vértebras articuladas con las costillas: la región más estable. Fijación pedicular para fracturas, tumores, deformidad y hueso osteoporótico.",
    procs: ["Fijación pedicular", "Aumento con cemento", "Interespinoso"],
  },
  lumbar: {
    title: "Columna lumbar y sacra", word: "LUMBAR", n: 5,
    text: "Cinco vértebras que soportan la mayor carga axial, más el sacro. Fusión intersomática por todos los abordajes, artroplastia y estabilización dinámica.",
    procs: ["ALIF", "TLIF", "XLIF", "Expandible", "Artroplastia", "Dinámica"],
  },
  general: {
    title: "Toda la columna", word: "COLUMNA", n: 24,
    text: "Biológicos, selladores durales y equipos de energía y ultrasonido que acompañan al cirujano en cualquier nivel.",
    procs: ["Injerto óseo", "Sellador dural", "Radiofrecuencia", "Ultrasonido"],
  },
};

const SUGGESTIONS = ["ALIF", "TLIF", "XLIF", "Prótesis de disco", "Osteoporótico", "Expandible", "Cervical", "Medacta", "Peter Brehm"];

/* ---------- Geometría de la columna (unidades del viewBox) ---------- */
function buildSpine() {
  const segs = [
    ...Array.from({ length: 7 }, (_, i) => ({ zone: "cervical", lvl: `C${i + 1}`, w: 30 + i * 1.6, h: i < 2 ? 11 : 13, d: 4.5 })),
    ...Array.from({ length: 12 }, (_, i) => ({ zone: "toracica", lvl: `T${i + 1}`, w: 40 + i * 1.3, h: 16 + i * 0.55, d: 5 })),
    ...Array.from({ length: 5 }, (_, i) => ({ zone: "lumbar", lvl: `L${i + 1}`, w: 58 + i * 2, h: 25 + i * 0.6, d: 8 })),
  ];
  const total = segs.reduce((a, s) => a + s.h + s.d, 0) + 90;
  const curve = (t) => 160 - 26 * Math.sin(3 * Math.PI * t) - 8 * t; // lordosis · cifosis · lordosis
  let y = 40;
  const verts = segs.map((s) => {
    const cy = y + s.h / 2;
    const t = cy / total;
    const x = curve(t);
    const slope = (curve(t + 0.004) - curve(t - 0.004)) / (0.008 * total);
    const ang = (-Math.atan(slope) * 180) / Math.PI;
    y += s.h + s.d;
    return { ...s, x, y: cy, ang };
  });
  const sacrumY = y + 6;
  const sx = curve(sacrumY / total) + 10;
  return { verts, sacrum: { x: sx, y: sacrumY }, height: sacrumY + 120, width: 320 };
}

const procW = (v) => v.w * (v.zone === "lumbar" ? 0.6 : v.zone === "toracica" ? 0.78 : 0.62);
// Centro del canal medular (agujero vertebral) en coordenadas globales
function foramen(v) {
  const lx = v.w / 2 + procW(v) * 0.22, a = (v.ang * Math.PI) / 180;
  return [v.x + lx * Math.cos(a), v.y + lx * Math.sin(a)];
}

function spineSVG(g) {
  let out = `<defs>
    <linearGradient id="at-body" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#dfe9f5"/><stop offset="1" stop-color="#a9c2de"/></linearGradient>
    <linearGradient id="at-body-on" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfe0ff"/><stop offset=".5" stop-color="#5aa2ff"/><stop offset="1" stop-color="#1f5fd0"/></linearGradient>
    <radialGradient id="at-disc"><stop offset="0" stop-color="#bfe6ff"/><stop offset="1" stop-color="#5fa8e8" stop-opacity=".55"/></radialGradient>
    <filter id="at-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <path class="at-cord" d="${g.verts.map((v, i) => { const [fx, fy] = foramen(v); return `${i ? "L" : "M"}${fx.toFixed(1)} ${fy.toFixed(1)}`; }).join(" ")}"/>`;
  ZONES.filter((z) => z.id !== "general").forEach((z) => {
    out += `<g class="at-zone" data-zone="${z.id}">`;
    g.verts.filter((v) => v.zone === z.id).forEach((v, i, arr) => {
      const { w, h } = v;
      // Cuerpo vertebral + pedículo + apófisis espinosa dirigida hacia abajo y atrás
      const pw = procW(v);
      const drop = v.zone === "toracica" ? h * 1.15 : h * 0.45;
      out += `<g class="at-v" data-level="${v.lvl}" data-zone="${v.zone}" transform="translate(${v.x.toFixed(1)} ${v.y.toFixed(1)}) rotate(${v.ang.toFixed(2)})" style="--i:${i}">
        <path class="at-proc" d="M${(w / 2 - 3).toFixed(1)} ${(-h * 0.32).toFixed(1)} C${(w / 2 + pw * 0.4).toFixed(1)} ${(-h * 0.4).toFixed(1)} ${(w / 2 + pw * 0.85).toFixed(1)} ${(drop - h * 0.25).toFixed(1)} ${(w / 2 + pw).toFixed(1)} ${drop.toFixed(1)} C${(w / 2 + pw * 0.92).toFixed(1)} ${(drop + h * 0.22).toFixed(1)} ${(w / 2 + pw * 0.55).toFixed(1)} ${(h * 0.32).toFixed(1)} ${(w / 2 - 3).toFixed(1)} ${(h * 0.3).toFixed(1)}Z"/>
        <circle class="at-foramen" cx="${(w / 2 + pw * 0.22).toFixed(1)}" cy="0" r="${(h * 0.16).toFixed(1)}"/>
        <rect class="at-body" x="${(-w / 2).toFixed(1)}" y="${(-h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h}" rx="${(h * 0.32).toFixed(1)}"/>
        <rect class="at-hit" x="${(-w / 2 - 4).toFixed(1)}" y="${(-h / 2 - v.d / 2).toFixed(1)}" width="${(w + pw + 8).toFixed(1)}" height="${(h + v.d).toFixed(1)}"/>
        <text class="at-lvl" x="${(-w / 2 - 9).toFixed(1)}" y="${(h * 0.18).toFixed(1)}" text-anchor="end">${v.lvl}</text>
      </g>`;
      const next = arr[i + 1] || g.verts[g.verts.indexOf(v) + 1];
      if (next) {
        const mx = (v.x + next.x) / 2, my = (v.y + v.h / 2 + next.y - next.h / 2) / 2;
        out += `<ellipse class="at-disc" cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" rx="${((v.w + next.w) / 4 - 2).toFixed(1)}" ry="${Math.max(v.d / 2 - 0.6, 1.4).toFixed(1)}" transform="rotate(${((v.ang + next.ang) / 2).toFixed(2)} ${mx.toFixed(1)} ${my.toFixed(1)})"/>`;
      }
    });
    if (z.id === "lumbar") {
      const { x, y } = g.sacrum;
      out += `<g class="at-v at-sacrum" data-level="S1–S5" data-zone="lumbar">
        <path class="at-body" d="M${x - 36} ${y} C${x - 10} ${y - 8} ${x + 26} ${y - 6} ${x + 40} ${y + 4} C${x + 46} ${y + 40} ${x + 40} ${y + 78} ${x + 22} ${y + 104} C${x + 12} ${y + 98} ${x - 4} ${y + 70} ${x - 18} ${y + 46} C${x - 30} ${y + 28} ${x - 38} ${y + 12} ${x - 36} ${y}Z"/>
        ${[0, 1, 2, 3].map((k) => `<path class="at-sline" d="M${x - 24 + k * 7} ${y + 16 + k * 20} Q${x + 6 + k * 4} ${y + 10 + k * 21} ${x + 34 - k * 4} ${y + 20 + k * 20}"/>`).join("")}
        <path class="at-proc" d="M${x + 24} ${y + 108} q4 10 -2 18 q-6 -6 -8 -16z"/>
        <text class="at-lvl" x="${x - 42}" y="${y + 30}" text-anchor="end">S1</text>
      </g>`;
    }
    out += `</g>`;
  });
  return out;
}

function init() {
  const geo = buildSpine();
  const canvas = root.querySelector("[data-at-canvas]");
  const svg = root.querySelector("[data-at-svg]");
  const pinsBox = root.querySelector("[data-at-pins]");
  const lines = root.querySelector("[data-at-lines]");
  const panel = root.querySelector("[data-at-panel]");
  const word = root.querySelector("[data-at-word]");
  const tip = root.querySelector("[data-at-tip]");
  const track = root.querySelector("[data-at-track]");
  const label = root.querySelector("[data-at-label]");
  const counter = root.querySelector("[data-at-counter]");
  const playBtn = root.querySelector("[data-at-play]");
  const stage = root.querySelector("[data-at-stage]");

  svg.innerHTML = spineSVG(geo);
  const FULL = { x: 20, y: 0, w: 300, h: geo.height };

  /* Recorrido: vista general → cada zona → sus productos (zona principal) */
  const zoneProducts = (z) => PRODUCTS.filter((p) => p.zones.includes(z)).sort((a, b) => isFeaturedBrand(b.brand) - isFeaturedBrand(a.brand));
  const steps = [{ type: "overview", zone: null }];
  ZONES.forEach((z) => {
    steps.push({ type: "zone", zone: z.id });
    zoneProducts(z.id).filter((p) => p.zones[0] === z.id).forEach((p) => steps.push({ type: "product", zone: z.id, slug: p.slug }));
  });

  track.innerHTML = ZONES.reduce((html, z) => {
    const idx = steps.map((s, i) => (s.zone === z.id ? i : -1)).filter((i) => i >= 0);
    return html + `<div class="at-seg" data-seg="${z.id}"><button type="button" class="at-seg__name" data-go="${idx[0]}">${z.label}</button><div class="at-seg__dots">${idx.map((i) => `<button type="button" class="at-dot" data-go="${i}" aria-label="${steps[i].type === "zone" ? z.label : esc(PRODUCTS.find((p) => p.slug === steps[i].slug).name)}"></button>`).join("")}</div></div>`;
  }, `<div class="at-seg at-seg--home"><button type="button" class="at-seg__name" data-go="0" aria-label="Vista general"><i class="ph ph-house-simple"></i></button></div>`);

  /* ---------- Cámara (interpolación del viewBox) ---------- */
  let cam = { ...FULL }, camFrom = cam, camTo = cam, camT = 1, camStart = 0, raf = 0;
  const DUR = 1100;
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const bboxOf = (zone) => {
    const vs = zone && zone !== "general" ? geo.verts.filter((v) => v.zone === zone) : geo.verts;
    let y0 = Math.min(...vs.map((v) => v.y - v.h)), y1 = Math.max(...vs.map((v) => v.y + v.h));
    let x0 = Math.min(...vs.map((v) => v.x - v.w / 2)) - 14, x1 = Math.max(...vs.map((v) => v.x + v.w * 1.5));
    if (zone === "lumbar") y1 = geo.sacrum.y + 128;
    if (!zone || zone === "general") { y0 = 20; y1 = geo.height - 10; }
    return { x0, x1, y0, y1 };
  };
  const viewFor = (zone, tight) => {
    const r = canvas.getBoundingClientRect();
    const aspect = r.width / Math.max(r.height, 1) || 1;
    const b = bboxOf(zone);
    const bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    const pinsRoom = wide() ? (tight ? 3.1 : 2.8) : 1.35;
    let h = bh * (tight ? 1.12 : 1.18), w = h * aspect;
    if (w < bw * pinsRoom) { w = bw * pinsRoom; h = w / aspect; }
    const cx = (b.x0 + b.x1) / 2 + (wide() ? 0 : -4), cy = (b.y0 + b.y1) / 2;
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  };
  const setVB = (v) => svg.setAttribute("viewBox", `${v.x.toFixed(2)} ${v.y.toFixed(2)} ${v.w.toFixed(2)} ${v.h.toFixed(2)}`);
  const flyTo = (v, instant) => {
    camFrom = { ...cam }; camTo = v; camStart = performance.now(); camT = instant || still() ? 1 : 0;
    if (camT === 1) { cam = { ...v }; setVB(cam); placePins(); return; }
    if (!raf) raf = requestAnimationFrame(tick);
  };
  const tick = (now) => {
    raf = 0;
    camT = Math.min((now - camStart) / DUR, 1);
    const k = ease(camT);
    cam = { x: camFrom.x + (camTo.x - camFrom.x) * k, y: camFrom.y + (camTo.y - camFrom.y) * k, w: camFrom.w + (camTo.w - camFrom.w) * k, h: camFrom.h + (camTo.h - camFrom.h) * k };
    setVB(cam);
    svg.style.setProperty("--zoom", (FULL.h / cam.h).toFixed(2));
    placePins();
    if (camT < 1) raf = requestAnimationFrame(tick);
  };
  const wide = () => window.matchMedia("(min-width: 900px)").matches;

  /* ---------- Pines anclados a la columna ---------- */
  let pins = [];
  const toScreen = (x, y) => {
    const r = canvas.getBoundingClientRect();
    const sc = Math.min(r.width / cam.w, r.height / cam.h);
    const ox = (r.width - cam.w * sc) / 2, oy = (r.height - cam.h * sc) / 2;
    return { x: ox + (x - cam.x) * sc, y: oy + (y - cam.y) * sc, sc };
  };
  function buildPins(step) {
    let items = [];
    if (step.type === "overview") {
      items = ZONES.map((z) => {
        const b = bboxOf(z.id === "general" ? "lumbar" : z.id);
        const n = PRODUCTS.filter((p) => p.zones.includes(z.id)).length;
        const ay = z.id === "general" ? geo.sacrum.y + 40 : (b.y0 + b.y1) / 2;
        const v = geo.verts.reduce((a, c) => (Math.abs(c.y - ay) < Math.abs(a.y - ay) ? c : a));
        return { key: z.id, side: z.id === "toracica" || z.id === "general" ? "r" : "l", ax: z.id === "general" ? geo.sacrum.x : v.x, ay,
          html: `<button type="button" class="at-pin at-pin--zone" data-go-zone="${z.id}"><span class="at-pin__n">${n}</span><span class="at-pin__txt"><strong>${z.label}</strong><small>${z.levels}</small></span><i class="ph ph-arrow-right"></i></button>` };
      });
    } else {
      const list = zoneProducts(step.zone);
      const b = bboxOf(step.zone);
      const vs = step.zone === "general" ? geo.verts : geo.verts.filter((v) => v.zone === step.zone);
      items = list.map((p, i) => {
        const side = i % 2 ? "r" : "l";
        const t = (Math.floor(i / 2) + 0.5) / Math.ceil(list.length / 2);
        const ay = b.y0 + (b.y1 - b.y0) * (0.12 + t * 0.76);
        const v = vs.reduce((a, c) => (Math.abs(c.y - ay) < Math.abs(a.y - ay) ? c : a));
        const ax = side === "l" ? v.x - v.w / 2 : v.x + v.w / 2;
        const on = step.slug === p.slug;
        return { key: p.slug, side, ax, ay: v.y,
          html: `<button type="button" class="at-pin${on ? " is-on" : ""}" data-pick="${p.slug}" aria-pressed="${on}"><span class="at-pin__img"><img src="${p.img}" alt="" width="500" height="500" loading="lazy"></span><span class="at-pin__txt"><strong>${esc(p.name)}</strong><small data-no-i18n>${esc(p.brand || CATEGORY_LABEL[p.category])}</small></span></button>` };
      });
    }
    pinsBox.classList.toggle("at-pins--dense", items.length > 10);
    pinsBox.innerHTML = items.map((it, i) => `<div class="at-pinwrap at-pinwrap--${it.side}" data-key="${it.key}" style="--i:${i}">${it.html}</div>`).join("");
    pins = items.map((it) => ({ ...it, el: pinsBox.querySelector(`[data-key="${CSS.escape(it.key)}"]`) }));
    lines.innerHTML = pins.map(() => `<path/><circle r="4"/>`).join("");
    requestAnimationFrame(() => pinsBox.classList.add("is-in"));
    placePins();
  }
  function placePins() {
    if (!pins.length) return;
    const r = canvas.getBoundingClientRect();
    if (!wide()) { lines.innerHTML = ""; return; }
    lines.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
    // Columnas izquierda y derecha; se separan para que no se encimen
    const spineL = toScreen(Math.min(...pins.map((p) => p.ax)), 0).x;
    const spineR = toScreen(Math.max(...pins.map((p) => p.ax)), 0).x;
    ["l", "r"].forEach((side) => {
      const col = pins.filter((p) => p.side === side).map((p) => ({ p, a: toScreen(p.ax, p.ay) }));
      col.sort((a, b) => a.a.y - b.a.y);
      const hgt = col.map(({ p }) => p.el.offsetHeight || 60);
      let ys = col.map(({ a }) => a.y);
      const gap = 12;
      for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + (hgt[i - 1] + hgt[i]) / 2 + gap);
      const over = ys.length ? ys[ys.length - 1] + hgt[hgt.length - 1] / 2 - (r.height - 16) : 0;
      if (over > 0) ys = ys.map((y) => y - over);
      for (let i = 0; i < ys.length; i++) ys[i] = Math.max(ys[i], hgt[i] / 2 + 16 + (i ? 0 : 0));
      col.forEach(({ p, a }, i) => {
        const w = p.el.offsetWidth;
        const x = side === "l" ? Math.max(spineL - 90 - w, 12) : Math.min(spineR + 90, r.width - w - 12);
        p.el.style.transform = `translate(${x.toFixed(1)}px, ${(ys[i] - hgt[i] / 2).toFixed(1)}px)`;
        const ex = side === "l" ? x + w : x;
        const k = pins.indexOf(p);
        const path = lines.children[k * 2], dot = lines.children[k * 2 + 1];
        const mx = (a.x + ex) / 2;
        path.setAttribute("d", `M${a.x.toFixed(1)} ${a.y.toFixed(1)} C${mx.toFixed(1)} ${a.y.toFixed(1)} ${mx.toFixed(1)} ${ys[i].toFixed(1)} ${ex.toFixed(1)} ${ys[i].toFixed(1)}`);
        path.classList.toggle("is-on", p.el.querySelector(".is-on") !== null);
        dot.setAttribute("cx", a.x.toFixed(1)); dot.setAttribute("cy", a.y.toFixed(1));
      });
    });
  }

  /* ---------- Panel lateral ---------- */
  const countBy = (list, key) => list.reduce((m, p) => ((m[p[key]] = (m[p[key]] || 0) + 1), m), {});
  function panelOverview() {
    const brands = new Set(PRODUCTS.map((p) => p.brand).filter(Boolean)).size;
    return `<div class="at-panel__in">
      <span class="at-kicker"><i class="ph ph-sparkle"></i>Atlas interactivo</span>
      <h3>Explora el catálogo sobre la columna</h3>
      <p>Toca una región o una vértebra para acercarte y ver los sistemas indicados para ese nivel. Cada producto abre su ficha técnica.</p>
      <div class="at-stats">
        <div><b>${PRODUCTS.length}</b><span>productos</span></div>
        <div><b>${brands}</b><span>marcas</span></div>
        <div><b>${ZONES.length - 1}</b><span>regiones</span></div>
      </div>
      <div class="at-zlist">${ZONES.map((z) => `<button type="button" data-go-zone="${z.id}"><span>${z.label}</span><small>${z.levels}</small><em>${PRODUCTS.filter((p) => p.zones.includes(z.id)).length}</em><i class="ph ph-arrow-right"></i></button>`).join("")}</div>
      <button class="btn btn--light btn--block" type="button" data-at-tour><i class="ph ph-play"></i>Iniciar recorrido guiado</button>
      <p class="at-hint"><kbd>←</kbd><kbd>→</kbd> para avanzar · <kbd>/</kbd> para buscar</p>
    </div>`;
  }
  function panelZone(zone) {
    const info = ZONE_INFO[zone];
    const z = ZONES.find((x) => x.id === zone);
    const list = zoneProducts(zone);
    const subs = countBy(list, "sub");
    return `<div class="at-panel__in">
      <span class="at-kicker"><i class="ph ph-map-pin-simple-area"></i>${z.levels}</span>
      <h3>${info.title}</h3>
      <p>${info.text}</p>
      <div class="at-stats">
        <div><b>${list.length}</b><span>${list.length === 1 ? "producto" : "productos"}</span></div>
        ${Object.entries(subs).map(([k, n]) => `<div><b>${n}</b><span>${SUB_LABEL[k]}</span></div>`).join("")}
      </div>
      <div class="at-procs" aria-label="Procedimientos frecuentes">${info.procs.map((p) => `<button type="button" class="at-proc-chip" data-at-search="${esc(p)}">${esc(p)}</button>`).join("")}</div>
      <div class="at-plist">${list.map((p) => `<button type="button" data-pick="${p.slug}"><span class="at-pin__img"><img src="${p.img}" alt="" width="500" height="500" loading="lazy"></span><span><strong>${esc(p.name)}</strong><small>${CATEGORY_LABEL[p.category]}</small></span><i class="ph ph-caret-right"></i></button>`).join("")}</div>
      <button class="btn btn--glass btn--block" type="button" data-at-filter="${zone}"><i class="ph ph-squares-four"></i>Ver ${list.length} en el listado</button>
    </div>`;
  }
  function panelProduct(slug) {
    const p = PRODUCTS.find((x) => x.slug === slug);
    const bi = brandInfo(p.brand);
    return `<div class="at-panel__in at-panel__in--product">
      <button type="button" class="at-back" data-go-zone="${steps[cur].zone}"><i class="ph ph-arrow-left"></i>${ZONE_LABEL[steps[cur].zone]}</button>
      <div class="at-pmedia"><img src="${p.img}" alt="${esc(p.name)}" width="500" height="500"></div>
      <div class="at-ptags">${bi ? `<span class="at-pbrand"><img src="${bi.mark}" alt="${esc(p.brand)}" width="${bi.mw}" height="${bi.mh}"></span>` : p.brand ? `<span class="at-tag at-tag--brand" data-no-i18n>${esc(p.brand)}</span>` : ""}<span class="at-tag">${SUB_LABEL[p.sub]}</span><span class="at-tag">${CATEGORY_LABEL[p.category]}</span>${p.zones.map((z) => `<span class="at-tag at-tag--zone">${ZONE_LABEL[z]}</span>`).join("")}</div>
      <h3>${esc(p.name)}</h3>
      <p>${esc(p.desc)}</p>
      ${p.features?.length ? `<ul class="at-feats">${p.features.map((f) => `<li><i class="ph ph-check-circle"></i><span>${esc(f)}</span></li>`).join("")}</ul>` : ""}
      <div class="at-pactions">
        <button class="btn btn--light" type="button" data-at-open="${p.slug}"><i class="ph ph-file-text"></i>Ficha completa</button>
        <button class="btn btn--accent" type="button" data-add="${p.slug}" data-on-label="En tu cotización" data-off-label="Agregar a cotización"><i class="ph ph-plus"></i><span data-add-label>Agregar a cotización</span></button>
        <a class="btn btn--glass btn--icon" href="${waLink(`Hola MC Spine, me gustaría información sobre ${p.name}.`)}" target="_blank" rel="noopener" aria-label="Preguntar por WhatsApp"><i class="ph ph-whatsapp-logo"></i></a>
      </div>
    </div>`;
  }

  /* ---------- Navegación ---------- */
  let cur = -1;
  function go(i, { instant = false, user = true } = {}) {
    i = (i + steps.length) % steps.length;
    const prev = steps[cur];
    cur = i;
    const s = steps[i];
    if (user) stopTour();
    root.dataset.step = s.type;
    root.dataset.zone = s.zone || "";
    svg.querySelectorAll(".at-zone").forEach((g) => g.classList.toggle("is-on", s.zone === g.dataset.zone || s.zone === "general"));
    svg.classList.toggle("is-focus", !!s.zone);
    word.textContent = s.zone ? ZONE_INFO[s.zone].word : "COLUMNA";
    flyTo(viewFor(s.zone, s.type === "product"), instant);
    // Pines: se reconstruyen al cambiar de zona; en la misma zona solo cambia el activo
    if (!prev || prev.zone !== s.zone || prev.type === "overview" || s.type === "overview") { pinsBox.classList.remove("is-in"); buildPins(s); }
    else pins.forEach((p) => { const b = p.el.querySelector("[data-pick]"); if (b) { const on = b.dataset.pick === s.slug; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); } });
    placePins();
    panel.classList.remove("is-in");
    panel.innerHTML = s.type === "overview" ? panelOverview() : s.type === "zone" ? panelZone(s.zone) : panelProduct(s.slug);
    paintAddButtons(panel);
    panel.scrollTop = 0;
    requestAnimationFrame(() => panel.classList.add("is-in"));
    // Línea de tiempo
    track.querySelectorAll("[data-go]").forEach((b) => {
      const k = +b.dataset.go;
      b.classList.toggle("is-on", k === i);
      b.classList.toggle("is-past", k < i);
    });
    track.querySelectorAll("[data-seg]").forEach((g) => g.classList.toggle("is-on", g.dataset.seg === s.zone));
    const onDot = track.querySelector(".at-dot.is-on");
    if (onDot && track.scrollWidth > track.clientWidth) track.scrollTo({ left: onDot.offsetLeft - track.clientWidth / 2, behavior: still() ? "auto" : "smooth" });
    label.textContent = s.type === "overview" ? "Vista general" : s.type === "zone" ? ZONE_INFO[s.zone].title : PRODUCTS.find((p) => p.slug === s.slug).name;
    counter.textContent = `${String(i + 1).padStart(2, "0")} / ${steps.length}`;
  }
  const goZone = (z) => go(steps.findIndex((s) => s.type === "zone" && s.zone === z));
  const goProduct = (slug, user = true) => {
    const p = PRODUCTS.find((x) => x.slug === slug);
    if (!p) return;
    // Si ya estamos en una zona donde aparece, se queda ahí (evita saltos de cámara)
    const z = steps[cur]?.zone && p.zones.includes(steps[cur].zone) ? steps[cur].zone : p.zones[0];
    let idx = steps.findIndex((s) => s.slug === slug && s.zone === z);
    if (idx === -1) {
      // Producto secundario de la zona actual: se muestra sin cambiar el recorrido
      idx = steps.findIndex((s) => s.slug === slug);
      if (z !== p.zones[0]) {
        cur = steps.findIndex((s) => s.type === "zone" && s.zone === z);
        const s = { type: "product", zone: z, slug };
        stopTour();
        root.dataset.step = "product";
        pins.forEach((pn) => { const b = pn.el.querySelector("[data-pick]"); if (b) { const on = b.dataset.pick === slug; b.classList.toggle("is-on", on); b.setAttribute("aria-pressed", String(on)); } });
        flyTo(viewFor(z, true));
        panel.classList.remove("is-in");
        panel.innerHTML = panelProduct(s.slug);
        paintAddButtons(panel);
        requestAnimationFrame(() => panel.classList.add("is-in"));
        label.textContent = p.name;
        return;
      }
    }
    go(idx, { user });
  };

  /* ---------- Recorrido automático ---------- */
  let tour = 0;
  const TOUR_MS = 5200;
  function startTour() {
    stopTour();
    root.classList.add("is-touring");
    playBtn.setAttribute("aria-pressed", "true");
    playBtn.querySelector("i").className = "ph ph-pause";
    if (cur === steps.length - 1) go(0, { user: false });
    tour = setInterval(() => go(cur + 1, { user: false }), TOUR_MS);
  }
  function stopTour() {
    clearInterval(tour); tour = 0;
    root.classList.remove("is-touring");
    playBtn.setAttribute("aria-pressed", "false");
    playBtn.querySelector("i").className = "ph ph-play";
  }

  /* ---------- Eventos ---------- */
  root.addEventListener("click", (e) => {
    if (e.target.closest("[data-add]")) return;
    const t = e.target;
    const goBtn = t.closest("[data-go]");
    if (goBtn) return go(+goBtn.dataset.go);
    const gz = t.closest("[data-go-zone]");
    if (gz) return goZone(gz.dataset.goZone);
    const pick = t.closest("[data-pick]");
    if (pick) return goProduct(pick.dataset.pick);
    const open = t.closest("[data-at-open]");
    if (open) return window.dispatchEvent(new CustomEvent("mc:catalog-open", { detail: open.dataset.atOpen }));
    const f = t.closest("[data-at-filter]");
    if (f) return window.dispatchEvent(new CustomEvent("mc:catalog-filter", { detail: { zone: f.dataset.atFilter, scroll: true } }));
    const sq = t.closest("[data-at-search]");
    if (sq) { input.value = sq.dataset.atSearch; input.focus(); suggest(); return; }
    if (t.closest("[data-at-tour]")) { go(1, { user: false }); startTour(); return; }
    if (t.closest("[data-at-prev]")) return go(cur - 1);
    if (t.closest("[data-at-next]")) return go(cur + 1);
    if (t.closest("[data-at-play]")) return tour ? stopTour() : startTour();
    if (t.closest("[data-at-full]")) return toggleFull();
    if (t.closest("[data-at-reset]")) return go(0);
    const v = t.closest(".at-v");
    if (v && svg.contains(v)) {
      const zone = v.dataset.zone;
      if (steps[cur].zone !== zone) goZone(zone);
    }
  });
  // Etiqueta flotante con el nivel vertebral
  svg.addEventListener("pointermove", (e) => {
    const v = e.target.closest(".at-v");
    svg.querySelectorAll(".at-v.is-hover").forEach((x) => x !== v && x.classList.remove("is-hover"));
    if (!v) { tip.hidden = true; return; }
    v.classList.add("is-hover");
    const r = canvas.getBoundingClientRect();
    tip.hidden = false;
    tip.innerHTML = `<b>${v.dataset.level}</b><span>${ZONE_LABEL[v.dataset.zone]}</span>`;
    tip.style.transform = `translate(${(e.clientX - r.left + 14).toFixed(0)}px, ${(e.clientY - r.top - 18).toFixed(0)}px)`;
  });
  svg.addEventListener("pointerleave", () => { tip.hidden = true; svg.querySelectorAll(".at-v.is-hover").forEach((x) => x.classList.remove("is-hover")); });

  // Rueda del ratón / pellizco: acercar o alejar entre vista general y zona
  let wheelLock = 0;
  canvas.addEventListener("wheel", (e) => {
    if (!e.ctrlKey) return; // solo gesto de zoom (pellizco); el scroll normal sigue funcionando
    e.preventDefault();
    if (Date.now() < wheelLock) return;
    wheelLock = Date.now() + 700;
    const s = steps[cur];
    if (e.deltaY > 0 && s.zone) go(0);
    else if (e.deltaY < 0 && !s.zone) {
      const r = canvas.getBoundingClientRect();
      const y = cam.y + ((e.clientY - r.top) / r.height) * cam.h;
      const v = geo.verts.reduce((a, c) => (Math.abs(c.y - y) < Math.abs(a.y - y) ? c : a));
      goZone(v.zone);
    }
  }, { passive: false });

  // Deslizar en celular para avanzar
  let sx = null;
  canvas.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; }, { passive: true });
  canvas.addEventListener("touchend", (e) => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 60) go(cur + (dx < 0 ? 1 : -1));
    sx = null;
  });

  // Teclado: flechas cuando el atlas está a la vista
  let visible = false;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) stopTour(); }, { threshold: 0.35 }).observe(stage);
  document.addEventListener("keydown", (e) => {
    const typing = /input|textarea|select/i.test(document.activeElement?.tagName || "");
    if (typing || document.querySelector("dialog[open]")) return;
    if (!visible && !document.fullscreenElement) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); go(cur + 1); }
    else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(cur - 1); }
    else if (e.key === "Home") { e.preventDefault(); go(0); }
    else if (e.key === " " && document.fullscreenElement === stage) { e.preventDefault(); tour ? stopTour() : startTour(); }
  });

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else (stage.requestFullscreen || stage.webkitRequestFullscreen)?.call(stage);
  }
  const fullBtn = root.querySelector("[data-at-full]");
  if (!(stage.requestFullscreen || stage.webkitRequestFullscreen)) fullBtn.hidden = true;
  document.addEventListener("fullscreenchange", () => {
    const on = document.fullscreenElement === stage;
    fullBtn.querySelector("i").className = on ? "ph ph-corners-in" : "ph ph-corners-out";
    fullBtn.setAttribute("aria-label", on ? "Salir de pantalla completa" : "Pantalla completa");
    setTimeout(() => { flyTo(viewFor(steps[cur].zone, steps[cur].type === "product"), true); placePins(); }, 120);
  });

  let rz;
  new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { camTo = viewFor(steps[cur].zone, steps[cur].type === "product"); if (camT >= 1) { cam = { ...camTo }; setVB(cam); } placePins(); }); }).observe(canvas);

  /* ---------- Buscador con sugerencias ---------- */
  const input = root.querySelector("[data-at-q]");
  const list = root.querySelector("[data-at-results]");
  const searchBox = input.closest(".at-search");
  const sugBox = root.querySelector("[data-at-sugs]");
  sugBox.innerHTML = SUGGESTIONS.map((s) => `<button type="button" class="at-sug" data-at-search="${esc(s)}">${esc(s)}</button>`).join("");
  let active = -1, results = [];

  const fieldsOf = (p) => [p.name, p.brand || "", p.desc, ...(p.features || []), CATEGORY_LABEL[p.category], SUB_LABEL[p.sub], ...p.zones.map((z) => ZONE_LABEL[z])];
  const LEVEL = /^([ctls])\s?(\d{1,2})$/i;
  function searchAll(q) {
    const terms = norm(q).replace(/[^a-z0-9ñ\s-]/g, " ").split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const out = [];
    // Nivel vertebral exacto (C5, L4…) o nombre de zona
    const lv = q.trim().match(LEVEL);
    if (lv) {
      const zmap = { c: "cervical", t: "toracica", l: "lumbar", s: "lumbar" };
      const z = zmap[lv[1].toLowerCase()];
      out.push({ type: "zone", zone: z, score: 100, sub: `Nivel ${lv[1].toUpperCase()}${lv[2]} · ${ZONES.find((x) => x.id === z).levels}` });
    }
    ZONES.forEach((z) => {
      const hay = norm(`${z.label} ${ZONE_INFO[z.id].title} ${ZONE_INFO[z.id].procs.join(" ")} ${EN[z.label] || ""}`);
      if (terms.every((t) => hay.includes(t)) && !out.some((o) => o.zone === z.id)) out.push({ type: "zone", zone: z.id, score: norm(z.label).startsWith(terms[0]) ? 90 : 40, sub: z.levels });
    });
    PRODUCTS.forEach((p) => {
      const f = fieldsOf(p);
      const es = norm(f.join(" "));
      const en = norm(f.map((x) => EN[x] || "").join(" "));
      const hay = `${es} ${en}`;
      if (!terms.every((t) => hay.includes(t))) return;
      const name = norm(p.name), brand = norm(p.brand);
      let score = 10;
      terms.forEach((t) => { if (name.startsWith(t)) score += 60; else if (name.includes(t)) score += 40; if (brand.includes(t)) score += 25; });
      if (isFeaturedBrand(p.brand)) score += 3;
      // Fragmento donde aparece el término, útil cuando el nombre no lo dice
      let snippet = "";
      if (!terms.every((t) => name.includes(t))) {
        const src = [p.desc, ...(p.features || [])].find((x) => terms.some((t) => norm(x).includes(t)));
        if (src) snippet = src;
      }
      out.push({ type: "product", p, score, snippet });
    });
    return out.sort((a, b) => b.score - a.score).slice(0, 7);
  }
  function hl(text, q) {
    const terms = norm(q).split(/\s+/).filter((x) => x.length > 1);
    if (!terms.length) return esc(text);
    const n = norm(text);
    const marks = new Array(text.length).fill(false);
    terms.forEach((tm) => { let i = n.indexOf(tm); while (i !== -1) { for (let k = i; k < i + tm.length; k++) marks[k] = true; i = n.indexOf(tm, i + tm.length); } });
    let out = "", open = false;
    [...text].forEach((ch, i) => {
      if (marks[i] && !open) { out += "<mark>"; open = true; }
      if (!marks[i] && open) { out += "</mark>"; open = false; }
      out += esc(ch);
    });
    return open ? out + "</mark>" : out;
  }
  const clip = (s, q) => {
    const n = norm(s), t = norm(q).split(/\s+/).find((x) => x && n.includes(x));
    if (!t || s.length < 90) return s;
    const i = Math.max(n.indexOf(t) - 30, 0);
    return (i ? "…" : "") + s.slice(i, i + 90) + (i + 90 < s.length ? "…" : "");
  };
  function suggest() {
    const q = input.value.trim();
    searchBox.classList.toggle("has-value", !!q);
    results = searchAll(q);
    active = results.length ? 0 : -1;
    if (!q) { list.hidden = true; input.setAttribute("aria-expanded", "false"); return; }
    list.innerHTML = (results.length
      ? results.map((r, i) => r.type === "zone"
        ? `<li role="option" id="at-r${i}" class="at-res at-res--zone" data-res="${i}" aria-selected="${i === active}"><span class="at-res__ico"><i class="ph ph-person-simple"></i></span><span class="at-res__txt"><strong>${hl(ZONE_INFO[r.zone].title, q)}</strong><small>${esc(r.sub)}</small></span><span class="at-res__go">Ver región<i class="ph ph-arrow-right"></i></span></li>`
        : `<li role="option" id="at-r${i}" class="at-res" data-res="${i}" aria-selected="${i === active}"><span class="at-res__img"><img src="${r.p.img}" alt="" width="500" height="500"></span><span class="at-res__txt"><strong>${hl(r.p.name, q)}</strong><small><span data-no-i18n>${esc(r.p.brand || "")}</span> · ${CATEGORY_LABEL[r.p.category]} · ${r.p.zones.map((z) => ZONE_LABEL[z]).join(", ")}</small>${r.snippet ? `<em>${hl(clip(r.snippet, q), q)}</em>` : ""}</span><span class="at-res__go">Ver<i class="ph ph-arrow-right"></i></span></li>`).join("")
      : `<li class="at-res at-res--empty"><i class="ph ph-magnifying-glass"></i><span>Sin coincidencias. Prueba con un abordaje (TLIF), una marca o un nivel (L4).</span></li>`)
      + `<li class="at-res at-res--all" data-res-all><i class="ph ph-list-magnifying-glass"></i><span>Filtrar el listado con “${esc(q)}”</span><kbd>⇧ ↵</kbd></li>`;
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }
  function choose(i) {
    const r = results[i];
    if (!r) return;
    list.hidden = true; input.setAttribute("aria-expanded", "false");
    if (r.type === "zone") goZone(r.zone); else goProduct(r.p.slug);
    input.blur();
    const top = stage.getBoundingClientRect().top + window.scrollY - 90;
    if (Math.abs(window.scrollY - top) > 120) window.scrollTo({ top, behavior: still() ? "auto" : "smooth" });
  }
  const filterList = () => {
    list.hidden = true;
    const q = input.value.trim(), lv = q.match(LEVEL);
    // Un nivel vertebral (L4, C5…) filtra por su zona; lo demás, por texto
    const detail = lv ? { zone: { c: "cervical", t: "toracica", l: "lumbar", s: "lumbar" }[lv[1].toLowerCase()], q: "", scroll: true } : { q, scroll: true };
    window.dispatchEvent(new CustomEvent("mc:catalog-filter", { detail }));
  };
  const paintActive = () => {
    list.querySelectorAll("[data-res]").forEach((li) => li.setAttribute("aria-selected", String(+li.dataset.res === active)));
    if (active >= 0) input.setAttribute("aria-activedescendant", `at-r${active}`); else input.removeAttribute("aria-activedescendant");
    list.querySelector(`[data-res="${active}"]`)?.scrollIntoView({ block: "nearest" });
  };
  let st;
  input.addEventListener("input", () => { clearTimeout(st); st = setTimeout(suggest, 90); });
  input.addEventListener("focus", () => { if (input.value.trim()) suggest(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); active = Math.min(active + 1, results.length - 1); paintActive(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); active = Math.max(active - 1, 0); paintActive(); }
    else if (e.key === "Enter") { e.preventDefault(); if (e.shiftKey || active < 0) filterList(); else choose(active); }
    else if (e.key === "Escape") { list.hidden = true; input.setAttribute("aria-expanded", "false"); }
  });
  list.addEventListener("mousedown", (e) => e.preventDefault());
  list.addEventListener("click", (e) => {
    const li = e.target.closest("[data-res]");
    if (li) return choose(+li.dataset.res);
    if (e.target.closest("[data-res-all]")) filterList();
  });
  document.addEventListener("click", (e) => { if (!searchBox.contains(e.target)) { list.hidden = true; input.setAttribute("aria-expanded", "false"); } });
  root.querySelector("[data-at-clear]").addEventListener("click", () => { input.value = ""; suggest(); input.focus(); });
  document.addEventListener("keydown", (e) => {
    const typing = /input|textarea|select/i.test(document.activeElement?.tagName || "");
    if (e.key === "/" && !typing && !document.querySelector("dialog[open]")) { e.preventDefault(); e.stopImmediatePropagation(); input.focus({ preventScroll: true }); input.scrollIntoView({ block: "center", behavior: still() ? "auto" : "smooth" }); }
  }, true);

  /* ---------- Arranque ---------- */
  const params = new URLSearchParams(location.search);
  const z0 = params.get("zona") === "toracolumbar" ? "toracica" : params.get("zona");
  requestAnimationFrame(() => {
    go(0, { instant: true, user: false });
    if (ZONES.some((z) => z.id === z0)) goZone(z0);
    root.classList.add("is-ready");
  });
  window.addEventListener("mc:lang", () => { const i = cur; cur = -1; pins = []; go(i, { instant: true, user: false }); });
  // Del listado al atlas: "Ver en la columna"
  window.addEventListener("mc:atlas-show", (e) => { goProduct(e.detail); stage.scrollIntoView({ block: "center", behavior: still() ? "auto" : "smooth" }); });
}

if (root) init();
