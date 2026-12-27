import { GithubIcon, NewTwitterIcon, NpmIcon, StarIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import type { Stats } from "@/lib/stats";
import luke from "./luke.jpg";

/** Everything in a link moves on this one clock, so its parts stay together. */
export const GLIDE = "duration-[450ms] ease-[cubic-bezier(0.35,0.1,0.2,1)]";

const LINK =
  "group h-9 items-center rounded-[10px] px-0.5 sm:px-1.5 font-medium text-soft transition-colors duration-300 hover:bg-hover hover:text-ink focus-visible:text-ink";

/**
 * Who made this, the code, and the package. Pointing at one plays a small diff: what was
 * there leaves in red, what's new arrives in green, and the name slides out.
 */
export function Links({ stats: { stars, downloads } }: { stats: Stats }) {
  return (
    <div className="flex items-center">
      <a href="https://x.com/luke_o" target="_blank" rel="noreferrer" aria-label="@luke_o on X" className={`flex ${LINK}`}>
        <Face />
        <Name width={58}>@luke_o</Name>
      </a>
      <a
        href="https://github.com/ldodev/keydiffs"
        target="_blank"
        rel="noreferrer"
        aria-label={`KeyDiffs on GitHub${stars === null ? "" : `, ${plural(stars, "star")}`}`}
        // The smallest phones only have room for one.
        className={`hidden min-[350px]:flex ${LINK}`}
      >
        <Swap icon={GithubIcon} />
        <Name width={54}>GitHub</Name>
        {stars !== null && (
          <Count>
            {compact.format(stars)}
            <HugeiconsIcon icon={StarIcon} size={12} strokeWidth={2} />
          </Count>
        )}
      </a>
      <a
        href="https://www.npmjs.com/package/keydiffs"
        target="_blank"
        rel="noreferrer"
        aria-label={`KeyDiffs on npm${downloads === null ? "" : `, ${plural(downloads, "download")} a week`}`}
        className={`hidden md:flex ${LINK}`}
      >
        <Swap icon={NpmIcon} />
        <Name width={38}>npm</Name>
        {downloads !== null && <Count>{compact.format(downloads)}/wk</Count>}
      </a>
    </div>
  );
}

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const plural = (n: number, word: string) => `${n.toLocaleString("en")} ${word}${n === 1 ? "" : "s"}`;

/** Always showing, unlike the name. Screen readers get it from the link's label. */
function Count({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="flex items-center gap-1 pr-1 text-xs whitespace-nowrap tabular-nums max-sm:hidden">
      {children}
    </span>
  );
}

/** Two arcs that trade places around the picture, like the lines in the logo. */
function Face() {
  const arc = { cx: 16, cy: 16, r: 14.75, pathLength: 100, strokeWidth: 1.75, strokeLinecap: "round" } as const;
  return (
    <span className="relative grid size-8 shrink-0 place-items-center">
      <svg
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden
        className="arcs absolute inset-0 transition-[rotate] duration-700 ease-[cubic-bezier(0.35,0.1,0.2,1)] group-hover:rotate-180 group-focus-visible:rotate-180"
      >
        <circle {...arc} stroke="var(--del)" strokeDasharray="36 64" strokeDashoffset="-32" />
        <circle {...arc} stroke="var(--add)" strokeDasharray="36 64" strokeDashoffset="18" />
      </svg>
      {/* Already the right size, and the page has no server to resize it. */}
      <Image
        src={luke}
        alt=""
        width={24}
        height={24}
        unoptimized
        loading="eager"
        className={`rounded-full transition-[scale] ${GLIDE} group-hover:scale-110`}
      />
      <span className="absolute -right-0.5 -bottom-0.5 grid size-3.5 place-items-center rounded-full bg-bg text-ink">
        <HugeiconsIcon icon={NewTwitterIcon} size={9} strokeWidth={2.6} />
      </span>
    </span>
  );
}

function Swap({ icon: shape }: { icon: IconSvgElement }) {
  const icon = <HugeiconsIcon icon={shape} size={18} strokeWidth={1.8} />;
  const move = `transition-[translate,color] ${GLIDE}`;
  return (
    <span aria-hidden className="grid h-8 w-6 shrink-0 place-items-center overflow-hidden *:[grid-area:1/1]">
      <span className={`${move} group-hover:-translate-y-7 group-hover:text-del group-focus-visible:-translate-y-7`}>
        {icon}
      </span>
      <span
        className={`${move} translate-y-7 text-add group-hover:translate-y-0 group-hover:text-ink group-focus-visible:translate-y-0 group-focus-visible:text-ink`}
      >
        {icon}
      </span>
    </span>
  );
}

/**
 * Only a gap until its link is pointed at. The width is given in pixels,
 * because that opens and closes evenly: with `0fr` to `1fr` one name shuts
 * faster than the other opens, and the links wobble. The word moves in one
 * piece and only the letters' fade is staggered. Screen readers get the link's
 * label instead.
 */
function Name({ children, width }: { children: string; width: number }) {
  return (
    <span
      aria-hidden
      style={{ "--name": `${width}px` } as CSSProperties}
      className={`w-2.5 overflow-hidden transition-[width] ${GLIDE} group-hover:w-(--name) group-focus-visible:w-(--name) max-sm:hidden`}
    >
      <span
        className={`block w-max -translate-x-1.5 pr-1 pl-1.5 transition-[translate] ${GLIDE} group-hover:translate-x-0 group-focus-visible:translate-x-0`}
      >
        {[...children].map((letter, i) => (
          <span
            key={i}
            style={{ "--wait": `${60 + i * 25}ms` } as CSSProperties}
            className="opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-hover:delay-(--wait) group-hover:duration-300 group-focus-visible:opacity-100"
          >
            {letter}
          </span>
        ))}
      </span>
    </span>
  );
}
