// Чиби: одна картинка на гибкой сетке (WebGL). Сетку гнёт вершинный шейдер, поэтому нет швов между частями.
// Все координаты в пикселях img/chibi.webp (944×1488).
const TW = 944, TH = 1488, FACE = [228, 450, 512, 256];
const VS = `#version 300 es
precision highp float; precision highp int; layout(location=0) in vec2 p; out vec2 uv;
uniform vec4 view; uniform vec2 look, off, legs, lift; uniform float t, head, hair, breath, scratch, tilt, side, sq; uniform int part;
vec2 rot(vec2 q, vec2 c, float a) { float s = sin(a), k = cos(a); q -= c; return c + vec2(k*q.x - s*q.y, s*q.x + k*q.y); }
void main() {
  uv = p; vec2 q = p;
  if (part < 2) { float w = smoothstep(1085., 1240., p.y); vec2 c = vec2(part == 0 ? 405. : 545., 1075.);
    q = rot(q, c, (part == 0 ? legs.x : legs.y) * w); q.y -= (part == 0 ? lift.x : lift.y) * smoothstep(1090., 1330., p.y); }
  q += look * vec2(11., 7.) * exp(-dot(p - vec2(480., 520.), p - vec2(480., 520.)) / 32000.);
  float hw = smoothstep(130., 350., length(p - vec2(470., 420.))) * smoothstep(760., 640., p.y);
  q += hw * vec2(hair * 22. + sin(t*1.7 + p.y*.012 + p.x*.005) * 4., sin(t*1.3 + p.x*.01) * 3. + abs(hair) * 5.);
  q += scratch * exp(-dot(p - vec2(275., 640.), p - vec2(275., 640.)) / 9000.) * vec2(sin(t*15.) * 10., cos(t*15.) * 6.);
  q = rot(q, vec2(530., 735.), head * smoothstep(810., 690., p.y));
  q.y -= breath * 6. * smoothstep(1050., 760., p.y);
  q = rot(q, vec2(480., 1462.), tilt); q -= vec2(472., 1462.); q *= vec2(side * (2. - sq), sq); q += vec2(472., 1462.);
  vec2 g = (q - view.xy) / view.zw; gl_Position = vec4(g.x*2. - 1. + off.x, 1. - g.y*2. + off.y, 0., 1.);
}`;
const FS = `#version 300 es
precision highp float; precision highp int; in vec2 uv; out vec4 o; uniform sampler2D tex, faces; uniform int part, face; uniform float solid;
float cut(float y) { return y < 1178. ? mix(448., 464., (y-1132.)/46.) : y < 1328. ? mix(464., 486., (y-1178.)/150.) : mix(486., 534., (y-1328.)/140.); }
void main() {
  float d = uv.x - cut(uv.y), k = part == 0 ? smoothstep(3., 1., d) : part == 1 ? smoothstep(-3., -1., d) : 1.;
  if (part < 2 ? uv.y < 1080. : uv.y > 1092.) discard;
  vec4 c = texture(tex, uv / vec2(${TW}., ${TH}.));
  vec2 f = (uv - vec2(${FACE[0]}., ${FACE[1]}.)) / vec2(${FACE[2]}., ${FACE[3]}.);
  if (face > 0 && f.x > .02 && f.x < .98 && f.y > .02 && f.y < .98) c.rgb = texture(faces, vec2(f.x, (f.y + float(face - 1)) * .5)).rgb * c.a;
  o = mix(c, vec4(smoothstep(.2, .8, c.a)), solid) * k;
}`;
const load = async (u) => createImageBitmap(await (await fetch(u)).blob(), { premultiplyAlpha: 'premultiply' });
let art; // картинки грузятся один раз на всех чиби
const lerp = (a, b, t) => a + (b - a) * t, D = Math.PI / 180;
const REST = { ll: 0, rl: 0, lu: 0, ru: 0, h: 0, tilt: 0, y: 0, sq: 1, scr: 0 };

export class Chibi {
  // bust: крупный портрет для пропуска; outline: белая обводка-наклейка, чтобы чёрные брюки не терялись на тёмном фоне
  constructor(host, { bust = false, outline = 0 } = {}) {
    host.insertAdjacentHTML('afterbegin', '<div class="chibi"><img src="img/chibi.webp" width="944" height="1488" alt=""><canvas></canvas></div>');
    this.el = host.querySelector('.chibi'); this.cv = this.el.querySelector('canvas'); this.bust = bust; this.outline = outline; this.el.classList.toggle('is-bust', bust);
    this.now = { ...REST }; this.look = [0, 0]; this.lookNow = [0, 0]; this.pose = 'idle'; this.t0 = 0; this.phase = 0; this.side = this.dir = bust ? 1 : -1; this.hair = this.hv = 0; this.last = 0; this.next = 5000;
    this.ready = this.init().catch((e) => { console.warn("Чиби без анимации:", e.message); this.gl = null; }); // без WebGL остаётся обычная картинка
    new ResizeObserver(() => { this.fit(); this.draw(this.time || 0); }).observe(this.el);
    this.blink();
  }
  async init() {
    const gl = this.cv.getContext('webgl2', { antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' }); if (!gl) return;
    const imgs = await (art ||= Promise.all([load('img/chibi.webp'), load('img/faces.webp')]));
    const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(k); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); gl.useProgram(p);
    this.u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; this.u[n] = gl.getUniformLocation(p, n); }
    const NX = 26, NY = 42, v = [], ix = []; for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) v.push((x / NX) * TW, (y / NY) * TH);
    for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const a = y * (NX + 1) + x, b = a + NX + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    const row = NX * 6, cutRow = Math.floor((1080 / TH) * NY); this.range = [[(NY - cutRow) * row, cutRow * row * 2], [(NY - cutRow) * row, cutRow * row * 2], [(cutRow + 1) * row, 0]];
    imgs.forEach((im, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 3); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, w, gl.CLAMP_TO_EDGE); });
    gl.uniform1i(this.u.tex, 0); gl.uniform1i(this.u.faces, 1); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);
    this.cv.addEventListener('webglcontextlost', () => { this.gl = null; this.el.classList.remove('is-live'); });
    this.gl = gl; this.fit(); this.draw(0); this.el.classList.add('is-live');
  }
  fit() {
    const w = this.el.clientWidth, h = this.el.clientHeight, r = Math.min(devicePixelRatio || 1, 2.5); if (!w || !h) return;
    this.r = r; this.cv.width = Math.round(w * r); this.cv.height = Math.round(h * r);
    this.view = this.bust ? [-2, -34, 948, (948 * h) / w] : [-98, -70, 1140, (1140 * h) / w];
  }
  blink() { clearTimeout(this.bt); this.bt = setTimeout(() => { this.shut = true; setTimeout(() => { this.shut = false; }, 140); this.blink(); }, 2000 + Math.random() * 3400); }
  play(pose, ms) { this.pose = pose; this.t0 = performance.now(); clearTimeout(this.pt); if (ms) this.pt = setTimeout(() => this.play('idle'), ms); }
  // t в мс, dt в секундах, walk: скорость ходьбы -1..1
  tick(t, dt, walk = 0) {
    this.time = t; const g = { ...REST }, s = (t - this.t0) / 1000, w = Math.min(1, Math.abs(walk));
    g.h = Math.sin(t / 1500) * 1.4 * D;
    if (this.pose === 'idle' && t > this.next && w < 0.03) { this.play('scratch', 1300); this.next = t + 7000 + Math.random() * 5000; }
    if (this.pose === 'scratch') { g.scr = 1; g.h = -4 * D; }
    if (this.pose === 'wave') { g.h = Math.sin(s * 6) * 5 * D; g.y = Math.abs(Math.sin(s * 6)) * 34; g.scr = 0.7; }
    if (this.pose === 'jump') { const u = Math.min(1, s / 0.62); g.y = Math.sin(u * Math.PI) * 330; g.ll = 17 * D; g.rl = -17 * D; g.lu = g.ru = 34 * Math.sin(u * Math.PI); g.sq = u < 0.12 || u > 0.9 ? 0.9 : 1.05; }
    if (w > 0.03) { const a = Math.sin(this.phase), b = Math.cos(this.phase); this.dir = walk > 0 ? -1 : 1; g.ll = a * 16 * D * w; g.rl = -a * 16 * D * w; g.lu = Math.max(0, b) * 34 * w; g.ru = Math.max(0, -b) * 34 * w; g.y = Math.abs(b) * 20 * w; g.tilt = (-3.5 + a * 2) * D * w; g.h = (-2 - a * 2) * D; }
    const k = 1 - Math.exp(-dt * (this.pose === 'jump' ? 30 : w > 0.03 ? 24 : 12)), n = this.now, y0 = n.y; for (const i in g) n[i] = lerp(n[i], g[i], k);
    this.side = lerp(this.side, this.dir, 1 - Math.exp(-dt * 13)); this.lookNow = this.lookNow.map((v, i) => lerp(v, this.look[i], 1 - Math.exp(-dt * 8)));
    const push = (n.tilt + n.h - this.last) * 26 + (n.y - y0) * 0.012; this.last = n.tilt + n.h; // волосы на пружине: отстают от головы
    this.hv += (-this.hair * 120 - this.hv * 8) * dt - push; this.hair = Math.max(-1.6, Math.min(1.6, this.hair + this.hv * dt)); this.draw(t);
  }
  draw(t) {
    const { gl, u, now: n } = this; if (!gl || !this.view) return;
    const happy = this.pose === 'wave' || this.pose === 'jump', s = t / 1000, m = this.side < 0 ? -1 : 1;
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(u.view, ...this.view); gl.uniform2f(u.look, this.lookNow[0] * m, this.lookNow[1]); gl.uniform2f(u.legs, n.ll, n.rl); gl.uniform2f(u.lift, n.lu, n.ru);
    for (const [k, v] of [['t', s % 1000], ['head', n.h], ['hair', this.hair * 0.5], ['breath', Math.sin(s * 1.9)], ['scratch', n.scr], ['tilt', n.tilt], ['side', Math.abs(this.side) < 0.06 ? 0.06 * m : this.side], ['sq', n.sq]]) gl.uniform1f(u[k], v);
    gl.uniform1i(u.face, happy ? 2 : this.shut ? 1 : 0);
    const pass = (solid, x, y) => { gl.uniform1f(u.solid, solid); gl.uniform2f(u.off, x, y); for (let p = 0; p < 3; p++) { gl.uniform1i(u.part, p); gl.drawElements(gl.TRIANGLES, this.range[p][0], gl.UNSIGNED_SHORT, this.range[p][1]); } };
    if (this.outline) { const ox = (2 * this.outline * this.r) / this.cv.width, oy = (2 * this.outline * this.r) / this.cv.height; for (let i = 0; i < 8; i++) pass(1, Math.cos((i * Math.PI) / 4) * ox, Math.sin((i * Math.PI) / 4) * oy); }
    pass(0, 0, 0);
    if (!this.bust) this.cv.style.transform = `translateY(${((-n.y / this.view[2]) * this.el.clientWidth).toFixed(1)}px)`;
  }
}
