"use client";

import clsx from "clsx";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { hexToRgb } from "@/lib/color";
import type { Mode, Player, Side } from "@/lib/player";
import type { Scene } from "@/lib/scene";
import { getTheme } from "@/lib/themes";
import { clamp, EASINGS, growPhase, lerp, movePhase, PHASES } from "@/lib/timeline";

type Props = {
  scene: Scene | null;
  player: Player;
  mode: Mode;
  changes: { removed: number; added: number };
  onSide: (side: Side) => void;
};

/**
 * The scrubber doubles as a picture of the diff. Every line of code is a
 * thread: it runs level if the line stays put, bends if it moves, runs out
 * where a line is removed, and starts where one is added. The bends are the
 * real easing curve, so what you see here is what the playhead will do.
 */
export function Timeline({ scene, player, mode, changes, onSide }: Props) {
  return (
    <div className="flex min-w-0 grow items-center gap-3">
      <button
        type="button"
        onClick={() => player.toggle()}
        aria-label={mode === "play" ? "Pause" : "Play"}
        className="grid size-11 shrink-0 place-items-center rounded-full bg-ink text-bg transition-transform duration-150 ease-out-soft hover:scale-[1.04] active:scale-95"
      >
        {mode === "play" ? (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
            <rect x="3" y="2" width="3.6" height="12" rx="1.2" />
            <rect x="9.4" y="2" width="3.6" height="12" rx="1.2" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
            <path d="M4 2.9c0-.9 1-1.5 1.8-1l8 5a1.2 1.2 0 0 1 0 2.1l-8 5A1.2 1.2 0 0 1 4 13.1V2.9Z" />
          </svg>
        )}
      </button>
      <Keyframe side="before" count={-changes.removed} active={mode === "before"} onSelect={onSide} />
      <Track scene={scene} player={player} />
      <Keyframe side="after" count={changes.added} active={mode === "after"} onSelect={onSide} />
    </div>
  );
}

function Keyframe({
  side,
  count,
  active,
  onSelect,
}: {
  side: Side;
  count: number;
  active: boolean;
  onSelect: (side: Side) => void;
}) {
  const before = side === "before";
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onSelect(side)}
      className={clsx(
        "flex h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-semibold transition-colors sm:px-3.5",
        active ? "bg-raised text-ink" : "text-soft hover:bg-hover hover:text-ink",
      )}
    >
      {before ? "Before" : "After"}
      {count !== 0 && (
        <span className={clsx("hidden text-xs font-medium tabular-nums sm:inline", before ? "text-del" : "text-add")}>
          <span className="sr-only">{before ? "lines removed: " : "lines added: "}</span>
          {before ? `−${-count}` : `+${count}`}
        </span>
      )}
    </button>
  );
}

function Track({ scene, player }: { scene: Scene | null; player: Player }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLCanvasElement>(null);
  const litRef = useRef<HTMLCanvasElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ w: Math.round(width), h: Math.round(height) });
    });
    observer.observe(rootRef.current!);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!scene || !size.w) return;
    for (const ref of [dimRef, litRef]) drawThreads(ref.current!, scene, size.w, size.h);
  }, [scene, size]);

  useLayoutEffect(() => {
    const show = ({ p }: { p: number }) => {
      headRef.current!.style.transform = `translateX(${p * size.w}px)`;
      litRef.current!.style.clipPath = `inset(0 ${(1 - p) * 100}% 0 0)`;
      const percent = Math.round(p * 100);
      rootRef.current!.setAttribute("aria-valuenow", String(percent));
      rootRef.current!.setAttribute("aria-valuetext", p === 0 ? "Before" : p === 1 ? "After" : `${percent}% through`);
    };
    show(player.state);
    return player.onFrame(show);
  }, [player, size.w]);

  const scrubTo = (clientX: number) => {
    const { left, width } = rootRef.current!.getBoundingClientRect();
    player.scrub(clamp((clientX - left) / width));
  };

  return (
    <div
      ref={rootRef}
      role="slider"
      tabIndex={0}
      aria-label="Scrub through the animation"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={0}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        scrubTo(e.clientX);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) scrubTo(e.clientX);
      }}
      onKeyDown={(e) => {
        const { p } = player.state;
        const step = e.shiftKey ? 0.1 : 0.02;
        const target = { ArrowRight: p + step, ArrowUp: p + step, ArrowLeft: p - step, ArrowDown: p - step, Home: 0, End: 1 }[e.key];
        if (target === undefined) return;
        e.preventDefault();
        player.scrub(target);
      }}
      className="relative h-14 min-w-0 grow cursor-ew-resize touch-none rounded-md select-none focus-visible:outline-offset-4"
    >
      <canvas ref={dimRef} className="absolute inset-0 h-full w-full opacity-30" />
      <canvas ref={litRef} className="absolute inset-0 h-full w-full" style={{ clipPath: "inset(0 100% 0 0)" }} />
      <div
        ref={headRef}
        className="absolute inset-y-0 -left-[1.5px] w-[3px] rounded-full bg-ink shadow-[0_0_0_3px_var(--surface)]"
      />
    </div>
  );
}

function drawThreads(canvas: HTMLCanvasElement, scene: Scene, w: number, h: number) {
  const dpr = Math.max(window.devicePixelRatio, 1);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);
  ctx.lineCap = "round";

  const { rows, threads } = scene;
  const { ease } = EASINGS[scene.easing];
  const gap = Math.min((h - 4) / Math.max(rows.before, rows.after), 5.5);
  const last = Math.max(rows.after - 1, 1);
  ctx.lineWidth = clamp(gap * 0.42, 0.75, 1.75);

  // Both sides are centred, exactly like the window they stand for.
  const topAt = (p: number) => (h - lerp(rows.before, rows.after, growPhase(p, ease)) * gap) / 2;
  const STEPS = 72;
  const trace = (from: number, to: number, y: (p: number) => number) => {
    ctx.beginPath();
    for (let i = 0; i <= STEPS; i++) {
      const p = lerp(from, to, i / STEPS);
      ctx[i ? "lineTo" : "moveTo"](p * w, topAt(p) + (y(p) + 0.5) * gap);
    }
    ctx.stroke();
  };
  const fade = (color: string, stops: [number, number][]) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    for (const [at, alpha] of stops) g.addColorStop(at, `rgba(${hexToRgb(color).join()},${alpha})`);
    return g;
  };

  const { add, del } = getTheme(scene.theme);
  const [outStart, outEnd] = PHASES.out;
  const [inStart] = PHASES.in;
  for (const { from, to, color } of threads) {
    if (from !== null && to !== null) {
      ctx.strokeStyle = color;
      trace(0, 1, (p) => lerp(from, to, movePhase(p, to / last, ease)));
    } else if (from !== null) {
      ctx.strokeStyle = fade(del, [[outStart, 1], [outEnd, 0]]);
      trace(0, outEnd, () => from);
    } else if (to !== null) {
      ctx.strokeStyle = fade(add, [[inStart, 0], [Math.min(inStart + 0.3, 1), 1]]);
      trace(inStart, 1, () => to);
    }
  }
}
