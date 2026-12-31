"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useThreeDEligibility } from "@/components/motion/use-device-preferences";
import { ScrollParallax } from "@/components/motion/scroll-parallax";
import type { Product3DCanvasHandle } from "@/components/three/product-3d-canvas";
import { ViewerErrorBoundary } from "@/components/three/viewer-error-boundary";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const DynamicProduct3DCanvas = dynamic(
  () => import("@/components/three/product-3d-canvas"),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-surface-muted text-xs tracking-[0.14em] text-subtle uppercase">
        Memuat Viewer 3D...
      </div>
    ),
  }
);

const FALLBACK_REASONS: Record<string, string> = {
  no_webgl: "Perangkat tidak mendukung WebGL. Menampilkan foto studio.",
  save_data: "Mode Hemat Data aktif. Klik Muat 3D bila ingin melihat model.",
  low_hardware: "Mode performa ringan aktif. Menampilkan foto studio.",
  slow_network: "Koneksi lambat terdeteksi. Menampilkan foto studio.",
};

export interface Product3DViewerProps {
  modelUrl: string | null;
  posterUrl: string;
  posterAlt: string;
  productName: string;
  accentHex?: string | null;
  aspectClassName?: string;
  enableScrollRotation?: boolean;
  enableScrollParallax?: boolean;
  priorityPoster?: boolean;
  className?: string;
}

/**
 * Photo-first 3D Viewer M1 Footwear:
 * - Foto produk SELALU dirender pertama kali (menjaga LCP & Core Web Vitals).
 * - Model GLB dimuat secara dinamis (lazy) hanya bila file ada dan pengguna
 *   mengaktifkannya (atau pada desktop eligible setelah interaksi).
 * - Tidak pernah membuat sepatu dari bentuk primitif Three.js.
 * - Kontrol penuh keyboard (ArrowLeft/ArrowRight, +/-, R reset).
 */
export function Product3DViewer({
  modelUrl,
  posterUrl,
  posterAlt,
  productName,
  accentHex,
  aspectClassName = "aspect-[3/4]",
  enableScrollRotation = false,
  enableScrollParallax = false,
  priorityPoster = false,
  className,
}: Product3DViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasHandleRef = useRef<Product3DCanvasHandle | null>(null);
  const scrollProgressRef = useRef<number>(0);

  const { ready, eligibility, prefersReducedMotion } = useThreeDEligibility();
  const [viewerActive, setViewerActive] = useState(false);
  const [viewerFailed, setViewerFailed] = useState(false);

  const hasValidModel = Boolean(modelUrl);

  // GSAP ScrollTrigger subtle scroll-linked rotation (hanya bila 3D aktif & bukan reduced motion)
  useEffect(() => {
    if (!viewerActive || !enableScrollRotation || prefersReducedMotion) return;
    const container = containerRef.current;
    if (!container) return;

    let reverted = false;
    let cleanup: (() => void) | undefined;

    void (async () => {
      const [{ default: gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (reverted || !containerRef.current) return;

      gsap.registerPlugin(ScrollTrigger);
      const trigger = ScrollTrigger.create({
        trigger: container,
        start: "top bottom",
        end: "bottom top",
        scrub: 0.6,
        onUpdate: (self) => {
          scrollProgressRef.current = self.progress - 0.5;
        },
      });

      cleanup = () => trigger.kill();
    })();

    return () => {
      reverted = true;
      cleanup?.();
    };
  }, [viewerActive, enableScrollRotation, prefersReducedMotion]);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!viewerActive) return;
    const handle = canvasHandleRef.current;
    if (!handle) return;

    switch (event.key) {
      case "ArrowLeft":
        event.preventDefault();
        handle.rotateBy(-Math.PI / 8);
        break;
      case "ArrowRight":
        event.preventDefault();
        handle.rotateBy(Math.PI / 8);
        break;
      case "+":
      case "=":
        event.preventDefault();
        handle.zoomBy(0.86);
        break;
      case "-":
      case "_":
        event.preventDefault();
        handle.zoomBy(1.16);
        break;
      case "r":
      case "R":
        event.preventDefault();
        handle.resetView();
        break;
      default:
        break;
    }
  };

  const photo = (
    <Image
      src={posterUrl}
      alt={posterAlt}
      fill
      priority={priorityPoster}
      sizes="(max-width: 1024px) 100vw, 58vw"
      className="object-cover"
    />
  );
  const photoElement = enableScrollParallax ? (
    <ScrollParallax className="absolute inset-[-4%_0]">{photo}</ScrollParallax>
  ) : (
    photo
  );

  const show3DCanvas = hasValidModel && viewerActive && !viewerFailed;

  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div
        ref={containerRef}
        tabIndex={show3DCanvas ? 0 : undefined}
        onKeyDown={handleKeyDown}
        aria-label={
          show3DCanvas
            ? `Viewer 3D interaktif ${productName}. Gunakan panah kiri atau kanan untuk memutar, plus atau minus untuk zoom, dan R untuk reset.`
            : undefined
        }
        className={cn(
          "relative w-full overflow-hidden border border-border bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          aspectClassName
        )}
      >
        {/* Foto selalu dirender lebih dulu (photo-first) */}
        {!show3DCanvas ? photoElement : null}

        {show3DCanvas ? (
          <ViewerErrorBoundary
            onError={() => setViewerFailed(true)}
            fallback={
              <div className="relative h-full w-full">
                {photoElement}
                <div className="absolute inset-x-3 bottom-3 border border-border bg-background/95 px-3 py-2 text-xs text-warning">
                  Model 3D gagal dimuat. Menampilkan foto studio sebagai fallback.
                </div>
              </div>
            }
          >
            <div className="h-full w-full bg-surface-muted">
              <DynamicProduct3DCanvas
                modelUrl={modelUrl!}
                accentHex={accentHex}
                autoRotate={!prefersReducedMotion && !enableScrollRotation}
                scrollProgressRef={scrollProgressRef}
                handleRef={canvasHandleRef}
                ariaLabel={`Model 3D 360 derajat ${productName}`}
                onContextLost={() => setViewerFailed(true)}
              />
            </div>
          </ViewerErrorBoundary>
        ) : null}

        {/* Badge only shown when 3D model is available */}
        {hasValidModel ? (
          <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-1.5">
            <Badge variant={show3DCanvas ? "accent" : "outline"}>
              {show3DCanvas ? "3D 360° Aktif" : "3D 360°"}
            </Badge>
          </div>
        ) : null}

        {/* Toggle Photo <-> 3D only when GLB actually exists */}
        {hasValidModel && !viewerFailed ? (
          <div className="absolute right-3 bottom-3 flex items-center gap-2">
            <Button
              variant={show3DCanvas ? "secondary" : "primary"}
              size="sm"
              onClick={() => setViewerActive((prev) => !prev)}
            >
              {show3DCanvas ? "Kembali ke Foto" : "Lihat 3D 360°"}
            </Button>
          </div>
        ) : null}
      </div>

      {/* Keyboard & Orbit Controls bar when 3D is active */}
      {show3DCanvas ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border border-border bg-surface px-3 py-2">
          <p className="text-[11px] text-subtle">
            Seret untuk memutar · Gulir untuk zoom · Keyboard: ← → / + − / R
          </p>
          <div className="flex flex-wrap gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              aria-label="Putar ke kiri"
              onClick={() => canvasHandleRef.current?.rotateBy(-Math.PI / 6)}
            >
              ← Putar
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Putar ke kanan"
              onClick={() => canvasHandleRef.current?.rotateBy(Math.PI / 6)}
            >
              Putar →
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Perbesar model"
              onClick={() => canvasHandleRef.current?.zoomBy(0.85)}
            >
              +
            </Button>
            <Button
              variant="ghost"
              size="sm"
              aria-label="Perkecil model"
              onClick={() => canvasHandleRef.current?.zoomBy(1.18)}
            >
              −
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => canvasHandleRef.current?.resetView()}
            >
              Reset
            </Button>
          </div>
        </div>
      ) : hasValidModel && ready && !eligibility.canRender3D ? (
        <p className="text-xs text-subtle">
          {FALLBACK_REASONS[eligibility.reason] ??
            "Menampilkan foto studio sebagai fallback."}
        </p>
      ) : null}
    </div>
  );
}
