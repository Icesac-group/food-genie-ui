import { formatFirstDeliveryDate, getFirstDeliveryDate } from "@/lib/delivery-date";
import { getWeekOptions } from "@/store/subscriptionStore";

describe("first delivery date", () => {
  it("uses the selected week Monday, not next Monday (nedu Jan 1 case)", () => {
    // Fri Jan 1 2027, selected week of Mon Jan 11 2027
    const selected = { startDate: new Date(2027, 0, 11).toISOString() };
    expect(formatFirstDeliveryDate(selected, new Date(2027, 0, 1, 19, 9))).toBe(
      "January 11, 2027"
    );
  });

  it("fallback respects Thursday cutoff: Fri Jan 1 -> Jan 11, not Jan 4", () => {
    expect(formatFirstDeliveryDate(null, new Date(2027, 0, 1, 19, 9))).toBe(
      "January 11, 2027"
    );
  });

  it("fallback before cutoff: Wed Dec 30 2026 -> Mon Jan 4 2027", () => {
    expect(formatFirstDeliveryDate(null, new Date(2026, 11, 30, 12))).toBe(
      "January 4, 2027"
    );
  });

  it("selected week from getWeekOptions shape round-trips", () => {
    const weeks = getWeekOptions();
    const open = weeks.find((w) => !w.isClosed)!;
    const d = getFirstDeliveryDate(open);
    expect(d.getDay()).toBe(1); // Monday
    expect(d.getDate()).toBe(new Date(open.startDate).getDate());
  });
});
