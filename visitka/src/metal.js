// Имя в жидком хроме (Paper Shaders, Apache-2.0). Карта краёв букв посчитана заранее: public/img/name.png
import { ShaderMount, liquidMetalFragmentShader } from '@paper-design/shaders';

export async function metal(h1) {
  const im = new Image(); im.src = 'img/name.png'; await im.decode();
  const box = document.createElement('div'), pad = 0.16; // доли высоты карты вокруг букв
  h1.append(box);
  const fit = () => { const r = document.createRange(); r.selectNodeContents(h1.firstChild); const t = r.getBoundingClientRect(), o = h1.getBoundingClientRect(), h = t.width / (im.width / im.height); box.style.cssText = `left:${t.x - o.x}px;top:${(t.y - o.y) + (t.height - h) / 2}px;width:${t.width}px;height:${h}px`; };
  fit(); addEventListener('resize', fit);
  new ShaderMount(box, liquidMetalFragmentShader, {
    u_image: im, u_isImage: true, u_colorBack: [0, 0, 0, 0], u_colorTint: [1, 1, 1, 1], u_repetition: 3, u_shiftRed: 0.25, u_shiftBlue: 0.25, u_contour: 0.5, u_softness: 0.25, u_distortion: 0.12, u_angle: 70, u_shape: 0,
    u_fit: 1, u_scale: 1, u_rotation: 0, u_originX: 0.5, u_originY: 0.5, u_offsetX: 0, u_offsetY: 0, u_worldWidth: 0, u_worldHeight: 0,
  }, undefined, 0.7, 0, 1, 900000, ['u_image']);
  h1.classList.add('is-live');
}
