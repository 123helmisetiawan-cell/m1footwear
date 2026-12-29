import { describe, expect, it } from "vitest";
import { cn } from "@/lib/cn";

describe("cn utility", () => {
  it("menggabungkan class aktif dan mengabaikan falsy", () => {
    expect(cn("px-4", false, null, undefined, "py-2", true && "text-sm")).toBe(
      "px-4 py-2 text-sm"
    );
  });
});
