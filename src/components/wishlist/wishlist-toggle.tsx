"use client";

import { useState } from "react";
import { HeartIcon } from "@/components/ui/icons";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

export function WishlistToggle({
  productId,
  productName,
  className,
}: {
  productId: string;
  productName: string;
  className?: string;
}) {
  const { notify } = useToast();
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleToggle = async () => {
    if (loading) return;
    setLoading(true);

    try {
      const response = await fetch(
        saved ? `/api/wishlist/${encodeURIComponent(productId)}` : "/api/wishlist",
        saved
          ? { method: "DELETE" }
          : {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId }),
            }
      );
      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        notify({
          tone: response.status === 401 || response.status === 503 ? "warning" : "danger",
          title: response.status === 401 ? "Masuk untuk Menyimpan" : "Wishlist Tidak Tersedia",
          description:
            response.status === 401
              ? "Masuk ke akun Anda untuk menyimpan produk favorit."
              : data.error ?? "Silakan coba kembali beberapa saat lagi.",
        });
        return;
      }

      const nextSaved = !saved;
      setSaved(nextSaved);
      notify({
        tone: "success",
        title: nextSaved ? "Disimpan ke Wishlist" : "Dihapus dari Wishlist",
        description: productName,
      });
    } catch {
      notify({
        tone: "danger",
        title: "Gangguan Jaringan",
        description: "Wishlist tidak dapat diperbarui saat ini.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      aria-label={saved ? `Hapus ${productName} dari wishlist` : `Simpan ${productName} ke wishlist`}
      aria-pressed={saved}
      disabled={loading}
      onClick={() => void handleToggle()}
      className={cn(
        "flex h-10 w-10 items-center justify-center border border-border bg-surface/95 text-foreground shadow-sm backdrop-blur-sm transition-[color,background-color,transform] duration-[var(--duration-fast)] hover:border-accent hover:text-accent active:scale-90 disabled:cursor-wait disabled:opacity-60",
        saved && "border-accent text-accent",
        className
      )}
    >
      <HeartIcon
        width={18}
        height={18}
        fill={saved ? "currentColor" : "none"}
        className="transition-transform duration-[var(--duration-fast)]"
      />
    </button>
  );
}
