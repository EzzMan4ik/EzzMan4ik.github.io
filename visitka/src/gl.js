// Общее для всех рисованных сцен: единый ритм и сборка шейдеров без остановки страницы
export const phone = matchMedia('(pointer: coarse)').matches;
const STEP = phone ? 31 : 13; // мс между кадрами: около 30 в секунду на телефоне, около 60 на компьютере, даже если экран 144 или 280 Гц

// Такт один на всех: сцены рисуются в одном кадре, и браузер собирает экран один раз, а не под каждую отдельно
const draws = []; let last = 0;
const beat = (t) => { requestAnimationFrame(beat); if (t - last < STEP) return; last = t; for (const draw of draws) draw(t); }; requestAnimationFrame(beat);
export const pace = (draw) => { draws.push(draw); };

// Готовность спрашиваем раз в кадр: иначе браузер ждёт сборку шейдера и замирает
export async function program(gl, vs, fs) {
  const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
  gl.linkProgram(p); const side = gl.getExtension('KHR_parallel_shader_compile');
  while (side && !gl.getProgramParameter(p, side.COMPLETION_STATUS_KHR)) await new Promise(requestAnimationFrame);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(parts.map((s) => gl.getShaderInfoLog(s)).join('') || gl.getProgramInfoLog(p));
  gl.useProgram(p); return p;
}
