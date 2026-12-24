// Общее для двух 3D-сцен LawLearner: студийный свет для отражений и холст-текстуры
import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

export const lite = matchMedia('(max-width: 860px), (pointer: coarse)').matches;

export function Studio({ resolution, wall, lamps }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    const room = new THREE.Scene(), plane = new THREE.PlaneGeometry(); room.background = new THREE.Color(wall);
    const paints = lamps.map(({ power, color, at, size, to = [0, 0, 0] }) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide, toneMapped: false }), l = new THREE.Mesh(plane, m); l.position.set(...at); l.scale.set(...size, 1); l.lookAt(...to); room.add(l); return m; });
    const target = new THREE.WebGLCubeRenderTarget(resolution, { type: THREE.HalfFloatType }); new THREE.CubeCamera(0.1, 100, target).update(gl, room); scene.environment = target.texture;
    plane.dispose(); paints.forEach((p) => p.dispose()); return () => { scene.environment = null; target.dispose(); };
  }, [gl, scene]);
  return null;
}

export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return [c, c.getContext('2d')]; };
export const texture = (c, color = true) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
