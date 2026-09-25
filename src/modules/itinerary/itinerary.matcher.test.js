import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { scoreTags, excludeConflicts, rankHotels, rankRestaurants, rankAttractions } from './itinerary.matcher.js';

const tagFilter = { primary: ['nature', 'adventure'], secondary: ['view'] };

describe('scoreTags', () => {
  test('scores 2 points per primary tag match and 1 per secondary', () => {
    const entity = { suggestedFor: ['nature', 'view', 'luxury'] };
    // nature (primary, +2) + view (secondary, +1) = 3; adventure and luxury don't count
    assert.equal(scoreTags(entity, tagFilter), 3);
  });

  test('scores 0 when suggestedFor is missing entirely', () => {
    assert.equal(scoreTags({}, tagFilter), 0);
  });

  test('scores 0 when there is no overlap at all', () => {
    assert.equal(scoreTags({ suggestedFor: ['urban', 'luxury'] }, tagFilter), 0);
  });
});

describe('excludeConflicts', () => {
  test('drops candidates whose notSuggestedFor overlaps the target tag set', () => {
    const entities = [
      { id: 'a', notSuggestedFor: ['nature'] },
      { id: 'b', notSuggestedFor: ['urban'] },
    ];
    const result = excludeConflicts(entities, tagFilter);
    assert.deepEqual(result.map((e) => e.id), ['b']);
  });

  test('falls back to the unfiltered list when exclusion would empty the pool', () => {
    const entities = [
      { id: 'a', notSuggestedFor: ['nature'] },
      { id: 'b', notSuggestedFor: ['adventure'] },
    ];
    const result = excludeConflicts(entities, tagFilter);
    assert.deepEqual(result.map((e) => e.id), ['a', 'b']);
  });

  test('keeps everything when nothing conflicts', () => {
    const entities = [{ id: 'a', notSuggestedFor: [] }, { id: 'b' }];
    const result = excludeConflicts(entities, tagFilter);
    assert.equal(result.length, 2);
  });
});

describe('rankHotels', () => {
  test('ranks by score desc, then cheaper tier, then price', () => {
    const hotels = [
      { id: 'cheap-match', category: 'Budget', price: '1000', suggestedFor: ['nature'] },
      { id: 'no-match', category: 'Budget', price: '500', suggestedFor: [] },
      { id: 'expensive-match', category: 'Luxury', price: '9000', suggestedFor: ['nature', 'adventure'] },
    ];
    const ranked = rankHotels(hotels, tagFilter);
    assert.deepEqual(ranked.map((h) => h.id), ['expensive-match', 'cheap-match', 'no-match']);
  });

  test('tie-breaks equal scores by tier then price', () => {
    const hotels = [
      { id: 'standard', category: 'Standard', price: '2000', suggestedFor: ['nature'] },
      { id: 'budget-pricier', category: 'Budget', price: '3000', suggestedFor: ['nature'] },
      { id: 'budget-cheaper', category: 'Budget', price: '1000', suggestedFor: ['nature'] },
    ];
    const ranked = rankHotels(hotels, tagFilter);
    assert.deepEqual(ranked.map((h) => h.id), ['budget-cheaper', 'budget-pricier', 'standard']);
  });
});

describe('rankRestaurants', () => {
  test('ranks by score desc, then cheaper tier, then rating desc', () => {
    const restaurants = [
      { id: 'a', priceTier: 'Standard', rating: '4.0', suggestedFor: ['nature'] },
      { id: 'b', priceTier: 'Standard', rating: '4.8', suggestedFor: ['nature'] },
      { id: 'c', priceTier: 'Budget', rating: '3.5', suggestedFor: [] },
    ];
    const ranked = rankRestaurants(restaurants, tagFilter);
    assert.deepEqual(ranked.map((r) => r.id), ['b', 'a', 'c']);
  });
});

describe('rankAttractions', () => {
  test('ranks by score desc, then rating desc', () => {
    const attractions = [
      { id: 'a', rating: '4.9', suggestedFor: [] },
      { id: 'b', rating: '4.0', suggestedFor: ['nature', 'adventure'] },
      { id: 'c', rating: '4.5', suggestedFor: ['nature', 'adventure'] },
    ];
    const ranked = rankAttractions(attractions, tagFilter);
    assert.deepEqual(ranked.map((a) => a.id), ['c', 'b', 'a']);
  });
});
