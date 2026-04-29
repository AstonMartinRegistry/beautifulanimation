"use client";

import { useEffect, useRef } from "react";

const IMAGE_SRC = "/michelangeloadam.png";
const FONT_SIZE = 11;
const CHAR_WIDTH = FONT_SIZE * 0.6;
const NUMBERS = "0123456789";
const FRAME_INTERVAL = 50;

const RIPPLE_SPEED = 2.5;
const RIPPLE_RING_WIDTH = 40;
const RIPPLE_DECAY = 0.006;
const DROP_INTERVAL_MS = 1400;
const MAX_RIPPLES = 6;

interface Ripple {
  radius: number;
  strength: number;
}

function randomDigit() {
  return NUMBERS[Math.floor(Math.random() * 10)];
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef<{
    mask: boolean[][];
    grid: string[][];
    cols: number;
    rows: number;
    ripples: Ripple[];
    maxDist: number;
    lastDrop: number;
    distMap: Float32Array;
  } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const img = new Image();
    img.onload = () => {
      const cols = Math.floor(img.naturalWidth / CHAR_WIDTH);
      const rows = Math.floor(img.naturalHeight / FONT_SIZE);

      canvas.width = cols * CHAR_WIDTH;
      canvas.height = rows * FONT_SIZE;

      const offscreen = document.createElement("canvas");
      offscreen.width = cols;
      offscreen.height = rows;
      const offCtx = offscreen.getContext("2d")!;
      offCtx.drawImage(img, 0, 0, cols, rows);
      const imageData = offCtx.getImageData(0, 0, cols, rows);

      const mask: boolean[][] = [];
      const grid: string[][] = [];

      for (let y = 0; y < rows; y++) {
        const maskRow: boolean[] = [];
        const gridRow: string[] = [];
        for (let x = 0; x < cols; x++) {
          const i = (y * cols + x) * 4;
          const brightness =
            (imageData.data[i] +
              imageData.data[i + 1] +
              imageData.data[i + 2]) /
            3;
          maskRow.push(brightness < 128);
          gridRow.push(randomDigit());
        }
        mask.push(maskRow);
        grid.push(gridRow);
      }

      const cx = cols / 2;
      const cy = rows / 2;
      const distMap = new Float32Array(cols * rows);
      let maxDist = 0;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
          distMap[y * cols + x] = d;
          if (d > maxDist) maxDist = d;
        }
      }

      stateRef.current = {
        mask,
        grid,
        cols,
        rows,
        ripples: [],
        maxDist,
        lastDrop: 0,
        distMap,
      };
    };
    img.src = IMAGE_SRC;
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d")!;

    let animId: number;
    let lastTime = 0;

    const spawnRipple = (s: NonNullable<typeof stateRef.current>) => {
      s.ripples.push({ radius: 0, strength: 1 });
      if (s.ripples.length > MAX_RIPPLES) s.ripples.shift();
    };

    const tick = (now: number) => {
      animId = requestAnimationFrame(tick);
      if (now - lastTime < FRAME_INTERVAL) return;
      lastTime = now;

      const s = stateRef.current;
      if (!s) return;

      if (now - s.lastDrop > DROP_INTERVAL_MS) {
        spawnRipple(s);
        s.lastDrop = now;
      }

      for (const r of s.ripples) {
        r.radius += RIPPLE_SPEED;
        r.strength = 1 / (1 + r.radius * RIPPLE_DECAY);
      }

      s.ripples = s.ripples.filter((r) => r.strength > 0.05);

      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.font = `${FONT_SIZE}px "Courier New", monospace`;
      ctx.textBaseline = "top";

      for (let y = 0; y < s.rows; y++) {
        for (let x = 0; x < s.cols; x++) {
          if (!s.mask[y][x]) continue;

          const dist = s.distMap[y * s.cols + x];
          let intensity = 0;

          for (const r of s.ripples) {
            const delta = dist - r.radius;
            const sigma = RIPPLE_RING_WIDTH / 7;
            const envelope = Math.exp(-(delta * delta) / (2 * sigma * sigma));
            intensity = Math.max(intensity, envelope * r.strength);
          }

          if (intensity > 0.3) {
            s.grid[y][x] = randomDigit();
          }

          const r = Math.round(70 - intensity * 60);
          const g = Math.round(130 - intensity * 110);
          const b = Math.round(210 - intensity * 30);
          const alpha = 0.5 + intensity * 0.5;
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
          ctx.fillText(s.grid[y][x], x * CHAR_WIDTH, y * FONT_SIZE);
        }
      }
    };

    const waitForState = setInterval(() => {
      if (stateRef.current) {
        clearInterval(waitForState);
        stateRef.current.lastDrop = performance.now();
        spawnRipple(stateRef.current);
        animId = requestAnimationFrame(tick);
      }
    }, 50);

    return () => {
      clearInterval(waitForState);
      cancelAnimationFrame(animId);
    };
  }, []);

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#fff",
        overflow: "auto",
      }}
    >
      <canvas ref={canvasRef} style={{ display: "block" }} />
    </div>
  );
}
