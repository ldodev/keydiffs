"use client";

import { ArrowDown01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import clsx from "clsx";
import {
  Popover as RadixPopover,
  Slider as RadixSlider,
  Switch as RadixSwitch,
  ToggleGroup,
  Tooltip as RadixTooltip,
} from "radix-ui";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { parseHex } from "@/lib/color";

export function Tooltip({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <RadixTooltip.Root>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          sideOffset={8}
          className="rise z-50 rounded-lg bg-ink px-2.5 py-1 text-xs font-medium text-bg shadow-float"
        >
          {label}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  );
}

export function Panel({
  trigger,
  children,
  align = "end",
  side = "top",
  className,
  ...root
}: {
  trigger: ReactNode;
  children: ReactNode;
  align?: "start" | "center" | "end";
  side?: "top" | "bottom";
  className?: string;
} & Pick<ComponentProps<typeof RadixPopover.Root>, "open" | "onOpenChange">) {
  return (
    <RadixPopover.Root {...root}>
      <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          align={align}
          side={side}
          sideOffset={12}
          collisionPadding={12}
          className={clsx(
            "pop z-40 rounded-2xl border border-line bg-surface shadow-float outline-none",
            className,
          )}
        >
          {children}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  );
}

export const PanelClose = RadixPopover.Close;

/** The quiet buttons in the dock that open a panel. */
export function DockButton({ icon, children, ...props }: { icon: ReactNode } & ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className="group flex h-9 shrink-0 items-center gap-2 rounded-[10px] pr-2 pl-2.5 font-medium text-soft transition-colors hover:bg-hover hover:text-ink data-[state=open]:bg-raised data-[state=open]:text-ink"
    >
      {icon}
      <span className="whitespace-nowrap">{children}</span>
      <HugeiconsIcon
        icon={ArrowDown01Icon}
        size={14}
        strokeWidth={2}
        className="-ml-0.5 opacity-60 transition-transform duration-200 group-data-[state=open]:rotate-180"
      />
    </button>
  );
}

export function Field({ label, value, children }: { label: string; value?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="font-medium">{label}</span>
        {value !== undefined && <span className="text-soft tabular-nums">{value}</span>}
      </div>
      {children}
    </div>
  );
}

export function Choices<T extends string>({
  label,
  value,
  onChange,
  options,
  columns,
  className,
  itemClassName,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly { id: T; content: ReactNode; label?: string }[];
  /** Wraps onto more rows. Without it, everything sits on one. */
  columns?: number;
  className?: string;
  itemClassName?: string;
}) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value}
      onValueChange={(next) => next && onChange(next as T)}
      className={clsx("grid gap-1 rounded-xl bg-raised p-1", !columns && "auto-cols-fr grid-flow-col", className)}
      style={columns ? { gridTemplateColumns: `repeat(${columns}, 1fr)` } : undefined}
    >
      {options.map((option) => (
        <ToggleGroup.Item
          key={option.id}
          value={option.id}
          aria-label={option.label}
          className={clsx(
            "flex h-8 items-center justify-center rounded-lg px-3 font-medium text-soft transition-colors hover:text-ink",
            "data-[state=on]:bg-surface data-[state=on]:text-ink data-[state=on]:shadow-[0_0_0_1px_var(--line),0_1px_3px_rgb(0_0_0/0.14)]",
            itemClassName,
          )}
        >
          {option.content}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

export function Slider({
  label,
  value,
  onChange,
  range: [min, max],
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  range: readonly [number, number];
}) {
  return (
    <RadixSlider.Root
      min={min}
      max={max}
      step={0.1}
      value={[value]}
      onValueChange={([next]) => onChange(Math.round(next * 10) / 10)}
      className="group relative flex h-5 touch-none items-center select-none"
    >
      <RadixSlider.Track className="relative h-1.5 grow rounded-full bg-raised">
        <RadixSlider.Range className="absolute h-full rounded-full bg-ink" />
      </RadixSlider.Track>
      <RadixSlider.Thumb
        aria-label={label}
        className="block size-4 rounded-full border-[3px] border-ink bg-surface shadow-[0_0_0_3px_var(--surface)] transition-transform hover:scale-110"
      />
    </RadixSlider.Root>
  );
}

/** A swatch that opens the system picker, beside a hex code you can paste over. */
export function ColorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  // What's being typed, which isn't always a colour yet.
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="flex h-10 min-w-0 grow basis-0 items-center gap-2 rounded-xl bg-raised px-2">
      <span
        className="relative size-6 shrink-0 rounded-md shadow-[inset_0_0_0_1px_rgb(127_127_127/0.35)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent"
        style={{ background: value }}
      >
        <input
          type="color"
          aria-label={label}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute inset-0 size-full cursor-pointer opacity-0"
        />
      </span>
      <input
        aria-label={`${label} hex code`}
        value={draft ?? value}
        spellCheck={false}
        autoComplete="off"
        maxLength={9}
        onFocus={(e) => e.target.select()}
        onChange={(e) => {
          setDraft(e.target.value);
          const hex = parseHex(e.target.value);
          if (hex) onChange(hex);
        }}
        onBlur={() => setDraft(null)}
        className="w-full min-w-0 rounded-md bg-transparent px-1 py-0.5 tabular-nums"
      />
    </div>
  );
}

export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex h-9 items-center justify-between gap-6">
      <label htmlFor={id} className="grow cursor-pointer font-medium">
        {label}
      </label>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onChange}
        className="h-5 w-[34px] rounded-full bg-line-strong p-0.5 transition-colors data-[state=checked]:bg-ink"
      >
        <RadixSwitch.Thumb className="block size-4 rounded-full bg-knob shadow-sm transition-[translate,background-color] duration-200 ease-out-soft data-[state=checked]:translate-x-3.5 data-[state=checked]:bg-surface" />
      </RadixSwitch.Root>
    </div>
  );
}
