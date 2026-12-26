const number = new Intl.NumberFormat("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
// All pipeline buckets are UTC, so always format in UTC.
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const dateTime = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export const formatNumber = (n: number | null) => (n === null ? "Unknown" : number.format(n));
export const formatCompactNumber = (n: number | null) => (n === null ? "Unknown" : compact.format(n));
export const formatDate = (iso: string | null) => (iso ? date.format(new Date(iso)) : "None in window");
export const formatShortDay = (day: string) => shortDay.format(new Date(`${day}T00:00:00Z`));
export const formatDateTime = (iso: string) => `${dateTime.format(new Date(iso))} UTC`;
export const formatDaysLabel = (days: number) => `${number.format(days)} ${days === 1 ? "day" : "days"}`;
