import { describe, expect, it } from "vitest";
import { Prisma } from "@/generated/prisma-client/client";
import { isDatabaseUnavailableError } from "@/lib/prisma-errors";

describe("database availability error detection", () => {
  it("recognizes MariaDB connection-pool timeouts from the Prisma adapter", () => {
    const error = new Prisma.PrismaClientKnownRequestError("Database request failed.", {
      code: "P2039",
      clientVersion: "test",
      meta: {
        driverAdapterError: {
          name: "DriverAdapterError",
          cause: { originalCode: 45028, kind: "mysql" },
        },
      },
    });

    expect(isDatabaseUnavailableError(error)).toBe(true);
  });

  it("does not classify unrelated database or application errors as unavailable", () => {
    const databaseError = new Prisma.PrismaClientKnownRequestError("Constraint failed.", {
      code: "P2039",
      clientVersion: "test",
      meta: { driverAdapterError: { cause: { originalCode: 1062 } } },
    });

    expect(isDatabaseUnavailableError(databaseError)).toBe(false);
    expect(isDatabaseUnavailableError(new Error("Unexpected application error."))).toBe(false);
  });
});
