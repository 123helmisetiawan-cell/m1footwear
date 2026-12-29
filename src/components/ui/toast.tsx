"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/cn";
import { AlertIcon, CheckIcon, CloseIcon } from "@/components/ui/icons";

export type ToastTone = "neutral" | "success" | "warning" | "danger";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone?: ToastTone;
}

interface ToastContextValue {
  notify: (toast: Omit<ToastMessage, "id">) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const TONE_BORDER: Record<ToastTone, string> = {
  neutral: "border-l-foreground",
  success: "border-l-success",
  warning: "border-l-warning",
  danger: "border-l-danger",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (toast: Omit<ToastMessage, "id">) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);

      window.setTimeout(() => {
        dismiss(id);
      }, 4500);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ notify, dismiss }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed right-4 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] z-[60] flex w-[calc(100%-2rem)] max-w-sm flex-col gap-2.5 sm:right-6 sm:bottom-6"
      >
        {toasts.map((toast) => {
          const tone = toast.tone ?? "neutral";
          return (
            <div
              key={toast.id}
              role="status"
              className={cn(
                "pointer-events-auto flex items-start gap-3 border border-border border-l-4 bg-surface p-4 shadow-[var(--shadow-modal)]",
                TONE_BORDER[tone]
              )}
            >
              <span className="mt-0.5 shrink-0 text-foreground">
                {tone === "success" ? (
                  <CheckIcon width={16} height={16} className="text-success" />
                ) : tone === "danger" || tone === "warning" ? (
                  <AlertIcon
                    width={16}
                    height={16}
                    className={tone === "danger" ? "text-danger" : "text-warning"}
                  />
                ) : null}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold tracking-[0.06em] text-foreground uppercase">
                  {toast.title}
                </p>
                {toast.description ? (
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {toast.description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                aria-label="Tutup notifikasi"
                onClick={() => dismiss(toast.id)}
                className="shrink-0 cursor-pointer text-subtle transition-colors hover:text-foreground"
              >
                <CloseIcon width={14} height={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast harus digunakan di dalam ToastProvider.");
  }
  return ctx;
}
