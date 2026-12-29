export type FootWidthType = "sempit" | "normal" | "lebar";

export interface SizeChartRow {
  code: string;
  euSize: string;
  ukSize: string;
  usSize: string;
  footLengthMm: number;
}

export const M1_SIZE_CHART: readonly SizeChartRow[] = [
  { code: "EU39", euSize: "39", ukSize: "6", usSize: "7", footLengthMm: 245 },
  { code: "EU40", euSize: "40", ukSize: "6.5", usSize: "7.5", footLengthMm: 250 },
  { code: "EU41", euSize: "41", ukSize: "7", usSize: "8", footLengthMm: 258 },
  { code: "EU42", euSize: "42", ukSize: "8", usSize: "9", footLengthMm: 265 },
  { code: "EU43", euSize: "43", ukSize: "9", usSize: "10", footLengthMm: 272 },
  { code: "EU44", euSize: "44", ukSize: "9.5", usSize: "10.5", footLengthMm: 280 },
];

export interface SizeRecommendationInput {
  footLengthMm: number;
  footWidth: FootWidthType;
}

export interface SizeRecommendationResult {
  recommended: SizeChartRow;
  alternative: SizeChartRow | null;
  note: string;
  outOfRange: "too_small" | "too_large" | null;
}

/**
 * Rekomendasi ukuran berdasarkan panjang kaki (mm) dan lebar kaki.
 * Menambahkan kelonggaran ruang gerak standar 5 mm (+4 mm ekstra untuk kaki lebar).
 */
export function recommendM1Size(
  input: SizeRecommendationInput
): SizeRecommendationResult {
  if (!Number.isFinite(input.footLengthMm) || input.footLengthMm < 180 || input.footLengthMm > 330) {
    throw new RangeError("Panjang kaki harus berada antara 180 mm hingga 330 mm (18–33 cm).");
  }

  const allowanceMm =
    input.footWidth === "lebar" ? 7 : input.footWidth === "sempit" ? 0 : 3;
  const effectiveMm = input.footLengthMm + allowanceMm;

  const first = M1_SIZE_CHART[0]!;
  const last = M1_SIZE_CHART[M1_SIZE_CHART.length - 1]!;

  if (effectiveMm < first.footLengthMm - 4) {
    return {
      recommended: first,
      alternative: null,
      outOfRange: "too_small",
      note: "Panjang kaki Anda di bawah ukuran terkecil M1 (EU 39). Pertimbangkan insole tambahan jika tetap memilih EU 39.",
    };
  }

  if (effectiveMm > last.footLengthMm + 4) {
    return {
      recommended: last,
      alternative: null,
      outOfRange: "too_large",
      note: "Panjang kaki Anda melebihi ukuran terbesar M1 saat ini (EU 44). Ukuran lebih besar belum tersedia.",
    };
  }

  let matchIndex = M1_SIZE_CHART.findIndex((row) => effectiveMm <= row.footLengthMm);
  if (matchIndex === -1) {
    matchIndex = M1_SIZE_CHART.length - 1;
  }

  const recommended = M1_SIZE_CHART[matchIndex]!;
  const nextRow = M1_SIZE_CHART[matchIndex + 1] ?? null;
  const prevRow = matchIndex > 0 ? (M1_SIZE_CHART[matchIndex - 1] ?? null) : null;

  let alternative: SizeChartRow | null = null;
  let note = `Cocok untuk panjang kaki ${input.footLengthMm} mm dengan profil lebar ${input.footWidth}.`;

  if (input.footWidth === "lebar" && nextRow) {
    alternative = nextRow;
    note += ` Jika Anda menyukai ruang depan lebih lega, pertimbangkan naik setengah/satu tingkat ke EU ${nextRow.euSize}.`;
  } else if (input.footWidth === "sempit" && prevRow && input.footLengthMm <= prevRow.footLengthMm + 2) {
    alternative = prevRow;
    note += ` Untuk rasa pas (snug fit), Anda juga dapat mempertimbangkan EU ${prevRow.euSize}.`;
  }

  return {
    recommended,
    alternative,
    outOfRange: null,
    note,
  };
}
