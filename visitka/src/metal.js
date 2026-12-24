// Имя в жидком хроме (шейдер Paper Shaders, Apache-2.0). Карта краёв букв посчитана заранее: public/img/name.png
import { liquidMetalFragmentShader } from '@paper-design/shaders';
import { pace, program } from './gl.js';

const VS = `#version 300 es
precision highp float; out vec2 v_objectUV, v_responsiveUV, v_responsiveBoxGivenSize, v_imageUV; uniform vec2 u_resolution;
void main() { vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(p, 0., 1.); v_objectUV = v_responsiveUV = p * .5; v_responsiveBoxGivenSize = u_resolution; v_imageUV = vec2(.5 + p.x * .5, .5 - p.y * .5); }`;
// у нас всегда картинка: ветки для других фигур выкидывает сборщик шейдера
const FS = liquidMetalFragmentShader.replace('precision mediump float', 'precision highp float').replace('uniform bool u_isImage;', 'const bool u_isImage = true;');
const LOOK = { u_colorBack: [0, 0, 0, 0], u_colorTint: [1, 1, 1, 1], u_repetition: 3, u_shiftRed: 0.25, u_shiftBlue: 0.25, u_contour: 0.5, u_softness: 0.25, u_distortion: 0.12, u_angle: 70, u_shape: 0 };

export async function metal(h1) {
  const box = document.createElement('div'), cv = box.appendChild(document.createElement('canvas')), gl = cv.getContext('webgl2', { antialias: false, depth: false }); if (!gl) return;
  const im = new Image(); im.src = 'img/name.png'; const [p] = await Promise.all([program(gl, VS, FS), im.decode()]), at = (k) => gl.getUniformLocation(p, k), time = at('u_time');
  for (const [k, v] of Object.entries(LOOK)) { if (v.length) gl.uniform4fv(at(k), v); else gl.uniform1f(at(k), v); }
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  h1.append(box);
  const draw = (t) => { gl.uniform1f(time, (t / 1000) * 0.7); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const fit = () => {
    const r = document.createRange(); r.selectNodeContents(h1.firstChild); const t = r.getBoundingClientRect(), o = h1.getBoundingClientRect(), w = t.width, h = w / (im.width / im.height); box.style.cssText = `left:${t.x - o.x}px;top:${(t.y - o.y) + (t.height - h) / 2}px;width:${w}px;height:${h}px`;
    const k = Math.min(Math.max(1, devicePixelRatio), Math.sqrt(900000 / (w * h))); cv.width = Math.round(w * k); cv.height = Math.round(h * k); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(at('u_resolution'), cv.width, cv.height); draw(performance.now());
  };
  fit(); addEventListener('resize', fit); pace((t) => { if (scrollY < innerHeight) draw(t); }); // имя видно только на первом экране
  h1.classList.add('is-live');
}
