import { cover } from "./scene";

/** An image the user picked for the backdrop, decoded and ready to draw. */
export type Picture = { id: string; name: string; canvas: HTMLCanvasElement; thumb: string };

/** Enough to fill a 4K export without keeping a whole camera file in memory. */
const MAX_SIDE = 4096;
let opened = 0;

/** Rejects if the browser can't read the file as an image. */
export async function openPicture(file: File): Promise<Picture> {
  const url = URL.createObjectURL(file);
  try {
    // An <img> rather than createImageBitmap, because it can also read SVGs.
    const image = new Image();
    image.src = url;
    await image.decode();
    const { naturalWidth: w, naturalHeight: h } = image;
    if (!w || !h) throw new Error("This image has no size.");

    const fit = Math.min(1, MAX_SIDE / Math.max(w, h));
    const canvas = draw(image, w, h, Math.max(1, Math.round(w * fit)), Math.max(1, Math.round(h * fit)));
    const thumb = draw(canvas, canvas.width, canvas.height, 96, 64).toDataURL();
    return { id: String(++opened), name: file.name, canvas, thumb };
  } finally {
    URL.revokeObjectURL(url);
  }
}

function draw(source: CanvasImageSource, sw: number, sh: number, w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  const crop = cover(sw, sh, w, h);
  ctx.drawImage(source, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
  return canvas;
}

/* Images are too big for localStorage, so the file itself lives in IndexedDB. */

const STORE = "files";
const KEY = "backdrop";

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("keydiffs", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = run(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function savePicture(file: File) {
  try {
    await withStore("readwrite", (store) => store.put(file, KEY));
  } catch {
    // Like the rest of the look: it still works, it just won't be remembered.
  }
}

export async function restorePicture(): Promise<Picture | null> {
  try {
    const file: unknown = await withStore("readonly", (store) => store.get(KEY));
    return file instanceof File ? await openPicture(file) : null;
  } catch {
    return null;
  }
}
