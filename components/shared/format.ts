const number = new Intl.NumberFormat("en-US");
// all pipeline buckets are UTC, so always format in UTC
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const dateTime = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" });

export const formatNumber = (n: number | null) => (n === null ? "Unknown" : number.format(n));
export const formatDate = (iso: string | null) => (iso ? date.format(new Date(iso)) : "None in this window");
export const formatDateTime = (iso: string) => `${dateTime.format(new Date(iso))} UTC`;
