"use client";

import { ImageAdd02Icon, SlidersHorizontalIcon, SourceCodeIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import clsx from "clsx";
import { ToggleGroup } from "radix-ui";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { FontId } from "@/lib/font-names";
import { CODE_FONTS } from "@/lib/fonts";
import { getLanguage, LANGUAGES, type LangId } from "@/lib/languages";
import type { Picture } from "@/lib/picture";
import { LIMITS, type Look, type Project } from "@/lib/project";
import { BACKDROPS, FRAMES, type BackdropId, type FrameId } from "@/lib/scene";
import { THEMES, type Theme, type ThemeId } from "@/lib/themes";
import { EASINGS, type EasingId } from "@/lib/timeline";
import { Choices, ColorInput, DockButton, Field, Panel, PanelClose, Slider, Toggle, Tooltip } from "./ui";

type Props = {
  look: Look;
  onLook: (patch: Partial<Look>) => void;
  /** The backdrop image, if there is one. */
  picture: Picture | null;
  /** Rejects if the file can't be read as an image. */
  onImage: (file: File) => Promise<void>;
  lang: Project["lang"];
  detected: LangId;
  onLang: (lang: Project["lang"]) => void;
};

const keys = <T extends string>(record: Record<T, unknown>) => Object.keys(record) as T[];

export function Dock({ look, onLook, picture, onImage, lang, detected, onLang }: Props) {
  return (
    <div className="flex flex-col gap-2 p-2.5 lg:flex-row lg:items-center lg:gap-3">
      <ThemePicker value={look.theme} onChange={(theme) => onLook({ theme })} />
      <div className="hidden h-6 w-px bg-line lg:block" />
      <div className="no-scrollbar flex min-w-0 items-center gap-1 overflow-x-auto max-lg:-mx-2.5 max-lg:px-2.5 lg:shrink-0">
        <FramePicker value={look.frame} onChange={(frame) => onLook({ frame })} />
        <div className="mx-1.5 h-6 w-px shrink-0 bg-line" />
        <LanguagePicker value={lang} detected={detected} onChange={onLang} />
        <MotionPicker look={look} onLook={onLook} />
        <StylePicker look={look} onLook={onLook} picture={picture} onImage={onImage} />
      </div>
    </div>
  );
}

function ThemePicker({ value, onChange }: { value: ThemeId; onChange: (id: ThemeId) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector("[data-state=on]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [value]);

  return (
    <ToggleGroup.Root
      ref={ref}
      type="single"
      aria-label="Theme"
      value={value}
      onValueChange={(id) => id && onChange(id as ThemeId)}
      className="no-scrollbar flex min-w-0 grow gap-2 overflow-x-auto p-1 max-lg:-mx-2.5 max-lg:px-3.5 lg:gap-[7px] lg:max-[1140px]:[mask-image:linear-gradient(to_right,black_calc(100%-24px),transparent)]"
    >
      {THEMES.map((theme) => (
        <Tooltip key={theme.id} label={theme.name}>
          {/* The span keeps the tooltip's own data-state off the toggle. */}
          <span className="flex shrink-0">
            <ToggleGroup.Item
              value={theme.id}
              aria-label={theme.name}
              className="relative h-9 w-12 overflow-hidden rounded-lg shadow-[inset_0_0_0_1px_rgb(127_127_127/0.25)] transition-[box-shadow,scale] duration-150 ease-out-soft hover:scale-105 lg:h-7 lg:w-[34px] data-[state=on]:shadow-[0_0_0_2px_var(--surface),0_0_0_4px_var(--ink)]"
              style={swatch(theme)}
            >
              <span
                className="absolute inset-x-2 top-2 -bottom-1 flex flex-col gap-[3px] rounded-t-[4px] px-1.5 pt-1.5 lg:inset-x-[6px] lg:top-[6px] lg:px-1 lg:pt-[5px]"
                style={{ background: theme.swatch.bg }}
              >
                {theme.swatch.ink.map((color, i) => (
                  <span key={color} className="h-[2px] rounded-full" style={{ background: color, width: `${[62, 100, 45][i]}%` }} />
                ))}
              </span>
            </ToggleGroup.Item>
          </span>
        </Tooltip>
      ))}
    </ToggleGroup.Root>
  );
}

const swatch = ({ base, blobs }: Theme): CSSProperties => ({
  background: [
    ...[...blobs]
      .reverse()
      .map((b) => `radial-gradient(${b.rx * 100}% ${b.ry * 100}% at ${b.x * 100}% ${b.y * 100}%, ${b.color}, transparent)`),
    base,
  ].join(", "),
});

function FramePicker({ value, onChange }: { value: FrameId; onChange: (id: FrameId) => void }) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label="Frame"
      value={value}
      onValueChange={(id) => id && onChange(id as FrameId)}
      className="flex shrink-0 gap-0.5"
    >
      {keys(FRAMES).map((id) => {
        const { name, ratio, w, h } = FRAMES[id];
        const unit = 15 / Math.max(w, h);
        const rw = Math.round(w * unit);
        const rh = Math.round(h * unit);
        return (
          <Tooltip key={id} label={`${name} ${ratio}`}>
            <span className="flex">
              <ToggleGroup.Item
                value={id}
                aria-label={`${name}, ${ratio}`}
                className="grid size-9 place-items-center rounded-[10px] text-soft transition-colors hover:bg-hover hover:text-ink data-[state=on]:bg-raised data-[state=on]:text-ink"
              >
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
                  <rect
                    x={(18 - rw) / 2}
                    y={(18 - rh) / 2}
                    width={rw}
                    height={rh}
                    rx="2.25"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  />
                </svg>
              </ToggleGroup.Item>
            </span>
          </Tooltip>
        );
      })}
    </ToggleGroup.Root>
  );
}

function LanguagePicker({
  value,
  detected,
  onChange,
}: {
  value: Project["lang"];
  detected: LangId;
  onChange: (lang: Project["lang"]) => void;
}) {
  const options: { id: Project["lang"]; name: string; note?: string }[] = [
    { id: "auto", name: "Detect", note: getLanguage(detected).name },
    ...LANGUAGES,
  ];
  return (
    <Panel
      className="thin-scrollbar max-h-[min(340px,60dvh)] w-56 overflow-y-auto p-1.5"
      trigger={
        <DockButton aria-label="Language" icon={<HugeiconsIcon icon={SourceCodeIcon} size={17} strokeWidth={1.8} />}>
          {getLanguage(value === "auto" ? detected : value).name}
        </DockButton>
      }
    >
      {options.map((option) => (
        <PanelClose asChild key={option.id}>
          <button
            type="button"
            aria-pressed={option.id === value}
            onClick={() => onChange(option.id)}
            className="flex h-8 w-full items-center rounded-[10px] px-2.5 text-left font-medium hover:bg-hover focus-visible:bg-hover focus-visible:outline-none aria-pressed:bg-raised"
          >
            {option.name}
            {option.note && <span className="ml-1.5 font-normal text-soft">{option.note}</span>}
            {option.id === value && (
              <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.2} className="ml-auto" />
            )}
          </button>
        </PanelClose>
      ))}
    </Panel>
  );
}

const Curve = ({ id, w = 17, h = 17 }: { id: EasingId; w?: number; h?: number }) => {
  const pad = 2.5;
  const points = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40;
    const y = h - pad - 1 - EASINGS[id].ease(t) * (h - pad * 2 - 2);
    return `${(pad + t * (w - pad * 2)).toFixed(2)},${y.toFixed(2)}`;
  });
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} fill="none" aria-hidden>
      <polyline points={points.join(" ")} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

function MotionPicker({ look, onLook }: Pick<Props, "look" | "onLook">) {
  return (
    <Panel className="w-[300px] p-4" trigger={<DockButton icon={<Curve id={look.easing} />}>Motion</DockButton>}>
      <div className="flex flex-col gap-5">
        <Choices
          label="Easing"
          value={look.easing}
          onChange={(easing) => onLook({ easing })}
          itemClassName="h-[68px] flex-col gap-1"
          options={keys(EASINGS).map((id) => ({
            id,
            content: (
              <>
                <Curve id={id} w={34} h={26} />
                {EASINGS[id].name}
              </>
            ),
          }))}
        />
        <Field label="Morph" value={`${look.morph.toFixed(1)}s`}>
          <Slider label="Morph length" value={look.morph} range={LIMITS.morph} onChange={(morph) => onLook({ morph })} />
        </Field>
        <Field label="Pause on each side" value={`${look.hold.toFixed(1)}s`}>
          <Slider label="Pause length" value={look.hold} range={LIMITS.hold} onChange={(hold) => onLook({ hold })} />
        </Field>
        <div className="-mt-1 border-t border-line pt-3 -mb-1.5">
          <Toggle label="Loop back to Before" checked={look.loopBack} onChange={(loopBack) => onLook({ loopBack })} />
        </div>
      </div>
    </Panel>
  );
}

type StyleProps = Pick<Props, "look" | "onLook" | "picture" | "onImage">;

function BackdropPicker({ look, onLook, picture, onImage }: StyleProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [failed, setFailed] = useState(false);

  const open = async (file: File) => {
    setFailed(false);
    try {
      await onImage(file);
    } catch {
      setFailed(true);
    }
  };

  return (
    <Field label="Backdrop">
      <div className="flex flex-col gap-2">
        <Choices<BackdropId>
          label="Backdrop"
          columns={3}
          value={look.backdrop}
          onChange={(backdrop) => {
            setFailed(false);
            // Nothing to show yet, so ask for the image first.
            if (backdrop === "image" && !picture) fileRef.current?.click();
            else onLook({ backdrop });
          }}
          options={keys(BACKDROPS).map((id) => ({ id, content: BACKDROPS[id] }))}
        />
        {look.backdrop === "color" && (
          <ColorInput label="Backdrop colour" value={look.color} onChange={(color) => onLook({ color })} />
        )}
        {look.backdrop === "gradient" && (
          <div className="flex gap-2">
            <ColorInput
              label="Gradient start"
              value={look.gradientFrom}
              onChange={(gradientFrom) => onLook({ gradientFrom })}
            />
            <ColorInput label="Gradient end" value={look.gradientTo} onChange={(gradientTo) => onLook({ gradientTo })} />
          </div>
        )}
        {look.backdrop === "image" && picture && (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group flex h-10 items-center gap-2.5 rounded-xl bg-raised pr-3 pl-2 text-left"
          >
            <span
              className="h-6 w-9 shrink-0 rounded-md bg-cover bg-center shadow-[inset_0_0_0_1px_rgb(127_127_127/0.35)]"
              style={{ backgroundImage: `url(${picture.thumb})` }}
            />
            <span className="min-w-0 grow truncate">{picture.name}</span>
            <span className="flex shrink-0 items-center gap-1.5 font-medium text-soft transition-colors group-hover:text-ink">
              <HugeiconsIcon icon={ImageAdd02Icon} size={16} strokeWidth={1.8} />
              Replace
            </span>
          </button>
        )}
        {failed && (
          <p role="alert" className="rounded-xl bg-del/12 px-3 py-2 text-ink">
            Couldn’t open that image. Try a PNG or JPEG.
          </p>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          aria-label="Backdrop image"
          onChange={(e) => {
            const file = e.target.files?.[0];
            // Cleared so picking the same file again still counts as a change.
            e.target.value = "";
            if (file) void open(file);
          }}
        />
      </div>
    </Field>
  );
}

function StylePicker({ look, onLook, picture, onImage }: StyleProps) {
  return (
    <Panel
      className="thin-scrollbar max-h-(--radix-popover-content-available-height) w-[300px] overflow-y-auto p-4"
      trigger={
        <DockButton icon={<HugeiconsIcon icon={SlidersHorizontalIcon} size={17} strokeWidth={1.8} />}>Style</DockButton>
      }
    >
      <div className="flex flex-col gap-5">
        <BackdropPicker look={look} onLook={onLook} picture={picture} onImage={onImage} />
        <Field label="Font">
          <div role="group" aria-label="Font" className="-mx-1.5 flex flex-col">
            {keys(CODE_FONTS).map((id: FontId) => (
              <button
                key={id}
                type="button"
                aria-pressed={look.font === id}
                onClick={() => onLook({ font: id })}
                className={clsx(
                  "flex h-8 items-center justify-between rounded-[10px] px-1.5 text-left hover:bg-hover",
                  look.font === id ? "text-ink" : "text-soft",
                )}
                style={{ fontFamily: CODE_FONTS[id].family }}
              >
                {CODE_FONTS[id].name}
                {look.font === id && <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.2} />}
              </button>
            ))}
          </div>
        </Field>
        <div className="-mt-1 -mb-1.5 border-t border-line pt-3">
          <Toggle label="Highlight changes" checked={look.diffColors} onChange={(diffColors) => onLook({ diffColors })} />
          <Toggle label="Title bar" checked={look.titleBar} onChange={(titleBar) => onLook({ titleBar })} />
          <Toggle label="Line numbers" checked={look.lineNumbers} onChange={(lineNumbers) => onLook({ lineNumbers })} />
        </div>
      </div>
    </Panel>
  );
}
