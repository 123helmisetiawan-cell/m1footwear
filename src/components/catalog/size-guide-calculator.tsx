"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import {
  M1_SIZE_CHART,
  recommendM1Size,
  type FootWidthType,
  type SizeRecommendationResult,
} from "@/modules/catalog/size-guide";

export function SizeGuideCalculator({ compact = false }: { compact?: boolean }) {
  const [unit, setUnit] = useState<"cm" | "mm">("cm");
  const [lengthInput, setLengthInput] = useState("26");
  const [width, setWidth] = useState<FootWidthType>("normal");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SizeRecommendationResult | null>(null);

  const handleCalculate = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const numeric = Number(lengthInput.replace(",", "."));
    if (!Number.isFinite(numeric)) {
      setError("Masukkan angka panjang kaki yang valid.");
      setResult(null);
      return;
    }

    const mm = unit === "cm" ? Math.round(numeric * 10) : Math.round(numeric);
    try {
      const recommendation = recommendM1Size({
        footLengthMm: mm,
        footWidth: width,
      });
      setError(null);
      setResult(recommendation);
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Input di luar rentang valid.");
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <form
        onSubmit={handleCalculate}
        noValidate
        className="border border-border bg-surface p-5 sm:p-6"
      >
        <p className="text-[11px] font-semibold tracking-[0.22em] text-accent uppercase">
          Rekomendasi Ukuran M1
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Masukkan panjang kaki terpanjang (tumit hingga ujung jari) serta
          profil lebar kaki untuk mendapat saran ukuran EU.
        </p>
        <p className="mt-2 text-xs leading-relaxed text-subtle">
          Hasil dan tabel adalah estimasi berdasarkan konfigurasi katalog saat ini.
          Konversi dan kecocokan dapat berbeda antar-model; cocokkan dengan catatan
          ukuran produk dan verifikasi data M1 sebelum publikasi.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          <Field id="sg-length" label={`Panjang Kaki (${unit})`} required>
            <Input
              id="sg-length"
              type="text"
              inputMode="decimal"
              value={lengthInput}
              onChange={(event) => setLengthInput(event.target.value)}
              placeholder={unit === "cm" ? "26.0" : "260"}
              hasError={Boolean(error)}
            />
          </Field>

          <Field id="sg-unit" label="Satuan">
            <Select
              id="sg-unit"
              value={unit}
              onChange={(event) => {
                const nextUnit = event.target.value as "cm" | "mm";
                const val = Number(lengthInput.replace(",", "."));
                if (Number.isFinite(val)) {
                  setLengthInput(
                    nextUnit === "mm"
                      ? String(Math.round(val * 10))
                      : String(val / 10)
                  );
                }
                setUnit(nextUnit);
              }}
            >
              <option value="cm">Sentimeter (cm)</option>
              <option value="mm">Milimeter (mm)</option>
            </Select>
          </Field>

          <Field id="sg-width" label="Lebar Kaki">
            <Select
              id="sg-width"
              value={width}
              onChange={(event) => setWidth(event.target.value as FootWidthType)}
            >
              <option value="sempit">Sempit / Ramping</option>
              <option value="normal">Normal / Standar</option>
              <option value="lebar">Lebar</option>
            </Select>
          </Field>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-4">
          <Button type="submit" variant="primary" size="md">
            Hitung Rekomendasi
          </Button>
          {error ? (
            <p role="alert" className="text-xs text-danger">
              {error}
            </p>
          ) : null}
        </div>

        {result ? (
          <div
            role="status"
            className="mt-6 border-t border-border pt-5"
          >
            <p className="text-[11px] font-semibold tracking-[0.2em] text-subtle uppercase">
              Hasil Estimasi
            </p>
            <p className="mt-1 font-serif text-3xl font-medium text-foreground">
              EU {result.recommended.euSize}
              <span className="ml-3 text-base text-muted">
                (UK {result.recommended.ukSize} · US {result.recommended.usSize} ·{" "}
                {result.recommended.footLengthMm} mm)
              </span>
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              {result.note}
            </p>
            {result.alternative ? (
              <p className="mt-1 text-xs font-medium text-accent">
                Alternatif: EU {result.alternative.euSize} (
                {result.alternative.footLengthMm} mm)
              </p>
            ) : null}
          </div>
        ) : null}
      </form>

      {!compact ? (
        <div className="overflow-x-auto border border-border bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-[11px] font-semibold tracking-[0.16em] text-foreground uppercase">
                <th className="px-4 py-3">EU</th>
                <th className="px-4 py-3">UK</th>
                <th className="px-4 py-3">US</th>
                <th className="px-4 py-3">Panjang Kaki (mm)</th>
                <th className="px-4 py-3">Panjang Kaki (cm)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {M1_SIZE_CHART.map((row) => (
                <tr key={row.code} className="hover:bg-background/60">
                  <td className="px-4 py-3 font-medium text-foreground">{row.euSize}</td>
                  <td className="px-4 py-3 text-muted">{row.ukSize}</td>
                  <td className="px-4 py-3 text-muted">{row.usSize}</td>
                  <td className="px-4 py-3 text-muted">{row.footLengthMm} mm</td>
                  <td className="px-4 py-3 text-muted">
                    {(row.footLengthMm / 10).toFixed(1)} cm
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
