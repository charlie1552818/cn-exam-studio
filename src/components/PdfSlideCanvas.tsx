import { useEffect, useRef, useState } from 'react';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

type PdfJsModule = typeof import('pdfjs-dist');
type PdfDocProxy = Awaited<ReturnType<PdfJsModule['getDocument']>['promise']>;
type PdfWorkerInstance = InstanceType<PdfJsModule['PDFWorker']>;

interface LoadProgress {
  phase: 'engine' | 'cache' | 'downloading' | 'parsing' | 'rendering';
  loaded: number;
  total: number;
}

const PDF_CACHE_NAME = 'cn-exam-pdf-v1';
const STALL_TIMEOUT_MS = 18000;

let pdfjsPromise: Promise<PdfJsModule> | null = null;
let sharedWorker: PdfWorkerInstance | null = null;

interface DocEntry {
  promise: Promise<PdfDocProxy>;
  progress: LoadProgress;
  listeners: Set<(p: LoadProgress) => void>;
}

const docCache = new Map<string, DocEntry>();

async function getPdfJs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((mod) => {
      mod.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
      return mod;
    });
  }
  return pdfjsPromise;
}

function getSharedWorker(pdfjs: PdfJsModule): PdfWorkerInstance {
  if (!sharedWorker || sharedWorker.destroyed) {
    sharedWorker = new pdfjs.PDFWorker({ name: 'cn-exam-pdf-worker' });
  }
  return sharedWorker;
}

function formatMb(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  const mb = bytes / (1024 * 1024);
  return mb >= 10 ? `${mb.toFixed(1)} MB` : `${mb.toFixed(2)} MB`;
}

function emitProgress(entry: DocEntry, next: LoadProgress) {
  entry.progress = next;
  entry.listeners.forEach((fn) => fn(next));
}

async function fetchPdfBytesSingleStream(
  url: string,
  onProgress: (p: LoadProgress) => void,
): Promise<Uint8Array> {
  // 1. Check CacheStorage first for instant repeat visits across reloads
  if (typeof caches !== 'undefined') {
    try {
      onProgress({ phase: 'cache', loaded: 0, total: 0 });
      const cache = await caches.open(PDF_CACHE_NAME);
      const hit = await cache.match(url);
      if (hit && hit.ok) {
        const buf = await hit.arrayBuffer();
        if (buf.byteLength > 256) {
          onProgress({ phase: 'parsing', loaded: buf.byteLength, total: buf.byteLength });
          return new Uint8Array(buf);
        }
      }
    } catch {
      // Ignore CacheStorage unavailable / private browsing errors
    }
  }

  // 2. Single clean HTTP 200 streaming fetch (avoids Chromium 200 vs 206 Range cache deadlock
  //    and Fastly CDN multi-node ETag mismatch on non-linearized PPT PDFs).
  const controller = new AbortController();
  let stallTimer: number | null = null;
  let timedOut = false;

  const resetStallTimer = () => {
    if (stallTimer !== null) window.clearTimeout(stallTimer);
    stallTimer = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, STALL_TIMEOUT_MS);
  };

  resetStallTimer();
  try {
    onProgress({ phase: 'downloading', loaded: 0, total: 0 });
    const res = await fetch(url, {
      credentials: 'same-origin',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const headerTotal = Number(res.headers.get('content-length') || '0');
    const total = Number.isFinite(headerTotal) && headerTotal > 0 ? headerTotal : 0;

    let bytes: Uint8Array;
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const chunks: Uint8Array[] = [];
      let loaded = 0;
      let lastEmit = 0;

      while (true) {
        resetStallTimer();
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          chunks.push(value);
          loaded += value.byteLength;
          const now = performance.now();
          if (now - lastEmit >= 75 || (total > 0 && loaded >= total)) {
            lastEmit = now;
            onProgress({ phase: 'downloading', loaded, total });
          }
        }
      }

      bytes = new Uint8Array(loaded);
      let offset = 0;
      for (const c of chunks) {
        bytes.set(c, offset);
        offset += c.byteLength;
      }
      onProgress({ phase: 'parsing', loaded, total: total || loaded });
    } else {
      resetStallTimer();
      const buf = await res.arrayBuffer();
      bytes = new Uint8Array(buf);
      onProgress({ phase: 'parsing', loaded: bytes.byteLength, total: bytes.byteLength });
    }

    // Persist in CacheStorage asynchronously (copy slice before PDF.js transfers buffer to worker)
    if (typeof caches !== 'undefined' && bytes.byteLength > 256) {
      const copyForCache = bytes.slice();
      caches
        .open(PDF_CACHE_NAME)
        .then((cache) =>
          cache.put(
            url,
            new Response(copyForCache, {
              headers: {
                'Content-Type': 'application/pdf',
                'Content-Length': String(copyForCache.byteLength),
              },
            }),
          ),
        )
        .catch(() => {
          // Ignore CacheStorage quota errors
        });
    }

    return bytes;
  } catch (err) {
    if (timedOut) {
      throw new Error('网络拉取超时（超过 18 秒无响应）');
    }
    throw err;
  } finally {
    if (stallTimer !== null) window.clearTimeout(stallTimer);
  }
}

function acquirePdfDocEntry(url: string): DocEntry {
  const existing = docCache.get(url);
  if (existing) return existing;

  const entry: DocEntry = {
    promise: Promise.resolve() as unknown as Promise<PdfDocProxy>,
    progress: { phase: 'engine', loaded: 0, total: 0 },
    listeners: new Set(),
  };

  entry.promise = (async () => {
    const baseUrl = import.meta.env.BASE_URL;
    // Fetch PDF bytes & initialize pdf.js module in parallel so neither waits on the other!
    const [pdfjs, bytes] = await Promise.all([
      getPdfJs(),
      fetchPdfBytesSingleStream(url, (p) => emitProgress(entry, p)),
    ]);

    emitProgress(entry, {
      phase: 'parsing',
      loaded: bytes.byteLength,
      total: bytes.byteLength,
    });

    const worker = getSharedWorker(pdfjs);
    const loadingTask = pdfjs.getDocument({
      data: bytes,
      worker,
      cMapUrl: `${baseUrl}pdfjs-cmaps/`,
      cMapPacked: true,
      standardFontDataUrl: `${baseUrl}pdfjs-standard-fonts/`,
      wasmUrl: `${baseUrl}pdfjs-wasm/`,
    });
    return loadingTask.promise;
  })();

  docCache.set(url, entry);
  entry.promise.catch(() => {
    if (docCache.get(url) === entry) {
      docCache.delete(url);
    }
  });
  return entry;
}

interface PdfSlideCanvasProps {
  pdfUrl: string;
  pageNum: number;
  zoom?: number;
  onLoadedPageCount?: (count: number) => void;
}

export function PdfSlideCanvas({
  pdfUrl,
  pageNum,
  zoom = 1,
  onLoadedPageCount,
}: PdfSlideCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [nativeFallback, setNativeFallback] = useState(false);
  const [slowHint, setSlowHint] = useState(false);
  const [progress, setProgress] = useState<LoadProgress>({
    phase: 'engine',
    loaded: 0,
    total: 0,
  });

  // Reset native fallback when switching to another PDF file
  useEffect(() => {
    setNativeFallback(false);
  }, [pdfUrl]);

  useEffect(() => {
    if (nativeFallback) return;

    let cancelled = false;
    let activeRenderTask: { cancel: () => void; promise: Promise<void> } | null = null;
    let unsubProgress: (() => void) | null = null;

    setStatus('loading');
    setErrorMsg('');
    setSlowHint(false);

    const slowTimer = window.setTimeout(() => {
      if (!cancelled) setSlowHint(true);
    }, 3000);

    (async () => {
      try {
        const entry = acquirePdfDocEntry(pdfUrl);
        setProgress(entry.progress);
        const onProg = (p: LoadProgress) => {
          if (!cancelled) setProgress(p);
        };
        entry.listeners.add(onProg);
        unsubProgress = () => entry.listeners.delete(onProg);

        const doc = await entry.promise;
        if (cancelled) return;

        onLoadedPageCount?.(doc.numPages);
        setProgress((prev) => ({ ...prev, phase: 'rendering' }));

        const safePage = Math.max(1, Math.min(doc.numPages, pageNum));
        const page = await doc.getPage(safePage);
        if (cancelled) return;

        const canvas = canvasRef.current;
        const wrap = wrapRef.current;
        if (!canvas || !wrap) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const containerW = Math.max(300, wrap.clientWidth - 16);
        const fitScale = (containerW / baseViewport.width) * zoom;
        // Clamp internal backing resolution so ultra-tall mind-map plates stay sharp without exceeding browser canvas memory limits
        const rawDpr = Math.min(window.devicePixelRatio || 1, 2);
        const maxSide = 5600;
        const estW = baseViewport.width * fitScale * rawDpr;
        const estH = baseViewport.height * fitScale * rawDpr;
        const capFactor = Math.min(1, maxSide / Math.max(estW, estH, 1));
        const viewport = page.getViewport({ scale: fitScale * rawDpr * capFactor });

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(baseViewport.width * fitScale)}px`;
        canvas.style.height = `${Math.floor(baseViewport.height * fitScale)}px`;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const task = page.render({ canvasContext: ctx, viewport, canvas });
        activeRenderTask = task;
        await task.promise;
        if (!cancelled) {
          setStatus('ready');
        }
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '页面渲染失败';
        if (msg.toLowerCase().includes('cancel')) return;
        setErrorMsg(msg);
        setStatus('error');
      } finally {
        window.clearTimeout(slowTimer);
        if (unsubProgress) unsubProgress();
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(slowTimer);
      if (unsubProgress) unsubProgress();
      if (activeRenderTask) {
        try {
          activeRenderTask.cancel();
        } catch {
          // Ignore cancel error
        }
      }
    };
  }, [pdfUrl, pageNum, zoom, reloadNonce, nativeFallback, onLoadedPageCount]);

  const handleRetry = () => {
    docCache.delete(pdfUrl);
    if (typeof caches !== 'undefined') {
      caches
        .open(PDF_CACHE_NAME)
        .then((c) => c.delete(pdfUrl))
        .catch(() => {});
    }
    setNativeFallback(false);
    setReloadNonce((n) => n + 1);
  };

  if (nativeFallback) {
    return (
      <div className="pdf-slide-stage pdf-slide-stage--native">
        <div className="pdf-native-bar">
          <span>当前为浏览器原生 PDF 预览（第 {pageNum} 页）</span>
          <button
            type="button"
            className="btn btn--secondary btn--xs"
            onClick={() => setNativeFallback(false)}
          >
            切回高清画布渲染
          </button>
        </div>
        <iframe
          key={`${pdfUrl}#${pageNum}`}
          title={`第 ${pageNum} 页原生 PDF 预览`}
          className="pdf-native-iframe"
          src={`${pdfUrl}#page=${pageNum}&view=FitH`}
        />
      </div>
    );
  }

  const pct =
    progress.phase === 'parsing' || progress.phase === 'rendering'
      ? 100
      : progress.total > 0
        ? Math.min(99, Math.round((progress.loaded / progress.total) * 100))
        : null;

  const statusLabel =
    progress.phase === 'rendering'
      ? `正在渲染第 ${pageNum} 页高清画面…`
      : progress.phase === 'parsing'
        ? `下载完成，正在解析第 ${pageNum} 页…`
        : progress.phase === 'cache'
          ? '正在读取本地缓存…'
          : progress.phase === 'downloading'
            ? progress.total > 0
              ? `正在下载原版 PDF（${formatMb(progress.loaded)} / ${formatMb(progress.total)} · ${pct ?? 0}%）`
              : progress.loaded > 0
                ? `正在下载原版 PDF（已接收 ${formatMb(progress.loaded)}）…`
                : '正在连接原版 PDF…'
            : '正在启动高清渲染引擎…';

  return (
    <div
      ref={wrapRef}
      aria-busy={status === 'loading' ? 'true' : undefined}
      className={zoom > 1 ? 'pdf-slide-stage pdf-slide-stage--zoomed' : 'pdf-slide-stage'}
    >
      {status === 'loading' && (
        <div className="pdf-slide-overlay">
          <div className="pdf-load-card" role="status" aria-live="polite">
            <div className="pdf-load-card__head">
              <span className="pdf-load-card__title">{statusLabel}</span>
              {pct !== null && <span className="pdf-load-card__pct num">{pct}%</span>}
            </div>
            <div className="pdf-load-bar" aria-hidden="true">
              <div
                className={
                  pct !== null
                    ? 'pdf-load-bar__fill'
                    : 'pdf-load-bar__fill pdf-load-bar__fill--indeterminate'
                }
                style={pct !== null ? { width: `${Math.max(6, pct)}%` } : undefined}
              />
            </div>
            <p className="pdf-load-card__hint">
              {slowHint
                ? '首次打开整本 PPT 需缓存原件（之后翻页与再次打开均为毫秒级）。若网络较慢，可直接切换浏览器原生预览：'
                : '首次打开将缓存整本 PDF，后续翻页毫秒级响应。'}
            </p>
            {slowHint && (
              <div className="pdf-load-card__actions">
                <button
                  type="button"
                  className="btn btn--secondary btn--xs"
                  onClick={() => setNativeFallback(true)}
                >
                  改用浏览器原生预览
                </button>
                <button type="button" className="btn btn--quiet btn--xs" onClick={handleRetry}>
                  重试下载
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      {status === 'error' && (
        <div className="state-panel state-panel--error pdf-slide-error" role="alert">
          <p>页面渲染失败（{errorMsg}）。</p>
          <div className="pdf-load-card__actions">
            <button type="button" className="btn btn--primary btn--sm" onClick={handleRetry}>
              重试渲染
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => setNativeFallback(true)}
            >
              改用浏览器原生 PDF 预览
            </button>
          </div>
        </div>
      )}
      <canvas
        ref={canvasRef}
        aria-label={`第 ${pageNum} 页高清原件页面`}
        className={status === 'ready' ? 'pdf-slide-canvas' : 'pdf-slide-canvas pdf-slide-canvas--loading'}
      />
    </div>
  );
}
