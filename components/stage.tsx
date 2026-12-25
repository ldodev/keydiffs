"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import type { Player, Side } from "@/lib/player";
import { getBackdrop, renderScene, titleFont } from "@/lib/render";
import { codeOrigin, FRAMES, windowHeight, type FrameId, type Scene } from "@/lib/scene";
import { getTheme, type ThemeId } from "@/lib/themes";

type Props = {
  scene: Scene | null;
  frame: FrameId;
  theme: ThemeId;
  player: Player;
  /** The side being edited, or null while the animation is moving. */
  side: Side | null;
  code: string;
  filename: string;
  editorRef: RefObject<HTMLTextAreaElement | null>;
  onCode: (code: string) => void;
  onFilename: (name: string) => void;
  /** Returns true if it took the paste over. */
  onPaste: (text: string, replacesAll: boolean) => boolean;
  onWake: () => void;
};

/** Sharp enough for any screen without asking the GPU for a 5K canvas. */
const MAX_WIDTH = 2560;

export function Stage(props: Props) {
  const { scene, frame, theme, player, side, onWake } = props;
  const { w, h } = FRAMES[frame];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ width: number; pixels: number } | null>(null);

  useEffect(() => {
    const el = boxRef.current!;
    const measure = () => {
      const width = el.clientWidth;
      const pixels = Math.min(Math.round(width * Math.max(devicePixelRatio, 1)), MAX_WIDTH);
      setBox((old) => (old?.width === width && old.pixels === pixels ? old : { width, pixels }));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // A layout effect, so typed letters and the caret land in the same paint.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !scene || !box?.pixels) return;
    const width = box.pixels;
    const height = Math.round((width * scene.frame.h) / scene.frame.w);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext("2d", { alpha: false })!;
    const backdrop = getBackdrop(scene.theme, scene.backdrop, width, height);
    const draw = (state: Parameters<typeof renderScene>[2]) =>
      renderScene(ctx, scene, state, width / scene.frame.w, backdrop);
    draw(player.state);
    return player.onFrame(draw);
  }, [scene, box, player]);

  return (
    <div className="grid h-full w-full place-items-center [container-type:size]">
      <div
        ref={boxRef}
        className="relative overflow-hidden rounded-xl shadow-stage"
        style={
          {
            width: `min(100cqw, calc(100cqh * ${w} / ${h}))`,
            aspectRatio: `${w} / ${h}`,
            background: getTheme(theme).base,
            viewTransitionName: "stage",
          } as CSSProperties
        }
      >
        <canvas ref={canvasRef} className="block h-full w-full" />
        {scene && box && side && <Editor {...props} key={side} scene={scene} side={side} zoom={box.width / w} />}
        {scene && !side && (
          <button
            type="button"
            aria-label="Stop and edit the code"
            onClick={onWake}
            className="absolute inset-0 cursor-text focus-visible:outline-offset-[-2px]"
          />
        )}
      </div>
    </div>
  );
}

/** Real text fields laid exactly over the picture, so the picture is editable. */
function Editor({
  scene,
  side,
  zoom,
  code,
  filename,
  editorRef,
  onCode,
  onFilename,
  onPaste,
}: Omit<Props, "scene" | "side"> & { scene: Scene; side: Side; zoom: number }) {
  const [focused, setFocused] = useState(false);
  const { win, size, row, cell } = scene;
  const rows = scene.rows[side];
  const origin = codeOrigin(scene, rows);
  const height = windowHeight(scene, rows);
  const top = (scene.frame.h - height) / 2;
  const name = side === "before" ? "Before" : "After";

  return (
    <div
      className="absolute top-0 left-0 origin-top-left"
      style={
        {
          width: scene.frame.w,
          height: scene.frame.h,
          transform: `scale(${zoom})`,
          "--ghost": `color-mix(in srgb, ${scene.fg} 42%, transparent)`,
        } as CSSProperties
      }
    >
      <div
        aria-hidden
        className="pointer-events-none absolute transition-opacity duration-200"
        style={{
          left: win.x,
          top,
          width: win.w,
          height,
          borderRadius: win.radius,
          boxShadow: `0 0 0 ${2 / zoom}px var(--accent)`,
          opacity: focused ? 0.6 : 0,
        }}
      />
      {scene.titleBar && (
        <input
          value={filename}
          onChange={(e) => onFilename(e.target.value)}
          aria-label="File name"
          placeholder="untitled"
          spellCheck={false}
          autoComplete="off"
          maxLength={48}
          className="ghost-input absolute text-center"
          style={{
            left: win.x + win.w * 0.2,
            top: top + size * 0.08,
            width: win.w * 0.6,
            height: win.title,
            font: titleFont(scene),
          }}
        />
      )}
      {/* Clicking anywhere in the window should put the caret in the code. */}
      <div
        className="absolute cursor-text"
        style={{ left: win.x, top: top + win.title, width: win.w, height: height - win.title }}
        onMouseDown={(e) => {
          if (e.target !== e.currentTarget) return;
          e.preventDefault();
          editorRef.current?.focus();
        }}
      >
        <textarea
          ref={editorRef}
          value={code}
          aria-label={`${name} code`}
          placeholder={`Paste your ${name} code`}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          wrap="off"
          onChange={(e) => onCode(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onScroll={(e) => e.currentTarget.scrollTo(0, 0)}
          onPaste={(e) => {
            const field = e.currentTarget;
            const text = e.clipboardData.getData("text/plain");
            const all = field.selectionStart === 0 && field.selectionEnd === field.value.length;
            if (onPaste(text, all)) e.preventDefault();
            else if (/[\t\r]/.test(text)) {
              e.preventDefault();
              insert(text.replace(/\r\n?/g, "\n").replace(/\t/g, "  "));
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.blur();
            if (e.key !== "Tab" || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey) return;
            e.preventDefault();
            insert("  ");
          }}
          className="ghost-input absolute block overflow-hidden whitespace-pre"
          style={{
            left: origin.x - win.x,
            top: origin.y - top - win.title,
            width: win.x + win.w - origin.x - win.padX + cell * 2,
            height: rows * row,
            fontFamily: scene.codeFont,
            fontSize: size,
            lineHeight: `${row}px`,
            tabSize: 2,
          }}
        />
      </div>
    </div>
  );
}

/** Deprecated, but still the only way to insert text that Undo understands. */
function insert(text: string) {
  document.execCommand("insertText", false, text);
}
