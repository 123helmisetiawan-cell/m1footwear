"use client";

import { useState } from "react";
import { ANNOUNCEMENT_TEXT } from "@/components/layout/navigation-config";
import { CloseIcon } from "@/components/ui/icons";

export function AnnouncementBar() {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Pengumuman"
      className="bg-surface-inverse text-inverse"
    >
      <div className="mx-auto flex min-h-9 max-w-[90rem] items-center justify-between gap-4 px-4 py-1.5 sm:px-6 lg:px-10">
        <div className="hidden w-7 sm:block" aria-hidden="true" />
        <p className="text-center text-[11px] font-medium tracking-[0.12em] text-inverse/92 uppercase">
          <span
            aria-hidden="true"
            className="mr-2 inline-block h-1.5 w-1.5 bg-accent align-middle"
          />
          {ANNOUNCEMENT_TEXT}
        </p>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label="Tutup pengumuman"
          className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center text-inverse-muted transition-colors hover:text-inverse"
        >
          <CloseIcon width={14} height={14} />
        </button>
      </div>
    </div>
  );
}
