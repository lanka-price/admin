const timezone = "Asia/Colombo";
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: timezone });
const headerFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: timezone });
const timestampFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: timezone });
const numbers = new Intl.NumberFormat("en-GB");

export function formatAdminDate(value?: string | null, header = false) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? (header ? headerFormat : dateFormat).format(date) : "—";
}

export function formatAdminTime(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? timestampFormat.format(date) : "—";
}

export function formatCount(value?: number | null) {
  return value == null || !Number.isFinite(Number(value)) ? "—" : numbers.format(Number(value));
}

export function statusTone(status: string) {
  if (/^(success|completed?|parsed|fresh)$/i.test(status)) return "good";
  if (/failed|error|stale/i.test(status)) return "danger";
  if (/skip|partial|running|pending|unchanged|lag|queued/i.test(status)) return "warn";
  return "neutral";
}

export function statusLabel(status: string) {
  return status.toLowerCase().replace(/_/g, " ").replace(/^./, (first) => first.toUpperCase());
}

export function safeSourceUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}
