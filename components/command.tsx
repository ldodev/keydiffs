"use client";

import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import { CODE_FONTS } from "@/lib/fonts";
import { GLIDE } from "./links";
import { Tooltip } from "./ui";

/**
 * Starts the MCP server. Copying it plays the same small diff as the links:
 * the old icon leaves in red, a tick arrives in green.
 */
export function Command({ className }: { className?: string }) {
  const text = useRef<HTMLElement>(null);
  // Counts up, so copying again restarts the wait.
  const [copied, setCopied] = useState(0);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(0), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText("npx keydiffs");
      setCopied((n) => n + 1);
    } catch {
      // The browser said no, or the page isn't on https. Selected, it's one key press away.
      if (text.current) getSelection()?.selectAllChildren(text.current);
    }
  };

  const icon = `transition-[translate,color] ${GLIDE}`;
  return (
    <Tooltip label="Lets your AI agent make these videos">
      <div className={clsx("h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface pr-1 pl-3", className)}>
        <code
          ref={text}
          className="text-xs whitespace-nowrap text-soft select-all"
          style={{ fontFamily: CODE_FONTS.jetbrains.family }}
        >
          npx <span className="text-ink">keydiffs</span>
        </code>
        <button
          type="button"
          aria-label="Copy npx keydiffs"
          onClick={copy}
          className="grid size-7 place-items-center overflow-hidden rounded-[7px] text-soft transition-colors *:[grid-area:1/1] hover:bg-hover hover:text-ink"
        >
          <span className={clsx(icon, copied && "-translate-y-7 text-del")}>
            <HugeiconsIcon icon={Copy01Icon} size={15} strokeWidth={1.8} />
          </span>
          <span className={clsx(icon, "text-add", !copied && "translate-y-7")}>
            <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.4} />
          </span>
        </button>
        <span role="status" className="sr-only">
          {copied > 0 && "Copied"}
        </span>
      </div>
    </Tooltip>
  );
}
