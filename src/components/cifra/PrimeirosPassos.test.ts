import { describe, expect, it } from "vitest";
import { proximoDia } from "./PrimeirosPassos";

describe("proximoDia", () => {
  it("uses this month when the day is still ahead, otherwise next month, clamped to month end", () => {
    expect(proximoDia(22, "2026-12-18")).toBe("2026-12-22");
    expect(proximoDia(18, "2026-12-18")).toBe("2026-12-18");
    expect(proximoDia(5, "2026-12-18")).toBe("2027-01-05");
    expect(proximoDia(31, "2027-02-10")).toBe("2027-02-28");
  });
});
