"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Expand,
  ExternalLink,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Slash,
  X,
  Zap,
} from "lucide-react";
import { fileUrl, formatBytes, formatDate, galleryApi, type GalleryItem } from "@/lib/api";

type ViewerProps = {
  open: boolean;
  item: GalleryItem | null;
  onClose: () => void;
  onNext: () => void;
  onPrev: () => void;
};

function ViewerLightbox({ open, item, onClose, onNext, onPrev }: ViewerProps) {
  const [zoom, setZoom] = useState(0.85);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [startPosImage, setStartPosImage] = useState({ x: 0, y: 0 });
  const [slideshow, setSlideshow] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [meta, setMeta] = useState<GalleryItem | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const timerRef = useRef<number | null>(null);

  const loadMeta = useCallback(() => {
    if (!item || item.type === "folder") return;
    galleryApi.metadata(item.path).then(setMeta).catch(() => setMeta(item));
  }, [item]);

  useEffect(() => {
    loadMeta();
    if (slideshow) startSlideshow();
    return () => stopSlideshow();
  }, [item, slideshow, loadMeta]);

  useEffect(() => {
    setZoom(0.85);
    setPosition({ x: 0, y: 0 });
  }, [item]);

  const startSlideshow = useCallback(() => {
    if (timerRef.current !== null) return;
    timerRef.current = window.setInterval(() => {
      onNext();
    }, 4000);
  }, [onNext]);

  const stopSlideshow = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const toggleSlideshow = useCallback(() => {
    setSlideshow((prev) => {
      if (!prev) startSlideshow();
      else stopSlideshow();
      return !prev;
    });
  }, [startSlideshow, stopSlideshow]);

  const handleNext = useCallback(() => {
    stopSlideshow();
    setZoom(0.85);
    setPosition({ x: 0, y: 0 });
    onNext();
  }, [onNext, stopSlideshow]);

  const handlePrev = useCallback(() => {
    stopSlideshow();
    setZoom(0.85);
    setPosition({ x: 0, y: 0 });
    onPrev();
  }, [onPrev, stopSlideshow]);

  const onWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      setZoom((z) => Math.min(3, Math.max(0.8, z + delta)));
    },
    [],
  );

  const onDoubleClick = useCallback(() => {
    setZoom((z) => {
      if (z < 1) return 1;
      if (z < 2) return 2;
      if (z < 3) return 3;
      return 0.85;
    });
  }, []);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (zoom <= 1) return;
      setIsPanning(true);
      setStartPos({ x: e.clientX, y: e.clientY });
      setStartPosImage({ x: position.x, y: position.y });
    },
    [zoom, position],
  );

  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!isPanning) return;
      setPosition({
        x: startPosImage.x + (e.clientX - startPos.x),
        y: startPosImage.y + (e.clientY - startPos.y),
      });
    },
    [isPanning, startPos, startPosImage],
  );

  const onMouseUp = useCallback(() => setIsPanning(false), []);

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!fullscreen) {
      containerRef.current.requestFullscreen().catch(() => undefined);
    } else {
      document.exitFullscreen().catch(() => undefined);
    }
    setFullscreen((prev) => !prev);
  }, [fullscreen]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  const onKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key === "ArrowRight") handleNext();
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === " ") {
        e.preventDefault();
        toggleSlideshow();
      }
      if (e.key === "f" || e.key === "F") toggleFullscreen();
    },
    [onClose, handleNext, handlePrev, toggleSlideshow, toggleFullscreen],
  );

  useEffect(() => {
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onKeyDown]);

  if (!open || !item) return null;

  const isVideo = item.type === "video";
  const isImage = item.type === "image";
  const showControls = isImage || isVideo;

  const clampX = useCallback((v: number) => {
    if (zoom <= 0.85) return 0;
    const container = containerRef.current;
    if (!container) return v;
    const max = ((container.clientWidth * zoom - container.clientWidth) / 2) * 0.9;
    return Math.max(-max, Math.min(max, v));
  }, [zoom]);

  const clampY = useCallback((v: number) => {
    if (zoom <= 0.85) return 0;
    const container = containerRef.current;
    if (!container) return v;
    const max = ((container.clientHeight * zoom - container.clientHeight) / 2) * 0.9;
    return Math.max(-max, Math.min(max, v));
  }, [zoom]);

  const style = {
    transform: `translate(${clampX(position.x)}px, ${clampY(position.y)}px) scale(${zoom})`,
    transformOrigin: "center center",
  } as React.CSSProperties;

  const hasGps = meta?.gpsLat != null && meta?.gpsLng != null;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 flex flex-col bg-black/95"
      onKeyDown={(e) => onKeyDown(e as unknown as KeyboardEvent)}
    >
      <div className="flex items-center justify-between px-4 py-3 text-sm z-10 bg-black/40 backdrop-blur-sm border-b border-white/5">
        <div>
          <p className="font-medium text-zinc-100">{item.name}</p>
          <p className="text-zinc-400 text-xs">
            {formatBytes(meta?.size || item.size)} ·
            {formatDate(meta?.exifDate || item.modifiedAt)}
            {meta?.width ? ` · ${meta.width}×${meta.height}` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          {slideshow ? (
            <button
              onClick={toggleSlideshow}
              className="rounded bg-white/10 px-3 py-1 text-xs text-zinc-200 hover:bg-white/20"
            >
              <Pause size={14} className="mr-1" /> Slideshow
            </button>
          ) : (
            <button
              onClick={toggleSlideshow}
              className="rounded bg-white/10 px-3 py-1 text-xs text-zinc-200 hover:bg-white/20"
            >
              <Play size={14} className="mr-1" /> Slideshow
            </button>
          )}
          <a
            href={fileUrl(item.path, true)}
            className="rounded bg-white/10 px-3 py-1 text-xs text-zinc-200 hover:bg-white/20"
          >
            <Download size={14} className="mr-1" /> Download
          </a>
          <button
            onClick={toggleFullscreen}
            className="rounded bg-white/10 px-3 py-1 text-xs text-zinc-200 hover:bg-white/20"
          >
            {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          <button
            onClick={onClose}
            className="rounded bg-white/10 px-3 py-1 text-xs text-zinc-200 hover:bg-white/20"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-hidden">
        <button
          className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 px-3 py-2 hover:bg-white/20 z-20 disabled:opacity-30 disabled:pointer-events-none"
          onClick={handlePrev}
        >
          <ChevronLeft size={24} />
        </button>
        <button
          className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/10 px-3 py-2 hover:bg-white/20 z-20 disabled:opacity-30 disabled:pointer-events-none"
          onClick={handleNext}
        >
          <ChevronRight size={24} />
        </button>

        {isVideo ? (
          <video
            src={fileUrl(item.path)}
            controls
            autoPlay
            className="max-h-[85%] max-w-[85%] rounded-lg object-contain"
          />
        ) : (
          <div
            className="relative flex h-full w-full min-h-0 min-w-0 items-center justify-center"
            onWheel={onWheel}
            onDoubleClick={onDoubleClick}
            onMouseDown={onMouseDown}
            onMouseMove={onMouseMove}
            onMouseUp={onMouseUp}
            onMouseLeave={onMouseUp}
            style={{ cursor: zoom > 1 ? "grab" : "crosshair" }}
          >
            <img
              ref={imageRef}
              src={fileUrl(item.path)}
              alt={item.name}
              style={style}
              className="max-h-full max-w-full object-contain transition-transform"
              loading="lazy"
            />
          </div>
        )}
      </div>

      {showControls && meta && (meta.width || meta.height || meta.exifDate || hasGps) && (
        <div className="px-4 py-3 text-xs text-zinc-400 border-t border-white/5 bg-black/40 backdrop-blur-sm z-10 flex flex-wrap gap-4">
          {meta.width && meta.height && (
            <span className="flex items-center gap-1">
              <Zap size={12} className="text-zinc-500" /> {meta.width}×{meta.height}
            </span>
          )}
          {meta.exifDate && (
            <span className="flex items-center gap-1">
              <span className="text-zinc-500">📅</span> {formatDate(meta.exifDate)}
            </span>
          )}
          {hasGps && (
            <span className="flex items-center gap-1">
              <span className="text-zinc-500">📍</span>
              {meta.gpsLat?.toFixed(4)}, {meta.gpsLng?.toFixed(4)}
            </span>
          )}
          <span className="ml-auto text-zinc-500">
            Space · slideshow &nbsp;|&nbsp; f · fullscreen
          </span>
        </div>
      )}
    </div>
  );
}

export default ViewerLightbox;
