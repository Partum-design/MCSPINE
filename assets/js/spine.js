/* MC Spine · Columna vertebral anatómica en SVG (vista lateral)
   Cuerpos vertebrales, discos, pedículos, apófisis espinosas, sacro y cóccix con las
   curvaturas fisiológicas (lordosis cervical, cifosis torácica, lordosis lumbar).
   Cada región es un grupo seleccionable: cervical, toracica y lumbar (incluye sacro). */

const NS = "http://www.w3.org/2000/svg";
let uid = 0;

// Medidas por vértebra: w = profundidad AP del cuerpo, h = altura, d = disco inferior
function specs() {
  const out = [];
  const lerp = (a, b, t) => a + (b - a) * t;
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    out.push({ zone: "cervical", label: `C${i + 1}`, w: i === 0 ? 15 : lerp(17, 21, t), h: i === 0 ? 5.5 : lerp(7.6, 9, t), d: lerp(2.6, 3.2, t), kind: "c", i });
  }
  for (let i = 0; i < 12; i++) {
    const t = i / 11;
    out.push({ zone: "toracica", label: `T${i + 1}`, w: lerp(22, 33, t), h: lerp(10.5, 15.5, t), d: lerp(3, 4.2, t), kind: "t", i });
  }
  for (let i = 0; i < 5; i++) {
    const t = i / 4;
    out.push({ zone: "lumbar", label: `L${i + 1}`, w: lerp(35, 41, t), h: lerp(16.5, 18, t), d: lerp(6, 7.4, t), kind: "l", i });
  }
  return out;
}

// Desplazamiento posterior (+) / anterior (−) del eje a lo largo de la columna
const KEYS = [[0, 12], [3, 2], [6, 8], [10, 25], [13, 28], [17, 19], [19.5, 9], [21.5, 3], [23, 6], [24.4, 14], [26.5, 34]];
function axisX(k) {
  for (let j = 0; j < KEYS.length - 1; j++) {
    const [a, xa] = KEYS[j], [b, xb] = KEYS[j + 1];
    if (k <= b) {
      const t = (k - a) / (b - a);
      const s = t * t * (3 - 2 * t); // suavizado
      return xa + (xb - xa) * s;
    }
  }
  return KEYS[KEYS.length - 1][1];
}

const f = (n) => +n.toFixed(2);

function bodyPath(w, h) {
  const r = Math.min(2.6, h * 0.28), x0 = -w / 2, x1 = w / 2, y0 = -h / 2, y1 = h / 2;
  const waist = w * 0.05;
  return `M${f(x0 + r)} ${f(y0)}Q0 ${f(y0 + h * 0.06)} ${f(x1 - r)} ${f(y0)}Q${f(x1)} ${f(y0)} ${f(x1)} ${f(y0 + r)}` +
    `L${f(x1)} ${f(y1 - r)}Q${f(x1)} ${f(y1)} ${f(x1 - r)} ${f(y1)}Q0 ${f(y1 - h * 0.06)} ${f(x0 + r)} ${f(y1)}` +
    `Q${f(x0)} ${f(y1)} ${f(x0)} ${f(y1 - r)}Q${f(x0 + waist)} 0 ${f(x0)} ${f(y0 + r)}Q${f(x0)} ${f(y0)} ${f(x0 + r)} ${f(y0)}Z`;
}

// Arco posterior: pedículo, lámina y apófisis espinosa según la región
function archPath(v) {
  const { w, h, kind, i } = v;
  const x = w / 2 - 0.6;
  let pw, len, ang, tip, top;
  if (kind === "c") { pw = 6 + i * 0.4; len = i === 0 ? 4 : 7 + i * 0.9; ang = 0.18 + i * 0.03; tip = 3.2; top = -h * 0.42; }
  else if (kind === "t") { pw = 7.5 + i * 0.35; len = 15 + i * 0.55; ang = 0.95 - i * 0.045; tip = 2.6 + i * 0.12; top = -h * 0.44; }
  else { pw = 9.5; len = 15 + i * 0.4; ang = 0.12 + i * 0.05; tip = 7.2 - i * 0.4; top = -h * 0.4; }
  const lx = x + pw, ly = top - 0.6;
  const tx = lx + len * Math.cos(ang), ty = ly + len * Math.sin(ang);
  const bx = lx + 1.5, by = ly + h * (kind === "l" ? 0.72 : 0.62);
  return `M${f(x)} ${f(top + 1.2)}Q${f(x + pw * 0.5)} ${f(top - 1.6)} ${f(lx)} ${f(ly)}` +
    `L${f(tx)} ${f(ty)}Q${f(tx + tip * 0.6)} ${f(ty + tip * 0.5)} ${f(tx - tip * 0.25)} ${f(ty + tip)}` +
    `L${f(bx)} ${f(by)}Q${f(x + pw * 0.45)} ${f(h * 0.05)} ${f(x)} ${f(h * 0.12)}Z`;
}

const el = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
};

/**
 * Dibuja la columna en el <svg> recibido.
 * @param {SVGElement} svg
 * @param {{ attr?: string, labels?: boolean, onSelect?: (zone:string)=>void }} opts
 *   attr: atributo con el que se marca cada región (por defecto data-zone-svg)
 * @returns {{ setActive(zone:string):void }}
 */
export function drawSpine(svg, { attr = "data-zone-svg", labels = true, onSelect } = {}) {
  const id = `sp${++uid}`;
  const list = specs();
  svg.innerHTML = "";
  svg.classList.add("spine-real");

  const defs = el("defs");
  defs.innerHTML = `
    <linearGradient id="${id}-bone" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#eef1f3"/><stop offset="1" stop-color="#c9d1d6"/>
    </linearGradient>
    <linearGradient id="${id}-arch" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#e6eaed"/><stop offset="1" stop-color="#bfc8ce"/>
    </linearGradient>
    <linearGradient id="${id}-on" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#eaf2ff"/><stop offset=".5" stop-color="#9fc2f5"/><stop offset="1" stop-color="#3f7fe0"/>
    </linearGradient>
    <linearGradient id="${id}-on-arch" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#b8d2f8"/><stop offset="1" stop-color="#2f6fd6"/>
    </linearGradient>
    <linearGradient id="${id}-disc" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="#dfe9f3"/><stop offset="1" stop-color="#a9bccd"/>
    </linearGradient>
    <radialGradient id="${id}-glow"><stop offset="0" stop-color="#1f6fe5" stop-opacity=".22"/><stop offset="1" stop-color="#1f6fe5" stop-opacity="0"/></radialGradient>`;
  svg.appendChild(defs);
  svg.style.setProperty("--sp-bone", `url(#${id}-bone)`);
  svg.style.setProperty("--sp-arch", `url(#${id}-arch)`);
  svg.style.setProperty("--sp-on", `url(#${id}-on)`);
  svg.style.setProperty("--sp-on-arch", `url(#${id}-on-arch)`);
  svg.style.setProperty("--sp-disc", `url(#${id}-disc)`);

  // Posiciones: se avanza sobre la tangente del eje para que cada disco tenga su espacio real
  const ORIGIN = 46;
  const tangent = (k) => Math.atan2(axisX(k + 0.5) - axisX(k - 0.5), list[Math.min(k, list.length - 1)].h + list[Math.min(k, list.length - 1)].d);
  let px = ORIGIN + axisX(0), py = 6 + list[0].h / 2;
  const placed = list.map((v, k) => {
    if (k > 0) {
      const prev = list[k - 1];
      const phi = (tangent(k - 1) + tangent(k)) / 2;
      const dist = prev.h / 2 + prev.d + v.h / 2;
      px += dist * Math.sin(phi); py += dist * Math.cos(phi);
    }
    return { ...v, k, cx: px, cy: py, phi: tangent(k), angle: (-tangent(k) * 180) / Math.PI };
  });

  const zones = {};
  const groupFor = (z) => {
    if (!zones[z]) {
      const g = el("g", { class: "sp-zone", [attr]: z });
      zones[z] = g;
      const glow = el("ellipse", { class: "sp-glow", fill: `url(#${id}-glow)` });
      g.appendChild(glow);
      g._glow = glow;
    }
    return zones[z];
  };

  // Discos intervertebrales: unen el platillo inferior de una vértebra con el superior de la siguiente
  const corner = (v, sx, sy) => {
    const c = Math.cos(-v.phi), sn = Math.sin(-v.phi);
    return [v.cx + sx * c - sy * sn, v.cy + sx * sn + sy * c];
  };
  placed.forEach((v, k) => {
    const n = placed[k + 1];
    if (!n) return;
    const inset = 1.4;
    const a1 = corner(v, -v.w / 2 + inset, v.h / 2 - 0.6), a2 = corner(v, v.w / 2 - inset, v.h / 2 - 0.6);
    const b2 = corner(n, n.w / 2 - inset, -n.h / 2 + 0.6), b1 = corner(n, -n.w / 2 + inset, -n.h / 2 + 0.6);
    const bulge = 1.2;
    const P = (pt) => `${f(pt[0])} ${f(pt[1])}`;
    const mid = (p1, p2, dx) => [(p1[0] + p2[0]) / 2 + dx, (p1[1] + p2[1]) / 2];
    groupFor(v.zone).appendChild(el("path", { class: "sp-disc", d: `M${P(a1)}L${P(a2)}Q${P(mid(a2, b2, bulge * 0.4))} ${P(b2)}L${P(b1)}Q${P(mid(b1, a1, -bulge))} ${P(a1)}Z` }));
  });

  // Vértebras
  placed.forEach((v) => {
    const g = groupFor(v.zone);
    const vg = el("g", { class: "sp-v", style: `--i:${v.i}`, transform: `translate(${f(v.cx)} ${f(v.cy)}) rotate(${f(v.angle)})` });
    vg.appendChild(el("path", { class: "sp-arch", d: archPath(v) }));
    // Apófisis transversa / faceta (profundidad)
    vg.appendChild(el("ellipse", { class: "sp-facet", cx: f(v.w / 2 + (v.kind === "l" ? 5 : 3.6)), cy: f(-v.h * 0.12), rx: f(v.kind === "l" ? 3.4 : 2.4), ry: f(v.kind === "c" ? 1.8 : 2.6) }));
    vg.appendChild(el("path", { class: "sp-body", d: bodyPath(v.w, v.h) }));
    // Hueso cortical: línea de platillos
    vg.appendChild(el("path", { class: "sp-end", d: `M${f(-v.w / 2 + 1.6)} ${f(-v.h / 2 + 0.9)}Q0 ${f(-v.h / 2 + 1.5)} ${f(v.w / 2 - 1.6)} ${f(-v.h / 2 + 0.9)}M${f(-v.w / 2 + 1.6)} ${f(v.h / 2 - 0.9)}Q0 ${f(v.h / 2 - 1.5)} ${f(v.w / 2 - 1.6)} ${f(v.h / 2 - 0.9)}` }));
    if (v.label === "C2") vg.appendChild(el("path", { class: "sp-body", d: `M${f(-v.w * 0.18)} ${f(-v.h / 2 + 0.5)}Q${f(-v.w * 0.16)} ${f(-v.h / 2 - 6)} 0 ${f(-v.h / 2 - 6.4)}Q${f(v.w * 0.16)} ${f(-v.h / 2 - 6)} ${f(v.w * 0.18)} ${f(-v.h / 2 + 0.5)}Z` }));
    g.appendChild(vg);
  });

  // Sacro y cóccix (forman parte de la región lumbar y sacra)
  const L5 = placed[placed.length - 1];
  const sg = groupFor("lumbar");
  const tilt = 12, sc = 0.9, th = (-tilt * Math.PI) / 180;
  // El sacro se apoya bajo el platillo de L5, con el disco L5–S1 en cuña (más alto por delante)
  const l5br = corner(L5, L5.w / 2 - 1.4, L5.h / 2 - 0.6), l5bl = corner(L5, -L5.w / 2 + 1.4, L5.h / 2 - 0.6);
  const rot = (lx, ly) => [sc * (lx * Math.cos(th) - ly * Math.sin(th)), sc * (lx * Math.sin(th) + ly * Math.cos(th))];
  const tr = rot(17, 0.5);
  const sx = l5br[0] - tr[0] + 0.5, sy = l5br[1] + 3 - tr[1];
  const W = (lx, ly) => { const r = rot(lx, ly); return [sx + r[0], sy + r[1]]; };
  const s1r = W(17, 0.5), s1l = W(-17, 0.5);
  const Pt = (pt) => `${f(pt[0])} ${f(pt[1])}`;
  sg.appendChild(el("path", { class: "sp-disc", d: `M${Pt(l5bl)}L${Pt(l5br)}L${Pt(s1r)}Q${f((s1r[0] + s1l[0]) / 2)} ${f((s1r[1] + s1l[1]) / 2 + 1)} ${Pt(s1l)}Q${f((s1l[0] + l5bl[0]) / 2 - 2)} ${f((s1l[1] + l5bl[1]) / 2)} ${Pt(l5bl)}Z` }));
  const sacrum = el("g", { class: "sp-v", style: "--i:5", transform: `translate(${f(sx)} ${f(sy)}) rotate(-${tilt}) scale(${sc})` });
  sacrum.appendChild(el("path", { class: "sp-arch", d: "M19 5Q27 9 27 17Q26 26 25 33Q24 42 20 48Q18 52 16 51Z" }));
  sacrum.appendChild(el("path", { class: "sp-body", d: "M-19 1Q0 -2.5 19 1Q22 4 22 9Q24 24 21 36Q19 47 16 53Q13 57 10 53Q2 42 -6 30Q-15 17 -19 6Q-20 3 -19 1Z" }));
  sacrum.appendChild(el("path", { class: "sp-end", d: "M-14 13Q4 10 22 12M-7 25Q8 22 23 24M0 36Q11 34 22 36M7 46Q13 45 19 46" }));
  sg.appendChild(sacrum);
  const [tipX, tipY] = W(13, 55);
  const coccyx = el("g", { class: "sp-v", style: "--i:6", transform: `translate(${f(tipX)} ${f(tipY)}) rotate(100)` });
  [[1.6, 2.4], [6, 2], [9.8, 1.7], [13, 1.35]].forEach(([d, r]) => coccyx.appendChild(el("ellipse", { class: "sp-body", cx: f(d), cy: f(-d * 0.12), rx: f(r * 1.15), ry: f(r) })));
  sg.appendChild(coccyx);

  // Halo de cada región
  const bounds = {};
  placed.forEach((v) => {
    const b = (bounds[v.zone] ||= { y0: Infinity, y1: -Infinity, x: 0, n: 0 });
    b.y0 = Math.min(b.y0, v.cy - v.h / 2); b.y1 = Math.max(b.y1, v.cy + v.h / 2); b.x += v.cx; b.n++;
  });
  bounds.lumbar.y1 = tipY + 10;
  Object.entries(zones).forEach(([z, g]) => {
    const b = bounds[z];
    g._glow.setAttribute("cx", f(b.x / b.n + 10)); g._glow.setAttribute("cy", f((b.y0 + b.y1) / 2));
    g._glow.setAttribute("rx", 62); g._glow.setAttribute("ry", f((b.y1 - b.y0) / 2 + 18));
    svg.appendChild(g);
  });

  // Etiquetas de nivel
  if (labels) {
    const lg = el("g", { class: "sp-labels", "aria-hidden": "true" });
    ["C1", "C7", "T1", "T12", "L1", "L5"].forEach((name) => {
      const v = placed.find((p) => p.label === name);
      const lx = v.cx - v.w / 2 - 5;
      lg.appendChild(el("line", { x1: f(lx - 6), x2: f(lx), y1: f(v.cy), y2: f(v.cy) }));
      const t = el("text", { x: f(lx - 8), y: f(v.cy + 2.4), "text-anchor": "end" });
      t.textContent = name;
      lg.appendChild(t);
    });
    const st = el("text", { x: f(sx - 14), y: f(sy + 26), "text-anchor": "end" }); st.textContent = "S";
    lg.appendChild(st);
    svg.appendChild(lg);
  }

  const height = tipY + 22;
  svg.setAttribute("viewBox", `-14 0 150 ${f(height)}`);

  const api = {
    setActive(zone) {
      Object.entries(zones).forEach(([z, g]) => g.classList.toggle("is-active", z === zone));
    },
  };
  if (onSelect) svg.addEventListener("click", (e) => { const g = e.target.closest(`[${attr}]`); if (g) onSelect(g.getAttribute(attr)); });
  return api;
}
