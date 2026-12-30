import { describe, expect, it } from "vitest";
import { clock, dayOf, romeTime, shortDate, when } from "@/lib/time";

describe("time in Italy", () => {
  it("is right in winter and in summer", () => {
    expect(romeTime("2026-12-30", "09:12").toISOString()).toBe("2026-12-30T08:12:00.000Z");
    expect(romeTime("2026-07-01", "09:12").toISOString()).toBe("2026-07-01T07:12:00.000Z");
  });

  it("knows the Italian day, not the server's", () => {
    const justAfterMidnight = new Date("2026-12-30T23:30:00Z");
    expect(dayOf(justAfterMidnight)).toBe("2026-12-31");
    expect(clock(justAfterMidnight)).toBe("00:30");
  });

  it("shows the time today, the day this week, and the date before that", () => {
    const now = romeTime("2026-12-30", "12:00");
    expect(when(romeTime("2026-12-30", "09:12"), now)).toBe("09:12");
    expect(when(romeTime("2026-12-28", "11:00"), now)).toBe("Mon");
    expect(when(romeTime("2026-11-12", "11:00"), now)).toBe("12 Nov");
    expect(shortDate("2026-06-17")).toBe("17 Jun");
  });
});
