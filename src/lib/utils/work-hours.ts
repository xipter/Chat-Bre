const WEEKDAYS: Record<string, number> = {
	Sun: 7,
	Mon: 1,
	Tue: 2,
	Wed: 3,
	Thu: 4,
	Fri: 5,
	Sat: 6
};

function parseTime(value: string): number {
	if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
		throw new Error(`Invalid schedule time: ${value}`);
	}

	const [hours, minutes] = value.split(':').map(Number);
	return hours * 60 + minutes;
}

function getLocalWeekdayAndMinutes(date: Date, timezone: string): { weekday: number; minutes: number } {
	const parts = new Intl.DateTimeFormat('en-US', {
		timeZone: timezone,
		weekday: 'short',
		hour: '2-digit',
		minute: '2-digit',
		hourCycle: 'h23'
	}).formatToParts(date);
	const weekdayLabel = parts.find((part) => part.type === 'weekday')?.value;
	const hour = Number(parts.find((part) => part.type === 'hour')?.value);
	const minute = Number(parts.find((part) => part.type === 'minute')?.value);
	const weekday = weekdayLabel ? WEEKDAYS[weekdayLabel] : undefined;

	if (weekday === undefined || !Number.isInteger(hour) || !Number.isInteger(minute)) {
		throw new Error('Unable to resolve local time for schedule.');
	}

	return { weekday, minutes: hour * 60 + minute };
}

export function isWithinSchedule(
	date: Date,
	days: readonly number[],
	startTime: string,
	endTime: string,
	timezone: string
): boolean {
	const start = parseTime(startTime);
	const end = parseTime(endTime);
	const { weekday, minutes } = getLocalWeekdayAndMinutes(date, timezone);
	const activeDays = new Set(days);

	if (start === end) return activeDays.has(weekday);
	if (start < end) return activeDays.has(weekday) && minutes >= start && minutes < end;

	if (minutes >= start) return activeDays.has(weekday);
	if (minutes < end) return activeDays.has(weekday === 1 ? 7 : weekday - 1);
	return false;
}

export function parseScheduleDays(value: string): number[] | null {
	if (!value.trim()) return null;

	const days = value.split(',').map((part) => Number(part));
	if (
		days.some((day) => !Number.isInteger(day) || day < 1 || day > 7) ||
		new Set(days).size !== days.length
	) {
		return null;
	}

	return days.sort((a, b) => a - b);
}

export function isValidScheduleTime(value: string): boolean {
	return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}
