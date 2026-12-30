export function toLocalDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isLocalDate(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    toLocalDateKey(localDateAsDate(value)) === value
  );
}

export function localDateAsDate(localDate: string) {
  const [year, month, day] = localDate.split('-').map(Number);
  return new Date(year!, month! - 1, day!, 12);
}

/** The local date key of the day before `localDate`. */
export function previousLocalDate(localDate: string) {
  const date = localDateAsDate(localDate);
  date.setDate(date.getDate() - 1);
  return toLocalDateKey(date);
}

type DateValue = Date | string | number;

export function dateTimestamp(date: DateValue) {
  return date instanceof Date ? date.getTime() : new Date(date).getTime();
}

export function formatClock(date: DateValue) {
  const normalizedDate = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(normalizedDate);
}

const weekdayFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'short' });

/** "Fri 18 Sep" */
export function formatDayLabel(localDate: string) {
  const date = localDateAsDate(localDate);
  return `${weekdayFormat.format(date)} ${date.getDate()} ${monthFormat.format(date)}`;
}
