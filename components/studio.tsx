"use client";

import { BookOpen01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Tooltip as RadixTooltip } from "radix-ui";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { cleanCode } from "@/lib/clean";
import { detectLanguage } from "@/lib/detect";
import type { FontId } from "@/lib/font-names";
import { CODE_FONTS, loadFonts, UI_FONT } from "@/lib/fonts";
import { loadHighlighter, themeColors, tokenize } from "@/lib/highlight";
import { languageFromFilename, type LangId } from "@/lib/languages";
import { countChanges } from "@/lib/morph";
import { openPicture, restorePicture, savePicture, type Picture } from "@/lib/picture";
import { Player, type Mode, type Side } from "@/lib/player";
import { DEFAULTS, fromSample, restore, save, type Look, type Project, type Saved } from "@/lib/project";
import { SAMPLES } from "@/lib/samples";
import { buildScene, forgetMetrics, type Backdrop, type Scene } from "@/lib/scene";
import type { Stats } from "@/lib/stats";
import { getTheme, type ThemeId } from "@/lib/themes";
import { Command } from "./command";
import { Dock } from "./dock";
import { ExportButton } from "./export-button";
import { Links } from "./links";
import { Logo } from "./logo";
import { Stage } from "./stage";
import { Timeline } from "./timeline";
import { Panel, PanelClose } from "./ui";

const never = () => () => {};

/** Server and first paint use the defaults; then saved work takes over. */
export function Studio({ stats }: { stats: Stats }) {
  const hydrated = useSyncExternalStore(never, () => true, () => false);
  return <Workspace key={String(hydrated)} live={hydrated} stats={stats} />;
}

const other = (side: Side): Side => (side === "before" ? "after" : "before");
const prefersStillness = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const hasKeyboard = () => matchMedia("(pointer: fine)").matches;

/** Cross-fades the page around a change, where the browser knows how. */
function withFade(change: () => void) {
  if (!document.startViewTransition || prefersStillness() || document.hidden) return change();
  document.startViewTransition(() => flushSync(change));
}

type Assets = { lang: LangId; theme: ThemeId; font: FontId };

/** Holds on to the last look that's fully loaded, so nothing ever flashes. */
function useAssets(lang: LangId, theme: ThemeId, font: FontId, live: boolean) {
  const [assets, setAssets] = useState<Assets | null>(null);
  const [failed, setFailed] = useState(false);
  const shown = useRef<Assets | null>(null);

  useEffect(() => {
    if (!live) return;
    let current = true;
    Promise.all([loadHighlighter(lang, theme), loadFonts(font)]).then(
      () => {
        if (!current) return;
        forgetMetrics();
        const apply = () => {
          setFailed(false);
          setAssets((shown.current = { lang, theme, font }));
        };
        if (shown.current && shown.current.theme !== theme) withFade(apply);
        else apply();
      },
      () => current && setFailed(true),
    );
    return () => void (current = false);
  }, [lang, theme, font, live]);

  return { assets, failed };
}

/** The backdrop image. Undefined until storage has been checked for one. */
function usePicture(live: boolean) {
  const [picture, setPicture] = useState<Picture | null>();
  useEffect(() => {
    // An image picked in the meantime wins over the saved one.
    if (live) restorePicture().then((saved) => setPicture((now) => now ?? saved));
  }, [live]);
  return [picture, setPicture] as const;
}

function Workspace({ live, stats }: { live: boolean; stats: Stats }) {
  const [{ project, look }, setSaved] = useState<Saved>(() => (live ? restore() : DEFAULTS));
  const [player] = useState(() => new Player());
  const mode = useSyncExternalStore(player.subscribe, player.getMode, () => "before" as Mode);
  const side: Side | null = mode === "before" || mode === "after" ? mode : null;
  const [exporting, setExporting] = useState(false);
  const [undo, setUndo] = useState<Project | null>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  const [picture, setPicture] = usePicture(live);
  // The saved image can go missing, for instance when site data is cleared.
  const style = look.backdrop === "image" && picture === null ? DEFAULTS.look.backdrop : look.backdrop;

  const patchProject = (patch: Partial<Project>) =>
    setSaved((s) => ({ ...s, project: { ...s.project, ...patch } }));
  const patchLook = (patch: Partial<Look>) => {
    const apply = () => setSaved((s) => ({ ...s, look: { ...s.look, ...patch } }));
    if (patch.frame) withFade(apply);
    else apply();
  };

  const pickImage = async (file: File) => {
    const next = await openPicture(file);
    setPicture(next);
    patchLook({ backdrop: "image" });
    void savePicture(file);
  };

  const detected = useMemo(
    () => languageFromFilename(project.filename) ?? detectLanguage(project.before || project.after),
    [project.filename, project.before, project.after],
  );
  const { assets, failed } = useAssets(
    project.lang === "auto" ? detected : project.lang,
    look.theme,
    look.font,
    live,
  );

  const { before, after, filename } = project;
  const { frame, color, gradientFrom, gradientTo, easing, titleBar, lineNumbers, diffColors, hold, morph, loopBack } = look;
  // Null while the saved image is still loading.
  const backdrop = useMemo<Backdrop | null>(() => {
    if (style === "color") return { style, color };
    if (style === "gradient") return { style, from: gradientFrom, to: gradientTo };
    if (style === "image") return picture ? { style, picture } : null;
    return { style };
  }, [style, color, gradientFrom, gradientTo, picture]);
  // Tokenised apart, so typing on one side doesn't redo the other.
  const beforeTokens = useMemo(() => assets && tokenize(before, assets.lang, assets.theme), [assets, before]);
  const afterTokens = useMemo(() => assets && tokenize(after, assets.lang, assets.theme), [assets, after]);
  const scene = useMemo<Scene | null>(() => {
    if (!assets || !beforeTokens || !afterTokens || !backdrop) return null;
    const { theme, font } = assets;
    return buildScene({
      before: beforeTokens,
      after: afterTokens,
      ...themeColors(theme),
      theme,
      frame,
      backdrop,
      easing,
      filename,
      titleBar,
      lineNumbers,
      diffColors,
      codeFont: CODE_FONTS[font].family,
      uiFont: UI_FONT,
    });
  }, [assets, beforeTokens, afterTokens, filename, frame, backdrop, easing, titleBar, lineNumbers, diffColors]);

  const timing = useMemo(() => ({ hold, morph, loopBack }), [hold, morph, loopBack]);
  const changes = useMemo(() => countChanges(before, after), [before, after]);

  useEffect(() => player.setTiming(timing), [player, timing]);
  useEffect(() => () => player.stop(), [player]);
  useEffect(() => {
    if (live) save({ project, look });
  }, [live, project, look]);

  // The app wears the theme's colours.
  const worn = assets?.theme ?? look.theme;
  useLayoutEffect(() => {
    const { mode, hue, accent, add, del } = getTheme(worn);
    const root = document.documentElement;
    root.dataset.mode = mode;
    for (const [name, value] of Object.entries({ hue, accent, add, del })) {
      root.style.setProperty(`--${name}`, String(value));
    }
  }, [worn]);

  // Show the trick once everything has loaded.
  const ready = scene !== null;
  const untouchedAtStart = useRef(project.untouched);
  useEffect(() => {
    if (ready && untouchedAtStart.current && !prefersStillness()) player.play({ fromStart: true });
  }, [ready, player]);

  const edit = (next: Side, { select = false, force = false } = {}) => {
    flushSync(() => player.goTo(next));
    // On a phone, focusing would throw the keyboard over the preview.
    if (!force && !hasKeyboard()) return;
    editorRef.current?.focus({ preventScroll: true });
    if (select) editorRef.current?.select();
  };

  /** Paste Before, land on After. Paste After, watch it play. */
  const fill = (target: Side, raw: string) => {
    const code = cleanCode(raw);
    if (!code) return;
    if (project.untouched) {
      flushSync(() =>
        patchProject({
          before: code,
          after: code,
          filename: "",
          lang: "auto",
          untouched: false,
          awaiting: other(target),
        }),
      );
      edit(other(target), { select: true, force: true });
      return;
    }
    if (project.awaiting !== target) setUndo(project);
    flushSync(() => patchProject({ [target]: code, awaiting: null }));
    player.play({ fromStart: true });
  };

  const loadSample = (sample: (typeof SAMPLES)[number]) => {
    if (!project.untouched) setUndo(project);
    flushSync(() => patchProject(fromSample(sample)));
    player.play({ fromStart: true });
  };

  // One listener that always sees the latest state.
  const keys = useRef<{ paste: (e: ClipboardEvent) => void; press: (e: KeyboardEvent) => void }>(null);
  useEffect(() => {
    const typing = (e: Event) =>
      e.target instanceof HTMLElement && e.target.closest("input, textarea, [contenteditable]") !== null;
    keys.current = {
      paste: (e) => {
        const text = e.clipboardData?.getData("text/plain");
        if (!text || typing(e)) return;
        e.preventDefault();
        fill(project.untouched ? "before" : (project.awaiting ?? player.nearestSide), text);
      },
      press: (e) => {
        const command = e.metaKey || e.ctrlKey;
        if (command && e.key === "Enter") {
          e.preventDefault();
          player.toggle();
        } else if (command && e.key.toLowerCase() === "e") {
          e.preventDefault();
          setExporting(true);
        } else if (e.key === " " && !command && !typing(e)) {
          if (e.target instanceof HTMLElement && e.target.closest("button, [role=dialog], [role=switch]")) return;
          e.preventDefault();
          player.toggle();
        }
      },
    };
  });
  useEffect(() => {
    const paste = (e: ClipboardEvent) => keys.current?.paste(e);
    const press = (e: KeyboardEvent) => keys.current?.press(e);
    document.addEventListener("paste", paste);
    document.addEventListener("keydown", press);
    return () => {
      document.removeEventListener("paste", paste);
      document.removeEventListener("keydown", press);
    };
  }, []);

  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => clearTimeout(timer);
  }, [undo]);

  return (
    <RadixTooltip.Provider delayDuration={250} skipDelayDuration={400}>
      <div className="flex h-dvh min-h-[560px] flex-col">
        <header className="relative flex h-[60px] shrink-0 items-center gap-2.5 px-4 sm:px-6">
          <Logo />
          <h1 className="text-[17px] font-semibold tracking-[-0.02em]">KeyDiffs</h1>
          <p className="mt-0.5 ml-1.5 hidden text-soft min-[900px]:block">Turn a code diff into a video</p>
          {/* In the middle, or just left of it when the links would open into it. */}
          <Command className="absolute left-[min(50%,100%-664px)] hidden -translate-x-1/2 min-[1080px]:flex" />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <Links stats={stats} />
            <Examples onPick={loadSample} />
            <a
              href="https://keydiffs.com/docs"
              target="_blank"
              rel="noreferrer"
              className="hidden h-9 items-center rounded-[10px] px-3 font-medium text-soft transition-colors hover:bg-hover hover:text-ink sm:flex"
            >
              Docs
            </a>
            <ExportButton
              scene={scene}
              timing={timing}
              open={exporting}
              onOpenChange={setExporting}
              onStart={() => player.pause()}
            />
          </div>
        </header>

        <main className="flex min-h-0 grow flex-col">
          <div className="min-h-0 grow px-4 pt-1 sm:px-6">
            <Stage
              scene={scene}
              frame={frame}
              theme={worn}
              player={player}
              side={side}
              code={side === "after" ? after : before}
              filename={filename}
              editorRef={editorRef}
              onCode={(code) => side && patchProject({ [side]: code, untouched: false, awaiting: null })}
              onFilename={(name) => patchProject({ filename: name })}
              onPaste={(text, replacesAll) => {
                if (!side || !text.trim()) return false;
                const takesOver = project.untouched || project.awaiting === side;
                if (!takesOver && !(replacesAll && !project[side])) return false;
                fill(side, text);
                return true;
              }}
              onWake={() => edit(player.nearestSide, { force: true })}
            />
          </div>

          <Coach
            project={project}
            mode={mode}
            scene={scene}
            failed={failed}
            onUndo={undo ? () => (patchProject(undo), setUndo(null)) : null}
          />

          <div className="px-3 pb-3 sm:px-6 sm:pb-6">
            <div className="mx-auto max-w-[1080px] rounded-[20px] border border-line bg-surface shadow-float">
              <div className="flex p-2.5">
                <Timeline scene={scene} player={player} mode={mode} changes={changes} onSide={(next) => edit(next)} />
              </div>
              <div className="mx-2.5 h-px bg-line" />
              <Dock
                look={{ ...look, backdrop: style }}
                onLook={patchLook}
                picture={picture ?? null}
                onImage={pickImage}
                lang={project.lang}
                detected={detected}
                onLang={(lang) => patchProject({ lang })}
              />
            </div>
          </div>
        </main>
      </div>
    </RadixTooltip.Provider>
  );
}

function Examples({ onPick }: { onPick: (sample: (typeof SAMPLES)[number]) => void }) {
  return (
    <Panel
      side="bottom"
      className="w-64 p-1.5"
      trigger={
        <button
          type="button"
          className="flex h-9 items-center gap-2 rounded-[10px] px-3 font-medium text-soft transition-colors hover:bg-hover hover:text-ink data-[state=open]:bg-raised data-[state=open]:text-ink"
        >
          <HugeiconsIcon icon={BookOpen01Icon} size={16} strokeWidth={1.8} />
          <span className="max-sm:sr-only">Examples</span>
        </button>
      }
    >
      {SAMPLES.map((sample) => (
        <PanelClose asChild key={sample.id}>
          <button
            type="button"
            onClick={() => onPick(sample)}
            className="flex h-9 w-full items-center rounded-[10px] px-2.5 text-left font-medium hover:bg-hover focus-visible:bg-hover focus-visible:outline-none"
          >
            {sample.name}
          </button>
        </PanelClose>
      ))}
    </Panel>
  );
}

const Key = ({ children }: { children: string }) => (
  <kbd className="rounded-[5px] border border-line-strong px-1.5 py-px font-sans text-xs font-medium text-ink">
    {children}
  </kbd>
);

/** One line under the picture that says the next useful thing, or nothing. */
function Coach({
  project,
  mode,
  scene,
  failed,
  onUndo,
}: {
  project: Project;
  mode: Mode;
  scene: Scene | null;
  failed: boolean;
  onUndo: (() => void) | null;
}) {
  // Null on touch screens, which have no shortcut to teach.
  const paste = useSyncExternalStore(
    never,
    () => (hasKeyboard() ? (/Mac/.test(navigator.platform) ? "⌘V" : "Ctrl V") : null),
    () => "⌘V",
  );
  const same = project.before === project.after;
  const lines = scene ? Math.max(scene.rows.before, scene.rows.after) : 0;
  // Below roughly this share of the frame, code stops being readable on a phone.
  const tiny = scene ? scene.size / Math.min(scene.frame.w, scene.frame.h) < 0.0185 : false;

  let id = "none";
  let message = null;
  if (failed) {
    id = "failed";
    message = "Couldn’t load that theme or language. Check your connection and pick it again.";
  } else if (onUndo) {
    id = "undo";
    message = (
      <>
        Replaced your code.
        <button type="button" onClick={onUndo} className="font-semibold text-ink underline underline-offset-2">
          Undo
        </button>
      </>
    );
  } else if (project.untouched) {
    id = "paste";
    message = paste ? (
      <>
        <Key>{paste}</Key> to paste your own Before code
      </>
    ) : (
      "Tap the code to paste your own"
    );
  } else if (project.awaiting) {
    id = "awaiting";
    const next = project.awaiting === "after" ? "After" : "Before";
    message = (
      <>
        Now {paste ? <Key>{paste}</Key> : "paste"} your {next} code, or edit this copy
      </>
    );
  } else if (same && project.before) {
    id = "same";
    message = "Before and After are the same. Change one to see it move.";
  } else if (tiny && mode !== "play") {
    id = "tiny";
    message =
      lines > 30
        ? `${lines} lines will look small on a phone. Under 30 reads best.`
        : "Long lines will look small on a phone. Wrapping them helps.";
  }

  return (
    <div className="flex h-11 shrink-0 items-center justify-center px-4 text-soft" aria-live="polite">
      <div key={id} className="rise flex items-center gap-1.5 truncate">
        {message}
      </div>
    </div>
  );
}
