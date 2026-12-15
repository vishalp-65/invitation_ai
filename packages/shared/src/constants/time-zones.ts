/**
 * Event times are typed as the clock on the wall at the venue, and stored as the real instant.
 * These helpers convert between the two in the event's own time zone (`settings.timezone`), so
 * countdowns, calendar entries and reminders are right wherever the event is.
 */
export const DEFAULT_TIME_ZONE = 'Asia/Kolkata';

export interface TimeZoneOption {
  /** IANA name. */
  id: string;
  /** ISO country code; the picker shows its name in the reader's language. */
  country: string;
  /** Well-known places in the zone, for countries with more than one. */
  places?: string;
}

/** The picker's list: India, then where Indian families live and hold destination events. */
export const TIME_ZONES: readonly TimeZoneOption[] = [
  { id: DEFAULT_TIME_ZONE, country: 'IN' },
  { id: 'America/New_York', country: 'US', places: 'New York, New Jersey, Atlanta' },
  { id: 'America/Chicago', country: 'US', places: 'Chicago, Dallas, Houston' },
  { id: 'America/Denver', country: 'US', places: 'Denver, Salt Lake City' },
  { id: 'America/Phoenix', country: 'US', places: 'Phoenix' },
  { id: 'America/Los_Angeles', country: 'US', places: 'California, Seattle' },
  { id: 'America/Anchorage', country: 'US', places: 'Alaska' },
  { id: 'Pacific/Honolulu', country: 'US', places: 'Hawaii' },
  { id: 'America/Toronto', country: 'CA', places: 'Toronto, Ottawa, Montreal' },
  { id: 'America/Vancouver', country: 'CA', places: 'Vancouver, Surrey' },
  { id: 'America/Edmonton', country: 'CA', places: 'Calgary, Edmonton' },
  { id: 'America/Winnipeg', country: 'CA', places: 'Winnipeg' },
  { id: 'America/Regina', country: 'CA', places: 'Regina, Saskatoon' },
  { id: 'America/Halifax', country: 'CA', places: 'Halifax' },
  { id: 'America/St_Johns', country: 'CA', places: "St. John's" },
  { id: 'Australia/Sydney', country: 'AU', places: 'Sydney, Melbourne, Canberra' },
  { id: 'Australia/Brisbane', country: 'AU', places: 'Brisbane, Gold Coast' },
  { id: 'Australia/Adelaide', country: 'AU', places: 'Adelaide' },
  { id: 'Australia/Darwin', country: 'AU', places: 'Darwin' },
  { id: 'Australia/Perth', country: 'AU', places: 'Perth' },
  { id: 'Asia/Makassar', country: 'ID', places: 'Bali' },
  { id: 'Asia/Jakarta', country: 'ID', places: 'Jakarta' },
  { id: 'Europe/London', country: 'GB' },
  { id: 'Asia/Dubai', country: 'AE' },
  { id: 'Asia/Singapore', country: 'SG' },
  { id: 'Pacific/Auckland', country: 'NZ' },
  { id: 'Europe/Vienna', country: 'AT' },
  { id: 'Asia/Bahrain', country: 'BH' },
  { id: 'Asia/Dhaka', country: 'BD' },
  { id: 'Europe/Brussels', country: 'BE' },
  { id: 'Asia/Thimphu', country: 'BT' },
  { id: 'Asia/Shanghai', country: 'CN' },
  { id: 'Europe/Copenhagen', country: 'DK' },
  { id: 'Africa/Cairo', country: 'EG' },
  { id: 'Pacific/Fiji', country: 'FJ' },
  { id: 'Europe/Helsinki', country: 'FI' },
  { id: 'Europe/Paris', country: 'FR' },
  { id: 'Europe/Berlin', country: 'DE' },
  { id: 'Europe/Athens', country: 'GR' },
  { id: 'America/Guyana', country: 'GY' },
  { id: 'Asia/Hong_Kong', country: 'HK' },
  { id: 'Europe/Dublin', country: 'IE' },
  { id: 'Europe/Rome', country: 'IT' },
  { id: 'Asia/Tokyo', country: 'JP' },
  { id: 'Africa/Nairobi', country: 'KE' },
  { id: 'Asia/Kuwait', country: 'KW' },
  { id: 'Asia/Kuala_Lumpur', country: 'MY' },
  { id: 'Indian/Maldives', country: 'MV' },
  { id: 'Indian/Mauritius', country: 'MU' },
  { id: 'Asia/Kathmandu', country: 'NP' },
  { id: 'Europe/Amsterdam', country: 'NL' },
  { id: 'Africa/Lagos', country: 'NG' },
  { id: 'Europe/Oslo', country: 'NO' },
  { id: 'Asia/Muscat', country: 'OM' },
  { id: 'Asia/Karachi', country: 'PK' },
  { id: 'Asia/Manila', country: 'PH' },
  { id: 'Europe/Warsaw', country: 'PL' },
  { id: 'Europe/Lisbon', country: 'PT' },
  { id: 'Asia/Qatar', country: 'QA' },
  { id: 'Asia/Riyadh', country: 'SA' },
  { id: 'Africa/Johannesburg', country: 'ZA' },
  { id: 'Asia/Seoul', country: 'KR' },
  { id: 'Europe/Madrid', country: 'ES' },
  { id: 'Asia/Colombo', country: 'LK' },
  { id: 'Europe/Stockholm', country: 'SE' },
  { id: 'Europe/Zurich', country: 'CH' },
  { id: 'Africa/Dar_es_Salaam', country: 'TZ' },
  { id: 'Asia/Bangkok', country: 'TH' },
  { id: 'America/Port_of_Spain', country: 'TT' },
  { id: 'Europe/Istanbul', country: 'TR' },
  { id: 'Africa/Kampala', country: 'UG' },
  { id: 'Asia/Ho_Chi_Minh', country: 'VN' },
];

export interface WallTime {
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm, 24 h */
  time: string;
}

const formats = new Map<string, Intl.DateTimeFormat>();
/** Throws a RangeError for a zone that does not exist. */
function formatFor(timeZone: string): Intl.DateTimeFormat {
  let f = formats.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    formats.set(timeZone, f);
  }
  return f;
}

export function isTimeZone(timeZone: string): boolean {
  if (!timeZone) return false;
  try {
    formatFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

/** An instant as the date and time on the wall in a zone. */
export function isoToWall(iso: string | number | Date, timeZone: string): WallTime {
  const parts = formatFor(timeZone).formatToParts(new Date(iso));
  const p = (type: string) => parts.find((x) => x.type === type)?.value ?? '';
  return { date: `${p('year')}-${p('month')}-${p('day')}`, time: `${p('hour')}:${p('minute')}` };
}

const DAY = 86_400_000;
/** Minutes ahead of UTC at an instant. */
function offsetAt(ms: number, timeZone: string): number {
  const { date, time } = isoToWall(ms, timeZone);
  return Math.round((Date.parse(`${date}T${time}:00Z`) - ms) / 60_000);
}

/**
 * A typed date and time (6 pm when no time was picked) as ISO with the zone's offset on that day.
 * An hour repeated when the clocks go back means the first one; an hour skipped when they go
 * forward becomes the hour after. An unfinished date gives a string `Date.parse` calls NaN.
 */
export function wallToIso(date: string, time: string, timeZone: string): string {
  const wall = `${date}T${time || '18:00'}:00`;
  const ms = Date.parse(`${wall}Z`);
  if (Number.isNaN(ms)) return `${wall}Z`;
  const before = offsetAt(ms - DAY, timeZone);
  const after = offsetAt(ms + DAY, timeZone);
  const offset = [before, after].find((o) => offsetAt(ms - o * 60_000, timeZone) === o) ?? before;
  const abs = Math.abs(offset);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${wall}${offset < 0 ? '-' : '+'}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

/** Whole calendar days from today to an instant, both as dates in the zone (negative once past). */
export function wallDaysUntil(iso: string | Date, timeZone: string, now = new Date()): number {
  const day = (d: string | Date) => Date.parse(`${isoToWall(d, timeZone).date}T00:00:00Z`);
  return Math.round((day(iso) - day(now)) / DAY);
}
