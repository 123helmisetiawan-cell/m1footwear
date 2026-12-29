import { describe, expect, it } from "vitest";
import { recommendM1Size } from "@/modules/catalog/size-guide";

describe("size guide recommender", () => {
  it("merekomendasikan ukuran EU sesuai panjang dan lebar normal", () => {
    const normal = recommendM1Size({ footLengthMm: 260, footWidth: "normal" });
    expect(normal.recommended.euSize).toBe("42");
    expect(normal.outOfRange).toBeNull();
  });

  it("memberikan kelonggaran ekstra untuk kaki lebar", () => {
    const wide = recommendM1Size({ footLengthMm: 260, footWidth: "lebar" });
    expect(wide.recommended.euSize).toBe("43");
    expect(wide.alternative?.euSize).toBe("44");
  });

  it("menangani panjang kaki di luar rentang EU 39–44", () => {
    const small = recommendM1Size({ footLengthMm: 220, footWidth: "normal" });
    expect(small.outOfRange).toBe("too_small");
    expect(small.recommended.euSize).toBe("39");

    const large = recommendM1Size({ footLengthMm: 300, footWidth: "normal" });
    expect(large.outOfRange).toBe("too_large");
    expect(large.recommended.euSize).toBe("44");
  });

  it("menolak input panjang kaki tidak masuk akal", () => {
    expect(() =>
      recommendM1Size({ footLengthMm: 50, footWidth: "normal" })
    ).toThrow(RangeError);
  });
});
