import { describe, expect, test } from 'bun:test';
import { isWithinSchedule, isValidScheduleTime, parseScheduleDays } from './work-hours.js';

describe('isWithinSchedule', () => {
	test('uses a weekly interval with an inclusive start and exclusive end', () => {
		const monday = new Date('2026-01-05T10:00:00.000Z');

		expect(isWithinSchedule(monday, [1, 2, 3, 4, 5], '09:00', '17:00', 'UTC')).toBe(true);
		expect(
			isWithinSchedule(new Date('2026-01-05T17:00:00.000Z'), [1], '09:00', '17:00', 'UTC')
		).toBe(false);
		expect(isWithinSchedule(monday, [2, 3, 4, 5, 6], '09:00', '17:00', 'UTC')).toBe(false);
	});

	test('supports schedules that cross midnight using the start day', () => {
		expect(
			isWithinSchedule(new Date('2026-01-05T23:30:00.000Z'), [1], '22:00', '06:00', 'UTC')
		).toBe(true);
		expect(
			isWithinSchedule(new Date('2026-01-06T05:59:00.000Z'), [1], '22:00', '06:00', 'UTC')
		).toBe(true);
		expect(
			isWithinSchedule(new Date('2026-01-06T06:00:00.000Z'), [1], '22:00', '06:00', 'UTC')
		).toBe(false);
	});

	test('evaluates the schedule in the configured timezone', () => {
		expect(
			isWithinSchedule(
				new Date('2026-01-05T01:00:00.000Z'),
				[1],
				'08:00',
				'17:00',
				'Asia/Jakarta'
			)
		).toBe(true);
	});

	test('uses ISO weekdays with Sunday as day seven', () => {
		expect(
			isWithinSchedule(new Date('2026-01-04T10:00:00.000Z'), [7], '08:00', '17:00', 'UTC')
		).toBe(true);
	});

	test('treats identical start and end times as a full active day', () => {
		expect(
			isWithinSchedule(new Date('2026-01-05T12:00:00.000Z'), [1], '00:00', '00:00', 'UTC')
		).toBe(true);
		expect(
			isWithinSchedule(new Date('2026-01-06T12:00:00.000Z'), [1], '00:00', '00:00', 'UTC')
		).toBe(false);
	});

	test('validates day and time input', () => {
		expect(parseScheduleDays('1,2,7')).toEqual([1, 2, 7]);
		expect(parseScheduleDays('1,2,2')).toBeNull();
		expect(parseScheduleDays('0,8')).toBeNull();
		expect(isValidScheduleTime('23:59')).toBe(true);
		expect(isValidScheduleTime('24:00')).toBe(false);
		expect(() =>
			isWithinSchedule(new Date('2026-01-05T10:00:00.000Z'), [1], '24:00', '17:00', 'UTC')
		).toThrow('Invalid schedule time');
	});
});
