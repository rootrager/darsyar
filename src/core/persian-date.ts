/**
 * Persian (Jalali / Shamsi) date formatting and exam countdown utilities.
 * Uses the runtime's native Intl Persian calendar (zero external deps, works offline).
 */

export const PERSIAN_MONTHS = [
	"فروردین",
	"اردیبهشت",
	"خرداد",
	"تیر",
	"مرداد",
	"شهریور",
	"مهر",
	"آبان",
	"آذر",
	"دی",
	"بهمن",
	"اسفند",
] as const;

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export function toPersianDigits(input: string | number): string {
	return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function toAsciiDigits(input: string): string {
	return input
		.replace(/[۰-۹]/g, (ch) => String(PERSIAN_DIGITS.indexOf(ch)))
		.replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660));
}

/** Format a Date (or ISO string) into Persian long date, e.g. "۱۴ آذر ۱۴۰۵". */
export function formatPersianDate(date: Date | string = new Date()): string {
	const d = typeof date === "string" ? new Date(date) : date;
	if (Number.isNaN(d.getTime())) return typeof date === "string" ? toPersianDigits(date) : "";
	try {
		return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
			year: "numeric",
			month: "long",
			day: "numeric",
			timeZone: "Asia/Tehran",
		}).format(d);
	} catch {
		return d.toISOString().slice(0, 10);
	}
}

/** Format a Date into numeric Jalali YYYY/MM/DD in ASCII digits, e.g. "1405/09/14". */
export function formatJalaliNumeric(date: Date = new Date()): string {
	try {
		const parts = new Intl.DateTimeFormat("en-US-u-ca-persian", {
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			timeZone: "Asia/Tehran",
		}).formatToParts(date);
		const y = parts.find((p) => p.type === "year")?.value ?? "";
		const m = parts.find((p) => p.type === "month")?.value ?? "";
		const d = parts.find((p) => p.type === "day")?.value ?? "";
		if (y && m && d) return `${y}/${m}/${d}`;
	} catch {
		// fallback below
	}
	return date.toISOString().slice(0, 10);
}

/**
 * Format an examDate string for display.
 * Accepts either a Jalali string ("1405/10/15" or "۱۴۰۵/۱۰/۱۵") or a legacy ISO date ("2027-01-05").
 */
export function displayExamDate(examDate: string): string {
	const ascii = toAsciiDigits(examDate.trim());
	// Already Jalali YYYY/MM/DD
	const jalaliMatch = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(ascii);
	if (jalaliMatch) {
		const year = Number(jalaliMatch[1]);
		const month = Number(jalaliMatch[2]);
		const day = Number(jalaliMatch[3]);
		if (year >= 1300 && year <= 1500 && month >= 1 && month <= 12 && day >= 1 && day <= 31) {
			return `${toPersianDigits(day)} ${PERSIAN_MONTHS[month - 1]} ${toPersianDigits(year)}`;
		}
	}
	return formatPersianDate(ascii);
}

/** Exact Jalali (Solar Hijri) to Gregorian conversion (returns UTC midnight Date). */
export function jalaliToGregorian(jy: number, jm: number, jd: number): Date {
	const gyBase = jy > 979 ? 1600 : 621;
	const jYear = jy > 979 ? jy - 979 : jy;
	let days =
		365 * jYear +
		Math.floor(jYear / 33) * 8 +
		Math.floor(((jYear % 33) + 3) / 4) +
		78 +
		jd +
		(jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
	let gy = gyBase + 400 * Math.floor(days / 146097);
	days %= 146097;
	if (days > 36524) {
		gy += 100 * Math.floor(--days / 36524);
		days %= 36524;
		if (days >= 365) days++;
	}
	gy += 4 * Math.floor(days / 1461);
	days %= 1461;
	if (days > 365) {
		gy += Math.floor((days - 1) / 365);
		days = (days - 1) % 365;
	}
	let gd = days + 1;
	const salA = [0, 31, (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
	let gm = 1;
	while (gm <= 12 && gd > salA[gm]!) {
		gd -= salA[gm]!;
		gm++;
	}
	return new Date(Date.UTC(gy, gm - 1, gd));
}

/** Compute whole days remaining until an examDate (Jalali YYYY/MM/DD or ISO YYYY-MM-DD). */
export function daysUntilExam(examDate: string | undefined, now: Date = new Date()): number | null {
	if (!examDate?.trim()) return null;
	const ascii = toAsciiDigits(examDate.trim());
	const match = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(ascii);
	if (!match) return null;
	const y = Number(match[1]);
	const m = Number(match[2]);
	const d = Number(match[3]);
	let target: Date;
	if (y >= 1300 && y <= 1500) {
		target = jalaliToGregorian(y, m, d);
	} else {
		target = new Date(Date.UTC(y, m - 1, d));
	}
	if (Number.isNaN(target.getTime())) return null;
	const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
	return Math.round((target.getTime() - todayUtc) / 86_400_000);
}
