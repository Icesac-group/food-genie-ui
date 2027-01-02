import type { WeekOption } from "@/store/subscriptionStore";

/**
 * First delivery date for an order.
 *
 * Delivery days are Monday & Thursday of the selected week, so the first
 * delivery is the Monday the selected week starts. The selected week is
 * persisted in the subscription store through checkout, so this must read
 * it rather than recomputing "next Monday" from today — recomputing ignores
 * both the customer's week selection and the Thursday order cutoff
 * (orders for a week close the Thursday before it starts, 23:59).
 *
 * Fallback when no week is selected (e.g. restored/legacy state): earliest
 * Monday whose Thursday cutoff has not yet passed.
 */
export function getFirstDeliveryDate(
  selectedWeek?: Pick<WeekOption, "startDate"> | null,
  today: Date = new Date()
): Date {
  if (selectedWeek?.startDate) {
    const start = new Date(selectedWeek.startDate);
    if (!Number.isNaN(start.getTime())) {
      // startDate is stored as an ISO instant of local midnight; use its
      // local calendar date (the Monday) as the first delivery day.
      return new Date(start.getFullYear(), start.getMonth(), start.getDate());
    }
  }

  // Next Monday strictly after today, then skip weeks whose Thursday
  // cutoff (4 days before that Monday) has already passed.
  const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const daysUntilMonday = (8 - monday.getDay()) % 7 || 7;
  monday.setDate(monday.getDate() + daysUntilMonday);

  const cutoff = new Date(monday);
  cutoff.setDate(monday.getDate() - 4);
  cutoff.setHours(23, 59, 59, 999);
  if (today > cutoff) {
    monday.setDate(monday.getDate() + 7);
  }
  return monday;
}

export function formatFirstDeliveryDate(
  selectedWeek?: Pick<WeekOption, "startDate"> | null,
  today: Date = new Date()
): string {
  return getFirstDeliveryDate(selectedWeek, today).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}
