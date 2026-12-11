import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, tripForecast, ruleTips, isSevere } from './weather.service.js';

const daily = ['2026-12-11', '2026-12-12', '2026-12-13'].map((date, i) => ({
  date, tempMinC: 18, tempMaxC: 26, precipitationChance: i === 1 ? 90 : 0, uvIndex: 4, icon: i === 1 ? 'heavy-rain' : 'clear',
}));

test('addDays crosses month and year boundaries', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
});

test('tripForecast keeps only trip days inside the horizon, numbered from 1', () => {
  const trip = tripForecast(daily, '2026-12-12', 5);
  assert.deepEqual(trip.map((d) => [d.date, d.tripDay]), [['2026-12-12', 1], ['2026-12-13', 2]]);
});

test('ruleTips warns about rain on the right trip day', () => {
  const trip = tripForecast(daily, '2026-12-11', 3);
  assert.ok(isSevere(trip[1]));
  const tips = ruleTips(trip);
  assert.match(tips[0].text, /day 2/);
  assert.ok(tips.some((t) => t.icon === 'alert'));
});
