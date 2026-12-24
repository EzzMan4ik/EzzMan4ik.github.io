// Арка из книг с сайта LawLearner: сборка, облёт камеры по прокрутке, жидкий хром и живое небо.
// Формулы неба: public/licenses-shaders.txt
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { pace } from './gl.js';
import { Studio, canvas, texture, lite } from './studio.jsx';

const { damp, clamp, lerp, degToRad } = THREE.MathUtils;
// Порядок книг слева направо, седьмой из тринадцати стоит замковый камень
const BOOKS = [['Международное\nчастное право', '#7c2a2c'], ['Предпринимательское\nправо', '#9c3022'], ['Трудовое\nправо', '#b84a1d'], ['Жилищное\nправо', '#b9621f'], ['Семейное\nправо', '#b07a1c'], ['Гражданское\nправо', '#b0473f'], null, ['Административное\nправо', '#25766d'], ['Уголовное\nправо', '#1b6478'], ['Налоговое\nправо', '#2a6296'], ['Гражданский\nпроцесс', '#2f4d92'], ['Уголовный\nпроцесс', '#333c80'], ['Международное\nпубличное право', '#2c2a5e']];
const BASE = '#5b4650', FOIL = '#fbeccb', KEY = 6, R_MID = 2.75, SPRING = 1.66, LEG_X = 2.75, FOV = 28;
const LAMPS = [
  { power: 3.4, color: '#ffd9bd', at: [-6, 2, 3], size: [3, 9], to: [0, 2, 0] }, { power: 2.8, color: '#a9c8ff', at: [6, 2, 2], size: [3, 9], to: [0, 2, 0] },
  { power: 4.5, color: '#ffffff', at: [0, 8, 2], size: [7, 2] }, { power: 4, color: '#ffffff', at: [1.8, 1, 9], size: [1.4, 9], to: [0, 1, 0] },
  { power: 0.02, color: '#1b1620', at: [-1.2, 1, 8], size: [1.5, 9], to: [0, 1, 0] }, { power: 0.6, color: '#e9b79c', at: [0, -5, 4], size: [14, 5] },
];

/* ---------- материалы ---------- */
const flat = (c, color) => { const t = texture(c, color); t.flipY = false; return t; }; // так развёрнуты UV в glTF
function cloth() {
  const [c, g] = canvas(256, 256); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 2) { g.fillStyle = `rgba(255,255,255,${0.1 + Math.random() * 0.25})`; g.fillRect(i, 0, 1, 256); g.fillStyle = `rgba(0,0,0,${0.1 + Math.random() * 0.25})`; g.fillRect(0, i, 256, 1); }
  const t = flat(c, false); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 9); return t;
}
function pages() { const [c, g] = canvas(512, 8); g.fillStyle = '#efe6d2'; g.fillRect(0, 0, 512, 8); for (let x = 0; x < 512; x += 2) { g.fillStyle = `rgba(110,84,60,${Math.random() * 0.34})`; g.fillRect(x, 0, 1, 8); } return flat(c, true); }
// Корешок с фольгой: цвет и карта металла (в glTF зелёный канал шероховатость, синий металл)
function spine(text, color, flip, ratio) {
  const h = lite ? 640 : 1024, w = Math.round(h * ratio), [cc, cg] = canvas(w, h), [mc, mg] = canvas(w / 2, h / 2); mg.scale(0.5, 0.5);
  cg.fillStyle = color; cg.fillRect(0, 0, w, h);
  const wear = cg.createLinearGradient(0, 0, w, 0); for (const [p, v] of [[0, 'rgba(0,0,0,.28)'], [0.2, 'rgba(255,255,255,.05)'], [0.8, 'rgba(255,255,255,.05)'], [1, 'rgba(0,0,0,.28)']]) wear.addColorStop(p, v);
  cg.fillStyle = wear; cg.fillRect(0, 0, w, h); mg.fillStyle = 'rgb(0,176,0)'; mg.fillRect(0, 0, w, h);
  for (const [g, ink] of [[cg, FOIL], [mg, 'rgb(0,96,90)']]) {
    g.fillStyle = ink; for (const y of [0.045, 0.108, 0.198, 0.802, 0.892, 0.958]) g.fillRect(0, y * h, w, h * 0.0035);
    g.save(); g.translate(w / 2, h / 2); g.rotate(flip ? Math.PI / 2 : -Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle';
    const rows = text.split('\n'), face = (s) => `${s}px Forum, Georgia, serif`; let s = h * 0.13; g.font = face(s);
    s = Math.min(s * Math.min(1, (h * 0.56) / Math.max(...rows.map((r) => g.measureText(r).width), 1)), (w * 0.62) / rows.length); g.font = face(s);
    rows.forEach((r, i) => g.fillText(r, 0, (i - (rows.length - 1) / 2) * s * 1.08)); g.restore();
  }
  return [flat(cc, true), flat(mc, false)];
}
// Поверхность стоит на месте, а нормали плывут: отражения перетекают, как по капле ртути
function chrome() {
  const time = { value: 0 }, material = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 1, roughness: 0.07, envMapIntensity: 1.25, iridescence: 0.35, iridescenceIOR: 1.6, iridescenceThicknessMinimum: 180, iridescenceThicknessMaximum: 420 });
  material.onBeforeCompile = (s) => {
    s.uniforms.uTime = time;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLocal; uniform float uTime;
      float liquid(vec3 p) { float t = uTime * 0.22; vec3 q = p * 1.6 + vec3(0.0, t, t * 0.6); q += 0.55 * sin(q.yzx * 1.7 + t); q += 0.35 * sin(q.zxy * 2.9 - t * 1.3); return sin(q.x + q.y * 1.3) * 0.6 + sin(q.y * 2.1 - q.z) * 0.4; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float e = 0.02, h = liquid(vLocal); vec3 grad = vec3(liquid(vLocal + vec3(e, 0.0, 0.0)) - h, liquid(vLocal + vec3(0.0, e, 0.0)) - h, liquid(vLocal + vec3(0.0, 0.0, e)) - h) / e;
        vec3 g = (viewMatrix * vec4(grad, 0.0)).xyz; normal = normalize(normal - (g - dot(g, normal) * normal) * 0.23); }`);
  };
  return { material, time };
}

/* ---------- небо ---------- */
const SKY_V = `uniform float uTime; varying vec3 vPos;
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; } vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); } vec4 norm(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
float cnoise(vec3 P) {
  vec3 Pi0 = mod289(floor(P)), Pi1 = mod289(floor(P) + 1.0), Pf0 = fract(P), Pf1 = Pf0 - 1.0;
  vec4 ixy = permute(permute(vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x)) + vec4(Pi0.yy, Pi1.yy)), ixy0 = permute(ixy + Pi0.z), ixy1 = permute(ixy + Pi1.z);
  vec4 gx0 = ixy0 / 7.0, gx1 = ixy1 / 7.0, gy0 = fract(floor(gx0) / 7.0) - 0.5, gy1 = fract(floor(gx1) / 7.0) - 0.5; gx0 = fract(gx0); gx1 = fract(gx1);
  vec4 gz0 = 0.5 - abs(gx0) - abs(gy0), gz1 = 0.5 - abs(gx1) - abs(gy1), sz0 = step(gz0, vec4(0.0)), sz1 = step(gz1, vec4(0.0));
  gx0 -= sz0 * (step(0.0, gx0) - 0.5); gy0 -= sz0 * (step(0.0, gy0) - 0.5); gx1 -= sz1 * (step(0.0, gx1) - 0.5); gy1 -= sz1 * (step(0.0, gy1) - 0.5);
  vec3 g000 = vec3(gx0.x, gy0.x, gz0.x), g100 = vec3(gx0.y, gy0.y, gz0.y), g010 = vec3(gx0.z, gy0.z, gz0.z), g110 = vec3(gx0.w, gy0.w, gz0.w), g001 = vec3(gx1.x, gy1.x, gz1.x), g101 = vec3(gx1.y, gy1.y, gz1.y), g011 = vec3(gx1.z, gy1.z, gz1.z), g111 = vec3(gx1.w, gy1.w, gz1.w);
  vec4 n0 = norm(vec4(dot(g000, g000), dot(g010, g010), dot(g100, g100), dot(g110, g110))), n1 = norm(vec4(dot(g001, g001), dot(g011, g011), dot(g101, g101), dot(g111, g111)));
  vec4 a = vec4(dot(g000 * n0.x, Pf0), dot(g100 * n0.z, vec3(Pf1.x, Pf0.yz)), dot(g010 * n0.y, vec3(Pf0.x, Pf1.y, Pf0.z)), dot(g110 * n0.w, vec3(Pf1.xy, Pf0.z)));
  vec4 b = vec4(dot(g001 * n1.x, vec3(Pf0.xy, Pf1.z)), dot(g101 * n1.z, vec3(Pf1.x, Pf0.y, Pf1.z)), dot(g011 * n1.y, vec3(Pf0.x, Pf1.yz)), dot(g111 * n1.w, Pf1));
  vec3 f = Pf0 * Pf0 * Pf0 * (Pf0 * (Pf0 * 6.0 - 15.0) + 10.0); vec4 z = mix(a, b, f.z); vec2 yz = mix(z.xy, z.zw, f.y); return 2.2 * mix(yz.x, yz.y, f.x);
}
void main() { vPos = position + normal * 1.2 * cnoise(0.473 * position + uTime * 0.12); gl_Position = projectionMatrix * modelViewMatrix * vec4(vPos, 1.0); }`;
const SKY_F = 'uniform vec3 a, b, c; varying vec3 vPos; void main() { gl_FragColor = vec4(mix(mix(a, b, smoothstep(-3.0, 3.0, vPos.x)), c, vPos.z) * 0.92, 1.0); }';
const raw = (hex) => ({ value: new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace) });

// Небо и арка рисуются одним холстом: сначала небо, поверх него сцена
function Sky({ still }) {
  const sky = useMemo(() => {
    const cam = new THREE.PerspectiveCamera(45, 1, 0.1, 100); cam.position.setFromSphericalCoords(2.6, degToRad(95), Math.PI); cam.lookAt(0, 0, 0);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(10, 10, 96, 96), new THREE.ShaderMaterial({ vertexShader: SKY_V, fragmentShader: SKY_F, side: THREE.DoubleSide, depthWrite: false, depthTest: false, uniforms: { uTime: { value: 6 }, a: raw('#f7bd9f'), b: raw('#fbeae0'), c: raw('#9dbbea') } }));
    mesh.rotation.set(0, degToRad(10), degToRad(235)); mesh.frustumCulled = false; return { cam, mesh };
  }, []);
  useFrame(({ gl, scene, camera, size, clock }) => {
    const { cam, mesh } = sky, a = size.width / size.height; if (cam.aspect !== a) { cam.aspect = a; cam.updateProjectionMatrix(); }
    if (!still) mesh.material.uniforms.uTime.value = 6 + clock.elapsedTime;
    gl.autoClear = false; gl.clear(); gl.render(mesh, cam); gl.render(scene, camera);
  }, 1);
  return null;
}

/* ---------- камера: четыре точки, между ними ведёт прокрутка ---------- */
const K = 2 * Math.tan(degToRad(FOV / 2)), fit = (w, h, a) => Math.max(h / K, w / (K * a));
const band = (w, h, top, bottom, turn) => { const s = Math.min((w - 12) / 7.9, (bottom - top) / 6.4), d = h / (s * K), y = 2.95 + ((top + bottom) / 2 - h / 2) / s; return [turn * d, y, d, 0, y, 0]; };
const poses = (w, h) => {
  const a = w / h; if (a <= 0.85) { const [f, l, r] = [0, -0.42, 0.42].map((t) => band(w, h, 78, h * 0.52, t)), d = f[2] * 0.56; return [f, l, r, [-d * 0.2, 4, d, 0, 3.45, 0]]; }
  const far = fit(11, 6.4, a); return [[0, 2.05, fit(8.3, 7.9, a), 0, 2.55, 0], [-4.6, 3.4, far * 0.92, 0.9, 3, 0], [4.6, 3.4, far * 0.92, -0.9, 3, 0], [-2.4, 3.9, far * 0.62, -1.5, 4.5, 0]];
};
function Rig({ live, still }) {
  const now = useRef(null), sway = useRef([0, 0]);
  useFrame(({ camera, size }, raw) => {
    const dt = Math.min(raw, 0.05), all = poses(size.width, size.height), i = Math.min(Math.floor(live.story), 2), f = live.story - i, k = f * f * (3 - 2 * f), goal = all[i].map((v, n) => lerp(v, all[i + 1][n], k));
    now.current = now.current && !still ? now.current.map((v, n) => damp(v, goal[n], 6, dt)) : goal;
    const c = now.current, w = sway.current = sway.current.map((v, n) => damp(v, live.mouse[n], 3, dt));
    camera.position.set(c[0] + w[0] * 0.75, c[1] + w[1] * 0.26, c[2]); camera.lookAt(c[3], c[4], c[5]);
  });
  return null;
}

/* ---------- арка ---------- */
const outBack = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2, outQuint = (t) => 1 - (1 - t) ** 5;
function Arch({ live, still, ready }) {
  const { nodes } = useLoader(GLTFLoader, 'models/svod.glb'), gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera), invalidate = useThree((s) => s.invalidate);
  const all = useRef(), books = useRef([]), born = useRef(null), aim = useMemo(() => ({ ray: new THREE.Raycaster(), face: new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.74), at: new THREE.Vector3(), xy: new THREE.Vector2() }), []);
  const look = useMemo(() => {
    const bump = cloth(), dress = (text, color, flip, ratio) => { const [map, metal] = spine(text, color, flip, ratio); return { spine: new THREE.MeshStandardMaterial({ map, metalnessMap: metal, roughnessMap: metal, metalness: 1, roughness: 1, bumpMap: bump, bumpScale: 0.5 }), cover: new THREE.MeshStandardMaterial({ color, roughness: 0.66, bumpMap: bump, bumpScale: 0.5 }) }; };
    return { chrome: chrome(), pages: new THREE.MeshStandardMaterial({ map: pages(), roughness: 0.95 }), ink: new THREE.MeshPhysicalMaterial({ color: '#2b2130', metalness: 0.7, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.1 }), stone: new THREE.MeshStandardMaterial({ color: '#efe3dd', roughness: 0.86 }), books: BOOKS.map((b, i) => b && dress(...b, i < KEY, 0.5)), base: dress('Теория государства и права', BASE, false, 0.36), plain: dress('', BASE, false, 0.36) };
  }, []);
  // шейдеры собираются в стороне, страница в это время не замирает; тени считаем, только когда книги сдвинулись
  useLayoutEffect(() => { gl.shadowMap.autoUpdate = false; }, [gl]);
  useEffect(() => { const show = () => { if (!all.current) return; all.current.visible = true; gl.shadowMap.needsUpdate = true; ready(); invalidate(); }; gl.compileAsync(all.current, camera, scene).then(show, show); }, []);
  useFrame(({ clock }, raw) => {
    if (!all.current.visible) return;
    const t = clock.elapsedTime, dt = Math.min(raw, 0.05); born.current ??= still ? -99 : t; look.chrome.time.value = still ? 4 : t;
    const age = t - born.current, half = Math.round(live.story); let moved = false, hover = -1;
    if (live.over && !still) { // какая книга под мышкой: считаем по углу на арке, без перебора треугольников
      aim.ray.setFromCamera(aim.xy.fromArray(live.mouse), camera); const h = aim.ray.ray.intersectPlane(aim.face, aim.at), y = h && h.y - SPRING; if (h && y > 0 && Math.abs(Math.hypot(h.x, y) - R_MID) < 0.75) hover = Math.floor(((Math.PI - Math.atan2(y, h.x)) / Math.PI) * 13);
    }
    books.current.forEach((g, i) => {
      const key = i === KEY, a = Math.PI - ((i + 0.5) * Math.PI) / 13, p = clamp((age - (key ? 1 : (KEY - Math.abs(i - KEY)) * 0.12)) / 0.63, 0, 1); // от пят к вершине, камень последним
      const r = R_MID + (key ? (1 - outBack(p)) * 2.6 : (1 - outQuint(p)) * 1.5), lift = (hover === i ? 0.42 : 0) + (half === 1 && i < KEY ? 0.55 : 0) + (half === 2 && i > KEY ? 0.55 : 0) + (half === 3 && key ? 0.9 : 0);
      const x = r * Math.cos(a), y = SPRING + r * Math.sin(a), z = still ? lift : damp(g.position.z, lift, 9, dt);
      moved ||= Math.abs(g.position.x - x) + Math.abs(g.position.y - y) + Math.abs(g.position.z - z) > 1e-3 || g.visible !== p > 0;
      g.position.set(x, y, z); g.rotation.z = a - Math.PI / 2; g.visible = p > 0;
    });
    if (moved) gl.shadowMap.needsUpdate = true;
  });
  const sh = { castShadow: true, receiveShadow: true };
  return <group ref={all} visible={false}>
    {BOOKS.map((b, i) => <group key={i} ref={(g) => { if (g) books.current[i] = g; }}>
      {b ? <><mesh geometry={nodes.Volume_Spine.geometry} material={look.books[i].spine} {...sh} /><mesh geometry={nodes.Volume_Cover.geometry} material={look.books[i].cover} {...sh} /><mesh geometry={nodes.Volume_Pages.geometry} material={look.pages} {...sh} /></>
        : <><mesh geometry={nodes.Keystone.geometry} material={look.chrome.material} {...sh} /><mesh geometry={nodes.Section.geometry} material={look.ink} castShadow /></>}
    </group>)}
    {[-1, 1].map((s) => <group key={s} position-x={s * LEG_X}><mesh geometry={nodes.Plinth.geometry} material={look.stone} position-y={0.2} {...sh} />
      {[[0.71, look.plain], [1.335, look.base]].map(([y, m]) => <group key={y} position-y={y} rotation-z={-Math.PI / 2}><mesh geometry={nodes.Base_Spine.geometry} material={m.spine} {...sh} /><mesh geometry={nodes.Base_Cover.geometry} material={m.cover} {...sh} /><mesh geometry={nodes.Base_Pages.geometry} material={look.pages} {...sh} /></group>)}
    </group>)}
    <mesh geometry={nodes.Step.geometry} material={look.stone} position-y={-0.12} receiveShadow />
  </group>;
}

// Не успевает рисовать больше полутора секунд подряд: чуть снижаем чёткость
function Pace() {
  const setDpr = useThree((s) => s.setDpr), p = useRef({ mean: 16, slow: 0 });
  useFrame(({ viewport }, raw) => { const ms = Math.min(raw * 1000, 200), c = p.current; c.mean += (ms - c.mean) * 0.1; c.slow = c.mean > (lite ? 48 : 25) ? c.slow + ms : 0; if (c.slow > 1500 && viewport.dpr > 0.8) { c.slow = 0; setDpr(Math.max(0.8, viewport.dpr * 0.8)); } });
  return null;
}

export async function arch(box, still) {
  const probe = document.createElement('canvas').getContext('webgl2'); if (!probe) throw new Error('Нет WebGL, арка останется картинкой'); probe.getExtension('WEBGL_lose_context')?.loseContext();
  await document.fonts.load('40px Forum', 'Право').catch(() => {});
  const stage = box.querySelector('.vault-stage'), bg = document.getElementById('bg'), live = { story: 0, mouse: [0, 0], over: false }; let get, on = true;
  const read = () => {
    const r = box.getBoundingClientRect(); live.story = clamp(-r.top / innerHeight, 0, 3);
    const see = r.bottom > 0, full = r.top <= 0 && r.bottom >= innerHeight; if (full) bg.dataset.off = 1; else delete bg.dataset.off; // под аркой общий фон не виден и не рисуется
    on = see; if (still) get?.().invalidate();
  };
  addEventListener('scroll', read, { passive: true }); addEventListener('resize', read); read();
  if (!still) addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; live.over = true; live.mouse = [(e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2]; }, { passive: true });
  // вне экрана арка не рисуется совсем
  if (!still) pace((t) => on && get?.().advance(t / 1000));
  const host = stage.appendChild(document.createElement('div'));
  return new Promise((ok) => createRoot(host).render(
    <Canvas frameloop={still ? 'demand' : 'never'} shadows={lite ? 'basic' : 'percentage'} dpr={[1, lite ? 1.5 : 2]} camera={{ fov: FOV, near: 0.5, far: 140, position: [0, 2.2, 16] }} gl={{ antialias: true, powerPreference: 'high-performance' }} resize={{ scroll: false }} onCreated={(s) => { get = s.get; }}>
      <Rig live={live} still={still} /><Sky still={still} />{!still && <Pace />}
      <ambientLight intensity={0.3} color="#fff1ea" /><directionalLight position={[8, 3, 4]} intensity={0.9} color="#e2e9ff" />
      <directionalLight position={[-6, 10, 9]} intensity={2.3} color="#fff0e0" castShadow shadow-mapSize={lite ? [1024, 1024] : [2048, 2048]} shadow-bias={-4e-4} shadow-normalBias={0.02}><orthographicCamera attach="shadow-camera" args={[-6.5, 6.5, 7, -5, 1, 30]} /></directionalLight>
      <Studio resolution={lite ? 128 : 256} wall="#83798b" lamps={LAMPS} />
      <Suspense fallback={null}><Arch live={live} still={still} ready={() => { box.classList.add('is-live'); ok(); }} /></Suspense>
    </Canvas>,
  ));
}
