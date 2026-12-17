"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * The home page's 3D sculpture: a ribbed, iridescent knot lit by a violet-and-blue studio.
 * Plain three.js, loaded only on the home page. It renders a single still frame when the visitor
 * prefers reduced motion, pauses while off screen or in a background tab, and caps the pixel ratio
 * so phones stay smooth.
 */
export default function SculptureCanvas({ onFail }: { onFail?: () => void }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      onFail?.();
      return;
    }
    const small = window.matchMedia("(max-width: 640px)").matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.25 : 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.style.display = "block";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 0, 8.4);

    // Studio environment: a gradient dome (magenta above, deep blue below) with three soft light strips.
    const pmrem = new THREE.PMREMGenerator(renderer);
    const studio = new THREE.Scene();
    const domeGeo = new THREE.SphereGeometry(10, 48, 24);
    const colors: number[] = [];
    const top = new THREE.Color("#d66bff");
    const mid = new THREE.Color("#1a0f3a");
    const bottom = new THREE.Color("#3f6bff");
    const pos = domeGeo.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 10;
      const c = y > 0 ? mid.clone().lerp(top, Math.pow(y, 0.8)) : mid.clone().lerp(bottom, Math.pow(-y, 0.9));
      colors.push(c.r, c.g, c.b);
    }
    domeGeo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    studio.add(new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const strip = (w: number, h: number, color: string, x: number, y: number, z: number, intensity: number) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(color).multiplyScalar(intensity),
          side: THREE.DoubleSide,
        }),
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      studio.add(m);
    };
    strip(6, 1.2, "#ffffff", -4, 5, 3, 3);
    strip(1.2, 6, "#8fb1ff", 6, -1, 2, 2.4);
    strip(5, 1, "#f39bff", 1, -5, -4, 2);
    const envMap = pmrem.fromScene(studio, 0.02).texture;
    scene.environment = envMap;
    studio.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });

    // The sculpture: a torus knot with ribs running around the tube, so light catches every groove.
    const geo = new THREE.TorusKnotGeometry(1.05, 0.42, small ? 280 : 420, small ? 48 : 72, 2, 3);
    const p = geo.getAttribute("position");
    const n = geo.getAttribute("normal");
    const uv = geo.getAttribute("uv");
    const v = new THREE.Vector3();
    const nv = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const along = uv.getX(i) * Math.PI * 2;
      const around = uv.getY(i) * Math.PI * 2;
      const rib = 0.055 * Math.sin(around * 10 + along * 18);
      v.fromBufferAttribute(p, i);
      nv.fromBufferAttribute(n, i);
      v.addScaledVector(nv, rib);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();

    const material = new THREE.MeshPhysicalMaterial({
      color: "#7d5cff",
      metalness: 0.75,
      roughness: 0.16,
      iridescence: 1,
      iridescenceIOR: 1.7,
      iridescenceThicknessRange: [180, 820],
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.35,
    });
    const mesh = new THREE.Mesh(geo, material);
    mesh.rotation.set(0.5, -0.4, 0.2);
    scene.add(mesh);

    const key = new THREE.PointLight("#ff7bf2", 40, 20);
    key.position.set(-3, 3, 4);
    const fill = new THREE.PointLight("#5f86ff", 50, 20);
    fill.position.set(3.5, -2.5, 3);
    scene.add(key, fill, new THREE.AmbientLight("#4b2f9a", 0.4));

    const resize = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = `${width}px`;
      renderer.domElement.style.height = `${height}px`;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = { x: 0, y: 0 };
    const tilt = { x: 0, y: 0 };
    const onPointer = (e: PointerEvent) => {
      target.x = (e.clientX / window.innerWidth - 0.5) * 0.5;
      target.y = (e.clientY / window.innerHeight - 0.5) * 0.4;
    };

    let frame = 0;
    let visible = true;
    let last = performance.now();
    const render = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      mesh.rotation.y += dt * 0.18;
      mesh.rotation.x += dt * 0.05;
      tilt.x += (target.x - tilt.x) * 0.05;
      tilt.y += (target.y - tilt.y) * 0.05;
      scene.rotation.set(tilt.y, tilt.x, 0);
      renderer.render(scene, camera);
      frame = visible && !document.hidden ? requestAnimationFrame(render) : 0;
    };
    const start = () => {
      if (reduce || frame) return;
      last = performance.now();
      frame = requestAnimationFrame(render);
    };

    const ro = new ResizeObserver(() => {
      resize();
      if (reduce || !frame) renderer.render(scene, camera);
    });
    ro.observe(el);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    });
    io.observe(el);
    const onVisibility = () => {
      if (!document.hidden && visible) start();
    };
    document.addEventListener("visibilitychange", onVisibility);
    if (!reduce) window.addEventListener("pointermove", onPointer, { passive: true });

    renderer.render(scene, camera);
    start();

    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      geo.dispose();
      material.dispose();
      envMap.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [onFail]);

  return <div ref={host} className="absolute inset-0" />;
}
