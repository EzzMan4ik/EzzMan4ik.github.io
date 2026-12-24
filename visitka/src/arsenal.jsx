// Оружие и питомцы из мода CursedVisuals в 3D. Модели готовит tools/bake.py
import { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { pace, phone } from './gl.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Углы граней в порядке Minecraft: верх-лево, низ-лево, низ-право, верх-право. 0..2 = from, 3..5 = to
const Q = [[3, 4, 2, 3, 1, 2, 0, 1, 2, 0, 4, 2], [0, 4, 5, 0, 1, 5, 3, 1, 5, 3, 4, 5], [3, 4, 5, 3, 1, 5, 3, 1, 2, 3, 4, 2], [0, 4, 2, 0, 1, 2, 0, 1, 5, 0, 4, 5], [0, 4, 2, 0, 4, 5, 3, 4, 5, 3, 4, 2], [0, 1, 5, 0, 1, 2, 3, 1, 2, 3, 1, 5]];
const build = (els) => {
  const v = new THREE.Vector3(), o = new THREE.Vector3(), r = new THREE.Euler(), out = [[], [], [], []], inset = 0.03;
  for (const [box, rot, glow, faces] of els) {
    r.set(...rot.slice(0, 3).map((a) => (a * Math.PI) / 180), 'ZYX'); o.fromArray(rot, 3); const P = out[glow ? 2 : 0], U = out[glow ? 3 : 1];
    faces.forEach((uv, f) => {
      if (!uv) return; const [a, b, c, d] = uv, x = Math.sign(c - a) * inset, y = Math.sign(d - b) * inset, T = [[a + x, b + y], [a + x, d - y], [c - x, d - y], [c - x, b + y]];
      for (const i of [0, 1, 2, 0, 2, 3]) { v.set(box[Q[f][i * 3]], box[Q[f][i * 3 + 1]], box[Q[f][i * 3 + 2]]).sub(o).applyEuler(r).add(o); P.push(v.x, v.y, v.z); U.push(T[i][0] / 16, 1 - T[i][1] / 16); }
    });
  }
  const all = new THREE.Box3(), geo = (p, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); if (p.length) { g.computeBoundingBox(); all.union(g.boundingBox); } return g; };
  const solid = geo(out[0], out[1]), glow = geo(out[2], out[3]), c = all.getCenter(new THREE.Vector3()), s = all.getSize(new THREE.Vector3());
  for (const g of [solid, glow]) g.translate(-c.x, -c.y, -c.z);
  return { solid, glow, size: s.length() };
};

const halo = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#ffffff55'); g.addColorStop(1, '#fff0'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
const DOT = halo(), N = 46;

function Sparks({ color }) {
  const seed = useMemo(() => Array.from({ length: N }, () => [Math.random() * 7 - 3.5, Math.random() * 6 - 3, Math.random() * 2 - 1.6, 0.25 + Math.random() * 0.6, Math.random() * 6]), []);
  const geo = useMemo(() => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3)), []);
  useFrame(({ clock }) => { const p = geo.attributes.position, t = clock.elapsedTime; seed.forEach(([x, y, z, s, k], i) => p.setXYZ(i, x + Math.sin(t * s + k) * 0.35, ((y + 3 + t * s) % 6) - 3, z)); p.needsUpdate = true; });
  return <points geometry={geo} frustumCulled={false}><pointsMaterial map={DOT} color={color} size={0.11} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></points>;
}

function Item({ data, name, color, still, drag, ready }) {
  const g = useRef(), all = useRef(), { viewport, gl, scene, camera, invalidate } = useThree(), [shown, setShown] = useState(name), anim = useRef({ s: 0, v: 0, y: 0 });
  const made = useMemo(() => { const { t, e } = data[shown], map = new THREE.TextureLoader().load(`models/${t}.png`, () => invalidate()); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; return { ...build(e), map }; }, [shown]);
  useEffect(() => () => { made.solid.dispose(); made.glow.dispose(); made.map.dispose(); }, [made]);
  useEffect(() => { const p = new THREE.PMREMGenerator(gl), room = new RoomEnvironment(); scene.environment = p.fromScene(room, 0.04).texture; p.dispose();
    const show = () => { if (!all.current) return; all.current.visible = true; ready(); invalidate(); }; gl.compileAsync(scene, camera).then(show, show); // шейдеры собираются в стороне, страница не замирает
  }, []);
  useEffect(() => { if (still) { setShown(name); invalidate(); } }, [name]);
  useFrame((_, raw) => {
    if (!all.current.visible) return;
    const dt = Math.min(raw, 0.05), a = anim.current, d = drag.current, out = shown !== name;
    if (still) { a.s = 1; } else {
      if (out) { a.s -= dt * 7; a.v = 0; if (a.s <= 0) { a.s = 0; d.v = 9; setShown(name); } }
      else { a.v += ((1 - a.s) * 90 - a.v * 13) * dt; a.s += a.v * dt; }
      if (!d.on) { d.v += (0.45 - d.v) * (1 - Math.exp(-dt * 2.2)); d.a += d.v * dt; }
      a.y += dt;
    }
    const wide = viewport.width > viewport.height, k = Math.max(0, a.s) * (Math.min(viewport.height * 0.82, viewport.width * (wide ? 0.5 : 0.98)) / made.size) * (shown.startsWith('pet') || shown.startsWith('shield') ? 0.86 : 1.18);
    g.current.scale.setScalar(k); g.current.rotation.set(d.b, d.a, 0); g.current.position.y = still ? 0 : Math.sin(a.y * 1.1) * 0.06;
  });
  return <>
    <pointLight position={[-2.6, 1.4, 2.6]} color={color} intensity={34} /><directionalLight position={[3, 4, 5]} intensity={2.4} />
    <group ref={all} visible={false}>
    <sprite position={[0, 0, -1.8]} scale={7}><spriteMaterial map={DOT} color={color} opacity={0.34} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} /></sprite>
    <group ref={g}><mesh geometry={made.solid}><meshStandardMaterial map={made.map} metalness={0.35} roughness={0.38} transparent alphaTest={0.4} side={THREE.DoubleSide} /></mesh><mesh geometry={made.glow}><meshBasicMaterial map={made.map} toneMapped={false} alphaTest={0.4} transparent side={THREE.DoubleSide} /></mesh></group>
    {!still && <Sparks color={color} />}
    </group>
  </>;
}

function Scene({ data, box, still, first, bind }) {
  const [it, setIt] = useState(first), seen = useRef(true), drag = useRef({ a: -0.5, b: 0.08, v: 0.45, on: false });
  useEffect(() => { bind(setIt); const io = new IntersectionObserver(([e]) => { seen.current = e.isIntersecting; }); io.observe(box); return () => io.disconnect(); }, []);
  useEffect(() => {
    let px, py, pt; const d = drag.current;
    const down = (e) => { d.on = true; px = e.clientX; py = e.clientY; pt = e.timeStamp; box.setPointerCapture(e.pointerId); };
    const move = (e) => { if (!d.on) return; const dx = (e.clientX - px) * 0.011, dt = Math.max(1, e.timeStamp - pt) / 1000; d.a += dx; d.v = d.v * 0.6 + (dx / dt) * 0.4; d.b = Math.max(-0.7, Math.min(0.7, d.b + (e.clientY - py) * 0.006)); px = e.clientX; py = e.clientY; pt = e.timeStamp; bind.wake?.(); };
    const up = () => { d.on = false; d.v = Math.max(-14, Math.min(14, d.v)); };
    box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move); box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up);
  }, []);
  return <Canvas frameloop={still ? 'demand' : 'never'} dpr={[1, phone ? 1.5 : 1.75]} camera={{ position: [0, 0, 7], fov: 40 }} gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }} onCreated={({ invalidate, advance }) => { if (still) bind.wake = invalidate; else pace((t) => seen.current && advance(t / 1000)); }}>
    <Item data={data} name={it.name} color={it.color} still={still} drag={drag} ready={() => box.classList.add('is-live')} />
  </Canvas>;
}

export async function arsenal(box, still) {
  const data = await (await fetch('models/arsenal.json')).json(), btns = [...document.querySelectorAll('[data-item]')], root = document.documentElement;
  const of = (b) => ({ name: b.dataset.item, color: b.style.getPropertyValue('--c').trim() }); let set = () => {};
  const host = box.appendChild(document.createElement('div')); host.style.cssText = 'position:absolute;inset:0';
  createRoot(host).render(<Scene data={data} box={box} still={still} first={of(btns[0])} bind={Object.assign((f) => { set = f; }, {})} />);
  btns.forEach((b) => b.addEventListener('click', () => { btns.forEach((o) => o.setAttribute('aria-pressed', o === b)); root.style.setProperty('--neon', of(b).color); set(of(b)); }));
}
