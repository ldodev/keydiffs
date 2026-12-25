"use client";

import { Download04Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useEffect, useRef, useState } from "react";
import { download, exportFile, FPS, SIZES, sizeFor, type Format, type Result, type SizeId } from "@/lib/export";
import type { Scene } from "@/lib/scene";
import { totalDuration, type Timing } from "@/lib/timeline";
import { Choices, Panel } from "./ui";

type Props = {
  scene: Scene | null;
  timing: Timing;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Gives the encoder the whole machine while it works. */
  onStart: () => void;
};

type Job =
  | { status: "idle" }
  | { status: "busy"; progress: number }
  | { status: "done"; result: Result; url: string; name: string }
  | { status: "failed"; message: string };

const fileSize = (bytes: number) =>
  bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`;

export function ExportButton({ scene, timing, open, onOpenChange, onStart }: Props) {
  const [format, setFormat] = useState<Format>("mp4");
  const [sizes, setSizes] = useState<Record<Format, SizeId>>({ mp4: "medium", gif: "medium" });
  const [job, setJob] = useState<Job>({ status: "idle" });
  const abort = useRef<AbortController | null>(null);

  const url = job.status === "done" ? job.url : null;
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  useEffect(() => () => abort.current?.abort(), []);

  const busy = job.status === "busy";
  const percent = busy ? Math.floor(job.progress * 100) : 0;

  const start = async () => {
    if (!scene || busy) return;
    const controller = (abort.current = new AbortController());
    onStart();
    setJob({ status: "busy", progress: 0 });
    let shown = 0;
    try {
      const result = await exportFile(format, {
        scene,
        timing,
        size: sizes[format],
        signal: controller.signal,
        onProgress: (progress) => {
          if (progress - shown < 0.01 && progress < 1) return;
          shown = progress;
          setJob({ status: "busy", progress });
        },
      });
      const base = scene.filename.replace(/\.\w+$/, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "");
      const name = `${base || "abracadiff"}.${result.ext}`;
      download(result.blob, name);
      setJob({ status: "done", result, name, url: URL.createObjectURL(result.blob) });
      onOpenChange(true);
    } catch (error) {
      if (controller.signal.aborted) return setJob({ status: "idle" });
      const message = error instanceof Error ? error.message : "Something went wrong while encoding.";
      setJob({ status: "failed", message });
      onOpenChange(true);
    }
  };

  return (
    <Panel
      side="bottom"
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (next && (job.status === "done" || job.status === "failed")) setJob({ status: "idle" });
      }}
      className="w-[300px] p-4"
      trigger={
        <button
          type="button"
          disabled={!scene}
          className="relative flex h-9 items-center gap-2 overflow-hidden rounded-[10px] bg-ink px-3.5 font-semibold text-bg transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          {busy && (
            <span
              className="absolute inset-0 origin-left bg-bg/25"
              style={{ transform: `scaleX(${job.progress})` }}
            />
          )}
          <HugeiconsIcon icon={Download04Icon} size={16} strokeWidth={2} />
          <span className="relative tabular-nums">{busy ? `Exporting ${percent}%` : "Export"}</span>
        </button>
      }
    >
      {job.status === "done" ? (
        <Done job={job} onAgain={() => setJob({ status: "idle" })} />
      ) : (
        <div className="flex flex-col gap-3">
          <fieldset disabled={busy} className="flex flex-col gap-3 transition-opacity disabled:opacity-50">
            <Choices<Format>
              label="Format"
              value={format}
              onChange={setFormat}
              options={[
                { id: "mp4", content: "MP4" },
                { id: "gif", content: "GIF" },
              ]}
            />
            <Choices<SizeId>
              label="Size"
              value={sizes[format]}
              onChange={(size) => setSizes({ ...sizes, [format]: size })}
              options={Object.entries(SIZES[format]).map(([id, { name }]) => ({ id: id as SizeId, content: name }))}
            />
          </fieldset>
          {scene && <Facts scene={scene} timing={timing} format={format} size={sizes[format]} />}
          {job.status === "failed" && (
            <p role="alert" className="rounded-xl bg-del/12 px-3 py-2 text-ink">
              {job.message}
            </p>
          )}
          {busy ? (
            <button
              type="button"
              onClick={() => abort.current?.abort()}
              className="relative h-10 overflow-hidden rounded-xl bg-raised font-semibold"
            >
              <span
                className="absolute inset-0 origin-left bg-ink/12"
                style={{ transform: `scaleX(${job.progress})` }}
              />
              <span className="relative">Cancel</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={start}
              className="h-10 rounded-xl bg-ink font-semibold text-bg transition-opacity hover:opacity-90"
            >
              Export {format.toUpperCase()}
            </button>
          )}
        </div>
      )}
    </Panel>
  );
}

function Facts({ scene, timing, format, size }: { scene: Scene; timing: Timing; format: Format; size: SizeId }) {
  const { width, height } = sizeFor(scene, format, size);
  return (
    <p className="flex justify-between px-1 text-soft tabular-nums">
      <span>
        {width} × {height}
      </span>
      <span>{Math.round(FPS[format])} fps</span>
      <span>{totalDuration(timing).toFixed(1)}s</span>
    </p>
  );
}

function Done({ job, onAgain }: { job: Extract<Job, { status: "done" }>; onAgain: () => void }) {
  const { result, url, name } = job;
  const media = "mx-auto max-h-[260px] w-auto max-w-full rounded-xl";
  return (
    <div className="flex flex-col gap-3">
      {result.ext === "gif" ? (
        // eslint-disable-next-line @next/next/no-img-element -- a local blob, nothing to optimise
        <img src={url} alt="Your exported GIF" className={media} />
      ) : (
        <video src={url} autoPlay loop muted playsInline className={media} />
      )}
      <p role="status" className="flex items-center gap-1.5 px-1">
        <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.4} className="shrink-0 text-add" />
        <span className="truncate font-medium">Saved {name}</span>
        <span className="ml-auto shrink-0 text-soft tabular-nums">{fileSize(result.blob.size)}</span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => download(result.blob, name)}
          className="h-9 rounded-xl bg-raised font-semibold transition-opacity hover:opacity-80"
        >
          Save again
        </button>
        <button
          type="button"
          onClick={onAgain}
          className="h-9 rounded-xl bg-raised font-semibold transition-opacity hover:opacity-80"
        >
          New export
        </button>
      </div>
    </div>
  );
}
