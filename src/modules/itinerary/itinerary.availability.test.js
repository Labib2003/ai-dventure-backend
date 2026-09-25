import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { rollAvailability, RETRY_BOUND } from './itinerary.availability.js';

describe('rollAvailability', () => {
  let originalRandom;

  beforeEach(() => {
    originalRandom = Math.random;
  });

  afterEach(() => {
    Math.random = originalRandom;
  });

  test('RETRY_BOUND is 3', () => {
    assert.equal(RETRY_BOUND, 3);
  });

  test('attempt 1 succeeds when the roll is under the 65% threshold', () => {
    Math.random = () => 0.1;
    const result = rollAvailability({ category: 'hotel', attempt: 1 });
    assert.deepEqual(result, { success: true });
  });

  test('attempt 1 fails with a reason when the roll is at/above the 65% threshold', () => {
    Math.random = () => 0.9;
    const result = rollAvailability({ category: 'hotel', attempt: 1 });
    assert.equal(result.success, false);
    assert.equal(typeof result.reason, 'string');
    assert.ok(result.reason.length > 0);
  });

  test('attempt 2 follows the same 65% roll as attempt 1', () => {
    Math.random = () => 0.9;
    const result = rollAvailability({ category: 'activity', attempt: 2 });
    assert.equal(result.success, false);
  });

  test('attempt 3 (RETRY_BOUND) force-succeeds regardless of the roll or killswitch value', () => {
    Math.random = () => 0.999; // would fail at attempts 1-2
    const withKillswitchFalse = rollAvailability({ category: 'restaurant', attempt: 3, killswitch: false });
    const withKillswitchTrue = rollAvailability({ category: 'restaurant', attempt: 3, killswitch: true });
    assert.deepEqual(withKillswitchFalse, { success: true });
    assert.deepEqual(withKillswitchTrue, { success: true });
  });

  test('denial reasons are drawn from a category-specific pool', () => {
    Math.random = () => 0.99;
    const result = rollAvailability({ category: 'restaurant', attempt: 1 });
    assert.match(result.reason, /table|kitchen|event/i);
  });

  test('falls back to a generic reason pool for an unknown category', () => {
    Math.random = () => 0.99;
    const result = rollAvailability({ category: 'unknown-category', attempt: 1 });
    assert.equal(typeof result.reason, 'string');
  });
});
