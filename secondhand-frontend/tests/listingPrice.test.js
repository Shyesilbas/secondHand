import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeApp, load } from './support.js';

const { listingPricing } = await load('listing/utils/listingPricing.js');
after(closeApp);

test('a campaign below the list price is what the buyer pays', () => {
  assert.deepEqual(listingPricing({ price: 200, campaignPrice: 150, campaignId: 'c1' }), {
    currentPrice: 150,
    listPrice: 200,
    isDiscounted: true,
    discountPercent: 25,
  });
});

test('a campaign that is not lower, or a price without its campaign, changes nothing', () => {
  for (const listing of [
    { price: 200, campaignPrice: 200, campaignId: 'c1' },
    { price: 200, campaignPrice: 250, campaignId: 'c1' },
    { price: 200, campaignPrice: 150 },
    { price: 200, campaignPrice: null, campaignId: 'c1' },
  ]) {
    assert.equal(listingPricing(listing).currentPrice, 200);
    assert.equal(listingPricing(listing).isDiscounted, false);
  }
});

test('prices that arrive as text are compared as numbers', () => {
  assert.equal(listingPricing({ price: '1000', campaignPrice: '900', campaignId: 'c1' }).currentPrice, '900');
});
