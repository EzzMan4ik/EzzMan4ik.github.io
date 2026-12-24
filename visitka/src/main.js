import { startBg } from './bg.js';
import { Badge } from './badge.js';
import { Chibi } from './chibi.js';
import { pace } from './gl.js';
import { glass } from './glass.js';

const $ = (s) => document.querySelector(s), root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const bg = startBg($('#bg'), still); bg.set(root.dataset.bg); glass($('.bar'));
const badge = $('.zone') && new Badge($('.zone'), still), btn = $('.hero-chibi'), say = $('.say'), bar = $('.track i'), cards = [...document.querySelectorAll('.card')];
cards.forEach((c) => { c.shade = c.appendChild(document.createElement('i')); c.shade.className = 'shade'; });
const hero = new Chibi(btn, { outline: 1.6 }), photo = badge && new Chibi($('.photo'), { bust: true });
const warn = (e) => console.warn(e);
if ($('.reels')) import('./reels.js').then((m) => m.reels($('.reels'))).catch(warn);
if ($('.chrome') && !still) document.fonts.ready.then(() => import('./metal.js')).then((m) => m.metal($('.chrome'))).catch(warn);
if ($('#stage')) import('./arsenal.jsx').then((m) => m.arsenal($('#stage'), still)).catch(warn);

if ($('.vault')) {
  let moved = 0; addEventListener('scroll', () => { moved = performance.now(); }, { passive: true });
  const play = import('./cubes.jsx').then((m) => m.cubes($('#cubes'), still)); play.catch(warn);
  // стекло готовится до полусекунды: ждём, пока страницу не листают. До этого работают плоские кнопки
  const calm = (glass) => (performance.now() - moved < 400 ? setTimeout(calm, 200, glass) : glass());
  import('./arch.jsx').then((m) => m.arch($('.vault'), still)).then(() => play).then((glass) => setTimeout(calm, 2200, glass), (e) => { warn(e); $('.vault').classList.add('is-flat'); });
}

let sayT; const speak = (t) => { if (W < 861 && scrollY < 40) return; say.textContent = t; btn.classList.add('is-say'); clearTimeout(sayT); sayT = setTimeout(() => btn.classList.remove('is-say'), 2600); };
const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; speak(e.target.dataset.say); if ('wave' in e.target.dataset) hero.play('wave', 2800); }), { rootMargin: '-55% 0px -44% 0px' });
document.querySelectorAll('[data-say]').forEach((e) => io.observe(e));
btn.addEventListener('click', () => { hero.play('jump', 640); speak('Ладно, один раз'); });
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; for (const c of photo ? [hero, photo] : [hero]) { const r = c.el.getBoundingClientRect(); c.look = [Math.max(-1, Math.min(1, (e.clientX - r.x - r.width / 2) / 420)), Math.max(-1, Math.min(1, (e.clientY - r.y - r.height / 3) / 420))]; } }, { passive: true });

// Размеры читаем только при изменении окна, а не в каждом кадре: так прокрутка не дёргается
let W, H, max, zone, tops, room, cw, sayW; const measure = () => { W = innerWidth; H = innerHeight; max = Math.max(1, root.scrollHeight - innerHeight); zone = badge ? badge.z.getBoundingClientRect().top + scrollY : 0; cw = btn.offsetWidth; sayW = W < 861 ? 150 : 220; room = W - cw - 24; tops = cards.map((c) => c.parentElement.offsetTop + c.offsetTop); };
const flow = () => { cards.forEach((c) => { c.style.position = 'static'; }); measure(); cards.forEach((c) => { c.style.position = ''; }); };
new ResizeObserver(flow).observe(document.body); addEventListener('resize', flow); flow();

let x = null, last = performance.now(), walk = 0, near = false, drawn = 0;
const frame = (t) => {
  const dt = Math.max(0, Math.min(0.05, (t - last) / 1000)), y = scrollY, k = Math.min(1, Math.max(0, y / max)), target = 12 + k * room; last = t;
  if (x === null) x = target;
  const step = (target - x) * (1 - Math.exp(-dt * 7)), v = step / (dt || 1); x += step;
  hero.phase += Math.max(-dt * 13, Math.min(dt * 13, (step / cw) * 15)); // шаг привязан к пройденному пути, ноги не скользят
  walk = Math.abs(v) > 12 ? Math.max(-1, Math.min(1, v / 55)) : 0;
  near = badge && Math.abs(y - zone) < H; if (near) badge.tick(dt); // бейдж считается, только когда виден
  btn.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; btn.classList.toggle('is-flip', x + cw + sayW > W);
  bar.style.transform = `scaleX(${((x + cw / 2) / W).toFixed(4)})`; bg.move(k);
  if (!still) cards.forEach((c, i) => { if (i === cards.length - 1) return; const u = Math.max(0, Math.min(1, (y - tops[i + 1] + H) / H)); if (c.u !== u) { c.u = u; c.style.transform = `scale(${(1 - u * 0.07).toFixed(4)})`; c.shade.style.opacity = (u * 0.55).toFixed(3); } });
  requestAnimationFrame(frame);
};
requestAnimationFrame(frame);
// едет чиби на полной частоте, а перерисовывается в общем такте
if (!still) pace((t) => { const dt = Math.min(0.05, (t - drawn) / 1000); drawn = t; hero.tick(t, dt, walk); if (near) photo.tick(t, dt); });
window.__info = () => ({ ...bg.info?.(), x, badge: badge?.awake });
