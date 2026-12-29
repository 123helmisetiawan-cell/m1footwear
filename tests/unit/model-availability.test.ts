import { describe, expect, it } from "vitest";
import {
  listLocalGlbModels,
  resolveAvailableModelUrl,
} from "@/components/three/model-availability";

describe("model availability resolver", () => {
  it("mengembalikan null untuk file GLB lokal yang belum ada di /public/models", () => {
    expect(resolveAvailableModelUrl("/models/tidak-ada.glb")).toBeNull();
  });

  it("menolak path traversal dan file non-glb", () => {
    expect(resolveAvailableModelUrl("/models/../../package.json")).toBeNull();
    expect(resolveAvailableModelUrl("/models/hero.png")).toBeNull();
  });

  it("menerima URL HTTPS eksternal yang valid dengan ekstensi .glb", () => {
    expect(resolveAvailableModelUrl("https://cdn.m1.example/models/shoe.glb")).toBe(
      "https://cdn.m1.example/models/shoe.glb"
    );
  });

  it("mengembalikan array daftar GLB lokal secara aman", () => {
    const models = listLocalGlbModels();
    expect(Array.isArray(models)).toBe(true);
  });
});
