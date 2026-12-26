'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RotateCcw } from 'lucide-react';
import type { DcfSensitivityGrid } from '@/math/equities/dcf-growth';

interface Surface3DCanvasProps {
  grid: DcfSensitivityGrid;
  height?: number;
}

export default function Surface3DCanvas({ grid, height = 380 }: Surface3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const resetViewRef = useRef<() => void>(() => {});

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser. Switch to the 2D Heatmap view to inspect the sensitivity surface.');
      return;
    }

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const bgHex = isDark ? 0x1c1a18 : 0xfdfbf7;
    renderer.setClearColor(bgHex, 1);
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));

    const width = Math.max(320, Math.floor(container.getBoundingClientRect().width));
    renderer.setSize(width, height);
    renderer.domElement.setAttribute('data-export-chart', 'true');
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = `${height}px`;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);

    // Spherical orbit state (pointer drag + scroll zoom)
    let theta = Math.PI * 0.76;
    let phi = 1.05;
    let radius = 4.6;

    const updateCamera = () => {
      camera.position.set(
        radius * Math.sin(phi) * Math.cos(theta),
        radius * Math.cos(phi),
        radius * Math.sin(phi) * Math.sin(theta),
      );
      camera.lookAt(0, 0.15, 0);
    };
    resetViewRef.current = () => {
      theta = Math.PI * 0.76;
      phi = 1.05;
      radius = 4.6;
      updateCamera();
    };
    updateCamera();

    // Soft neutral lighting
    scene.add(new THREE.AmbientLight(0xffffff, isDark ? 0.75 : 0.85));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.7);
    dirLight.position.set(4, 6, 3);
    scene.add(dirLight);

    // Subtle floor grid
    const gridHelper = new THREE.GridHelper(
      2.6,
      10,
      isDark ? 0x45413b : 0xcfc7b8,
      isDark ? 0x2d2a26 : 0xe6dfd3,
    );
    gridHelper.position.y = -0.65;
    scene.add(gridHelper);

    // Build surface geometry from grid
    const cols = grid.reValues.length;
    const rows = grid.glValues.length;
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];

    const valMin = grid.minVal;
    const valSpan = Math.max(1, grid.clampedMaxVal - valMin);
    const lowColor = new THREE.Color(isDark ? '#2e4e63' : '#d6e0e6');
    const midColor = new THREE.Color(isDark ? '#5ba4c9' : '#1d4e68');
    const highColor = new THREE.Color(isDark ? '#e09132' : '#b45309');

    const mapColor = (tRaw: number) => {
      const t = Math.min(1, Math.max(0, tRaw));
      const c = new THREE.Color();
      if (t < 0.55) {
        c.lerpColors(lowColor, midColor, t / 0.55);
      } else {
        c.lerpColors(midColor, highColor, (t - 0.55) / 0.45);
      }
      return c;
    };

    const vertexIndex: Array<Array<number>> = [];
    let vCounter = 0;

    for (let g = 0; g < rows; g++) {
      const rowIdx: number[] = [];
      const z = ((g / Math.max(1, rows - 1)) - 0.5) * 2.2;
      for (let r = 0; r < cols; r++) {
        const val = grid.values[g]?.[r] ?? null;
        if (val === null) {
          rowIdx.push(-1);
          continue;
        }
        const x = ((r / Math.max(1, cols - 1)) - 0.5) * 2.2;
        const t = Math.min(1, Math.max(0, (val - valMin) / valSpan));
        const y = -0.55 + t * 1.65;
        positions.push(x, y, z);
        const col = mapColor(t);
        colors.push(col.r, col.g, col.b);
        rowIdx.push(vCounter++);
      }
      vertexIndex.push(rowIdx);
    }

    for (let g = 0; g < rows - 1; g++) {
      for (let r = 0; r < cols - 1; r++) {
        const a = vertexIndex[g]![r]!;
        const b = vertexIndex[g]![r + 1]!;
        const c = vertexIndex[g + 1]![r]!;
        const d = vertexIndex[g + 1]![r + 1]!;
        if (a >= 0 && b >= 0 && c >= 0) {
          indices.push(a, c, b);
        }
        if (b >= 0 && c >= 0 && d >= 0) {
          indices.push(b, c, d);
        }
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();

    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.62,
      metalness: 0.05,
    });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);

    const wireMaterial = new THREE.MeshBasicMaterial({
      color: isDark ? 0x12110f : 0xfdfbf7,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    scene.add(new THREE.Mesh(geometry, wireMaterial));

    // Pointer interaction
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer?.domElement.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      theta += dx * 0.009;
      phi = Math.max(0.28, Math.min(1.48, phi - dy * 0.009));
      updateCamera();
    };
    const onPointerUp = (e: PointerEvent) => {
      dragging = false;
      try {
        renderer?.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      radius = Math.max(2.6, Math.min(7.5, radius + e.deltaY * 0.003));
      updateCamera();
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const nextW = Math.max(320, Math.floor(container.getBoundingClientRect().width));
      camera.aspect = nextW / height;
      camera.updateProjectionMatrix();
      renderer?.setSize(nextW, height);
    });
    ro.observe(container);

    const renderLoop = () => {
      rafId = requestAnimationFrame(renderLoop);
      renderer?.render(scene, camera);
    };
    renderLoop();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      geometry.dispose();
      material.dispose();
      wireMaterial.dispose();
      renderer?.dispose();
    };
  }, [grid, height]);

  if (webglError) {
    return (
      <div className="flex h-[340px] items-center justify-center rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] p-6 text-center text-[14px] text-[var(--text-secondary)]">
        {webglError}
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <div
        ref={containerRef}
        className="w-full cursor-grab overflow-hidden rounded-[8px] border border-[var(--border-hairline)] active:cursor-grabbing"
        style={{ height }}
      />
      <div className="mt-2 flex items-center justify-between text-[12px] text-[var(--text-muted)]">
        <span>Drag to orbit · Scroll to zoom · Height shows intrinsic value IV₀(rₑ, gₗ)</span>
        <button
          type="button"
          onClick={() => resetViewRef.current()}
          className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-1 text-[12px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
          Reset angle
        </button>
      </div>
    </div>
  );
}
