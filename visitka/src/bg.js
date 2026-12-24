// Живой фон: готовая картинка 2K/4K, шейдер медленно двигает облака, звёзды мерцают.
// Дорогая часть (сами облака) нарисована заранее, поэтому на телефоне это 1-2 чтения картинки на пиксель.
const FS = `#version 300 es
precision highp float; uniform sampler2D A; uniform vec2 R, I, P; uniform float T, S, F, K, Z; out vec4 o;
float h(vec2 p) { p = fract(p*vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y)*p.x*43.); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
void main() {
  vec2 q = vec2(gl_FragCoord.x, R.y - gl_FragCoord.y) / R; float ra = R.x/R.y, ia = I.x/I.y;
  vec2 k = ra > ia ? vec2(1., ia/ra) : vec2(ra/ia, 1.); k *= .93; vec2 uv = .5 + (q - .5)*k + P*.012 + vec2(0., (S - .5)*.05);
  // ближние облака плывут сильнее дальних, края медленно клубятся. Один отсчёт картинки, поэтому она остаётся чёткой
  float d = smoothstep(0., 1., (uv.y - Z)/(1. - Z)), e = smoothstep(-.01, .08, uv.y - Z);
  vec2 v = vec2(sin(T*.085)*(.006 + .030*d), sin(T*.11 + 1.)*.006*d);
  v += (vec2(n(uv*vec2(9., 14.) + vec2(T*.10, 0.)), n(uv*vec2(9., 14.) + vec2(5., T*.09))) - .5) * (.004 + .016*d);
  vec3 c = texture(A, uv + v*e).rgb;
  if (uv.y < Z) { // небо: мерцают звёзды, иногда пролетает метеор
    vec3 s = max(c - textureLod(A, uv, 3.5).rgb, 0.); c += s*(sin(T*2.1 + h(floor(uv*I/7.))*40.)*.85)*K;
    float m = floor(T/11.), a = fract(T/11.)*11.; if (a < 1.3 && K > .5) { vec2 st = vec2(.15 + .6*h(vec2(m, 3.)), .04 + .16*h(vec2(m, 8.))), dir = normalize(vec2(.9, .34)); vec2 g = (uv - st)*vec2(I.x/I.y, 1.); float l = dot(g, dir), w = abs(dot(g, vec2(-dir.y, dir.x))), hd = a*.62; c += vec3(1., .97, .9)*smoothstep(.0016, 0., w)*smoothstep(hd - .20, hd, l)*step(l, hd)*sin(a/1.3*3.1416)*smoothstep(Z, Z - .15, uv.y); }
  }
  o = vec4(c*F, 1.);
}`;
// мерцание звёзд, линия горизонта на широкой и на вертикальной картинке
const SKY = { night: [1, 0.535, 0.565], milky: [1, 0.88, 0.93], blood: [1, 0.535, 0.57], predawn: [0.8, 0.485, 0.525], dawn: [0, 0.535, 0.575] };

export function startBg(canvas, still) {
  const tall = () => innerWidth / innerHeight < 0.8, phone = matchMedia('(pointer: coarse)').matches;
  const file = (k) => `bg/${k}-${tall() ? 'm' : innerWidth * devicePixelRatio > 2700 ? '4k' : '2k'}.webp`;
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, powerPreference: 'low-power' });
  if (!gl) return { set() {}, move() {}, info: () => ({}) }; // остаётся та же картинка из CSS
  const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}'], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
  gl.linkProgram(p); gl.useProgram(p); const u = Object.fromEntries('R I P T S F K Z'.split(' ').map((k) => [k, gl.getUniformLocation(p, k)]));
  let cur, tex, dim = [1, 1], q = 1, avg = 16, n = 0, slow = 0, prev = 0, last = 0, S = 0, P = [0, 0], aim = [0, 0], want = '', lost = false;
  const size = () => { const r = Math.min(devicePixelRatio || 1, 2) * q, w = Math.round(innerWidth * r), h = Math.round(canvas.clientHeight * r); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } };
  const load = async (k) => {
    const f = file(k); if (f === want) return; want = f;
    const im = await createImageBitmap(await (await fetch(f)).blob()); if (want !== f) return;
    if (tex) gl.deleteTexture(tex); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT], [gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
    dim = [im.width, im.height]; im.close(); cur = k; size(); draw(performance.now()); canvas.classList.add('is-on');
  };
  const draw = (t) => { if (!tex || lost) return; gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(u.R, canvas.width, canvas.height); gl.uniform2f(u.I, ...dim); gl.uniform2f(u.P, ...P); gl.uniform1f(u.T, still ? 8 : (t / 1000) % 3600); gl.uniform1f(u.S, S); gl.uniform1f(u.F, 1); gl.uniform1f(u.K, SKY[cur][0]); gl.uniform1f(u.Z, SKY[cur][dim[0] > dim[1] ? 1 : 2]); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const step = phone ? 31 : 15; // на телефоне фон рисуется 30 раз в секунду, прокрутка остаётся полной
  const loop = (t) => {
    requestAnimationFrame(loop); const gap = t - prev; prev = t; if (gap > 0 && gap < 200) avg += (gap - avg) * 0.05;
    if (++n % 60 === 0) { slow = avg > 24 ? slow + 1 : 0; if (slow > 1 && q > 0.5) { q *= 0.8; slow = 0; size(); } }
    if (t - last < step || canvas.dataset.off) return; last = t; P = P.map((v, i) => v + (aim[i] - v) * 0.05); draw(t);
  };
  canvas.addEventListener('webglcontextlost', () => { lost = true; canvas.classList.remove('is-on'); });
  addEventListener('resize', () => { size(); if (cur) load(cur); if (still) draw(0); });
  if (!phone && !still) addEventListener('pointermove', (e) => { aim = [e.clientX / innerWidth - 0.5, e.clientY / innerHeight - 0.5]; }, { passive: true });
  if (!still) requestAnimationFrame(loop);
  return { set: (k) => load(k).catch((e) => console.warn('Фон не загрузился:', e.message)), move: (v) => { if (Math.abs(v - S) > 1e-4) { S = v; if (still) draw(0); } }, info: () => ({ avg: +avg.toFixed(1), q, w: canvas.width, h: canvas.height, src: want }) };
}
