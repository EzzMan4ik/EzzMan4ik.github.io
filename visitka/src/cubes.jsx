// Стеклянные кубики из игры LawLearner: вопрос и ответ летят друг к другу и разбиваются.
// Раскладку и клавиатуру держат обычные кнопки, стекло рисуется ровно под ними.
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { pace } from './gl.js';
import { Studio, canvas, texture, lite } from './studio.jsx';

const { damp, clamp, lerp, degToRad } = THREE.MathUtils;
const PX = 100, FOV = 25, DEPTH = 1.15, FLY = 0.42, BREAK = 0.9; // пикселей в единице сцены; секунды полёта и разлёта осколков
const LAMPS = [{ power: 5, color: '#ffffff', at: [0, 7, 3], size: [9, 1.6] }, { power: 3, color: '#ffe0c8', at: [-7, 1, 3], size: [1.6, 8] }, { power: 3, color: '#c4d8ff', at: [7, -1, 3], size: [1.6, 8] }];

// Растягивает кубик под кнопку, сдвигая вершины: скругления остаются ровными
const stretch = (src, w, h, d) => { const g = src.clone(); g.computeBoundingBox(); const m = g.boundingBox.max, p = g.attributes.position, by = (v, s, e) => v + Math.sign(v) * (s / 2 - e); for (let i = 0; i < p.count; i++) p.setXYZ(i, by(p.getX(i), w, m.x), by(p.getY(i), h, m.y), by(p.getZ(i), d, m.z)); g.computeBoundingSphere(); return g; };
function label(text, w, h, ink) {
  const k = Math.min(devicePixelRatio, 2) * 1.25, [c, g] = canvas(w * k, h * k); g.scale(k, k); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 22, rows;
  for (; s > 10; s--) { g.font = `600 ${s}px Onest, system-ui, sans-serif`; rows = []; for (const word of text.split(/\s+/)) { const row = rows.length ? `${rows.at(-1)} ${word}` : word; if (rows.length && g.measureText(row).width <= w) rows[rows.length - 1] = row; else rows.push(word); } if (rows.length * s * 1.26 <= h && rows.every((r) => g.measureText(r).width <= w)) break; }
  rows.forEach((r, i) => g.fillText(r, w / 2, h / 2 + (i - (rows.length - 1) / 2) * s * 1.26)); return texture(c);
}
function wall() {
  const [c, g] = canvas(1024, 768), sky = g.createLinearGradient(0, 0, 1024, 500); for (const [p, v] of [[0, '#f6cdb6'], [0.48, '#f8e9e1'], [1, '#b5cbee']]) sky.addColorStop(p, v); g.fillStyle = sky; g.fillRect(0, 0, 1024, 768);
  g.lineWidth = 40; g.strokeStyle = 'rgb(255 255 255 / .42)'; for (const [x, y, r] of [[250, 800, 330], [250, 800, 430], [860, 180, 170], [860, 180, 250]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); } return texture(c);
}
function shade() { const [c, g] = canvas(128, 128), r = g.createRadialGradient(64, 64, 18, 64, 64, 64); r.addColorStop(0, 'rgb(50 26 36 / .5)'); r.addColorStop(1, 'rgb(50 26 36 / 0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return texture(c); }
const glass = (over) => new THREE.MeshPhysicalMaterial({ transmission: 1, roughness: 0.06, thickness: 1.3, ior: 1.45, dispersion: lite ? 0 : 1.6, clearcoat: 0.7, clearcoatRoughness: 0.04, iridescence: 0.25, iridescenceIOR: 1.3, envMapIntensity: 1.1, ...over });

function Cube({ tile, rect, mate, order, s, look, wake, still }) {
  const { nodes } = useLoader(GLTFLoader, 'models/cube.glb'), body = useRef(), parts = useRef(), drop = useRef(), at = useRef({ born: -1, left: -1, hit: -1 }), { w, h } = rect, skin = look[tile.side];
  const gone = s.found.includes(tile.id), bad = s.wrong.includes(tile.key), held = s.held === tile.key;
  const geo = useMemo(() => stretch(nodes.Cube.geometry, w, h, DEPTH), [w, h]), map = useMemo(() => label(tile.text, (w - 0.3) * PX, (h - 0.24) * PX, skin.ink), [w, h]);
  useEffect(() => () => geo.dispose(), [geo]); useEffect(() => () => map.dispose(), [map]);
  const shards = useMemo(() => Object.values(nodes).filter((n) => n.name.startsWith('Shard')).map((n) => { const p = new THREE.Vector3(n.position.x * w, n.position.y * h, n.position.z * DEPTH); return { geometry: n.geometry, at: p, to: p.clone().normalize().multiplyScalar(1 + Math.random() * 1.6), spin: Math.random() * 8 - 4 }; }), [w, h]);
  useEffect(() => wake(1.7), [held, bad, gone, w, h, s.round]);
  useEffect(() => { at.current.born = -1; }, [s.round]);
  useFrame(({ clock }, raw) => {
    const g = body.current, p = parts.current, a = at.current, dt = Math.min(raw, 0.05), t = clock.elapsedTime, u = g.userData;
    if (a.born < 0) a.born = t; a.left = gone ? (a.left < 0 ? t : a.left) : -1; a.hit = bad ? (a.hit < 0 ? t : a.hit) : -1;
    const up = still ? 1 : 1 - (1 - clamp((t - a.born - order * 0.045) / 0.7, 0, 1)) ** 4, away = gone ? t - a.left : 0, fly = gone ? (still ? 1 : clamp(away / FLY, 0, 1) ** 2) : 0, l = still ? 1000 : 10;
    u.z = damp(u.z ?? 0, held ? 0.55 : 0, l, dt); u.r = damp(u.r ?? 0, held ? 1 : 0, l, dt);
    const shake = bad && !still ? Math.sin((t - a.hit) * 46) * 0.09 * Math.exp(-(t - a.hit) * 5) : 0, col = Math.abs(rect.x - mate.x) < 0.1, side = Math.sign(col ? rect.y - mate.y : rect.x - mate.x) || 1;
    g.position.set(lerp(rect.x, (rect.x + mate.x) / 2 + (col ? 0 : (side * w) / 3), fly) + shake, lerp(rect.y, (rect.y + mate.y) / 2 + (col ? (side * h) / 3 : 0), fly) - (1 - up) * 1.2, u.z + fly * 1.1 - (1 - up) * 3);
    g.rotation.set(u.r * -0.07 + (1 - up) * 0.9, u.r * 0.1 - side * fly * 0.5 + (1 - up) * 0.5, 0); g.visible = up > 0 && fly < 1;
    drop.current.visible = g.visible; drop.current.position.set(g.position.x + 0.05, g.position.y - 0.12 - u.z * 0.16, -DEPTH - 0.3); drop.current.scale.set(w * 1.6, h * 1.7, 1);
    const f = (away - FLY) / BREAK; p.visible = gone && !still && f > 0 && f < 1; if (!p.visible) return;
    p.position.copy(g.position); p.rotation.copy(g.rotation); const out = 1 - (1 - f) ** 3;
    p.children.forEach((m, i) => { const q = shards[i]; m.position.copy(q.at).addScaledVector(q.to, out * 1.5); m.position.y -= f * f * 2.4; m.rotation.set(q.spin * f, q.spin * f * 0.7, 0); m.scale.set(w, h, DEPTH).multiplyScalar(0.62 * (1 - f * f)); });
  });
  return <>
    <mesh ref={drop} material={look.shadow}><planeGeometry /></mesh>
    <group ref={body}><mesh geometry={geo} material={skin.glass} position-z={-DEPTH / 2} /><mesh position-z={0.01} renderOrder={2}><planeGeometry args={[w - 0.3, h - 0.24]} /><meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} /></mesh></group>
    <group ref={parts} visible={false}>{shards.map((q, i) => <mesh key={i} geometry={q.geometry} material={skin.glass} />)}</group>
  </>;
}

function Table({ box, tiles, s, still, ready }) {
  const size = useThree((x) => x.size), camera = useThree((x) => x.camera), invalidate = useThree((x) => x.invalidate), gl = useThree((x) => x.gl), scene = useThree((x) => x.scene), until = useRef(0), tilt = useRef(), aim = useRef([0, 0]);
  const wake = (sec) => { until.current = Math.max(until.current, performance.now() + sec * 1000); };
  const rects = useMemo(() => { const f = box.getBoundingClientRect(); return tiles.map(({ el }) => { const r = el.getBoundingClientRect(); return { x: (r.left + r.width / 2 - f.left - f.width / 2) / PX, y: -(r.top + r.height / 2 - f.top - f.height / 2) / PX, w: r.width / PX, h: r.height / PX }; }); }, [size.width, size.height]);
  const look = useMemo(() => { const deep = new THREE.Color('#2f4d92'); return { q: { glass: glass({ color: deep.clone().lerp(new THREE.Color('#ffffff'), 0.12), attenuationColor: deep, attenuationDistance: 2 }), ink: '#ffffff' }, a: { glass: glass({ color: '#ffffff', attenuationColor: deep.clone().lerp(new THREE.Color('#ffffff'), 0.86), attenuationDistance: 3, roughness: 0.16 }), ink: '#1b1620' }, shadow: new THREE.MeshBasicMaterial({ map: shade(), transparent: true, depthWrite: false, toneMapped: false }) }; }, []);
  const back = useMemo(wall, []);
  useEffect(() => { camera.position.set(0, 0, size.height / PX / 2 / Math.tan(degToRad(FOV / 2))); camera.updateProjectionMatrix(); wake(2); }, [size.width, size.height]);
  useEffect(() => {
    const show = () => { tilt.current.visible = true; wake(2); ready(); }; gl.compileAsync(scene, camera).then(show, show); if (still) return; // шейдеры собираются в стороне, прокрутка не ждёт
    const move = (e) => { if (e.pointerType !== 'mouse') return; const r = box.getBoundingClientRect(); aim.current = [clamp((e.clientX - r.left) / r.width - 0.5, -0.5, 0.5), clamp((e.clientY - r.top) / r.height - 0.5, -0.5, 0.5)]; wake(0.8); };
    box.addEventListener('pointermove', move, { passive: true }); return () => box.removeEventListener('pointermove', move);
  }, []);
  useFrame((_, raw) => { const dt = Math.min(raw, 0.05), g = tilt.current; g.rotation.y = damp(g.rotation.y, aim.current[0] * 0.07, 5, dt); g.rotation.x = damp(g.rotation.x, aim.current[1] * 0.07, 5, dt); });
  useEffect(() => pace((t) => t < until.current && invalidate()), []);
  return <><mesh position-z={-3.2}><planeGeometry args={[(size.width / PX) * 1.5, (size.height / PX) * 1.5]} /><meshBasicMaterial map={back} toneMapped={false} /></mesh>
    <group ref={tilt} visible={false}>{tiles.map((t, i) => <Cube key={t.key} tile={t} rect={rects[i]} mate={rects[tiles.findIndex((x) => x.id === t.id && x !== t)]} order={i} s={s} look={look} wake={wake} still={still} />)}</group></>;
}

function Game({ box, tiles, still, bind }) {
  const [s, set] = useState({ held: null, wrong: [], found: [], round: 0 }); useEffect(() => bind(set), []);
  return <Canvas flat frameloop="demand" dpr={[1, lite ? 1.5 : 2]} camera={{ fov: FOV, near: 1, far: 80, position: [0, 0, 16] }} gl={{ antialias: true, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.transmissionResolutionScale = lite ? 0.5 : 0.75; }}>
    <ambientLight intensity={0.9} color="#fff3ec" /><directionalLight position={[-4, 7, 8]} intensity={1.8} color="#fff4ea" />
    <Suspense fallback={null}><Studio resolution={128} wall="#857b86" lamps={LAMPS} /><Table box={box} tiles={tiles} s={s} still={still} ready={() => box.classList.add('is-3d')} /></Suspense>
  </Canvas>;
}

export function cubes(box, still) {
  const btns = [...box.querySelectorAll('button')], tiles = btns.map((el, i) => ({ el, key: `${i}`, id: el.dataset.pair, side: el.dataset.side, text: el.textContent }));
  let s = { held: null, wrong: [], found: [], round: 0 }, push = () => {}, touched = false, t;
  const show = (next) => { s = { ...s, ...next }; push(s); tiles.forEach((x) => { x.el.disabled = s.found.includes(x.id); x.el.setAttribute('aria-pressed', s.held === x.key); x.el.classList.toggle('is-bad', s.wrong.includes(x.key)); }); };
  const tap = (x) => {
    const h = tiles.find((y) => y.key === s.held); if (!h || h.side === x.side) return show({ held: h === x ? null : x.key, wrong: [] });
    if (h.id !== x.id) { clearTimeout(t); t = setTimeout(() => show({ wrong: [] }), 520); return show({ held: null, wrong: [h.key, x.key] }); }
    show({ held: null, found: [...s.found, x.id] });
    if (s.found.length === tiles.length / 2) setTimeout(() => show({ found: [], round: s.round + 1 }), still ? 900 : 2100); // разбили все, выезжают новые
  };
  tiles.forEach((x) => x.el.addEventListener('click', () => { touched = true; tap(x); }));
  return () => {
    createRoot(box.insertBefore(document.createElement('div'), box.firstChild)).render(<Game box={box} tiles={tiles} still={still} bind={(f) => { push = f; f(s); }} />);
    // первую пару показываем сами, дальше играет посетитель
    if (!still) new IntersectionObserver(([e], io) => { if (!e.isIntersecting) return; io.disconnect(); const pair = tiles.filter((x) => x.id === '1'); setTimeout(() => !touched && tap(pair[0]), 1100); setTimeout(() => !touched && s.held && tap(pair[1]), 1900); }, { threshold: 0.7 }).observe(box);
  };
}
