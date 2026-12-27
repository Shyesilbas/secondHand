import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeApp, load, mountHook, reject, stub, USER } from './support.js';

const { useShowcasePurchase } = await load('showcase/hooks/useShowcasePurchase.js');
const { usePayListingFee } = await load('payments/hooks/useListingPaymentFlow.js');
const { showcaseService } = await load('showcase/services/showcaseService.js');
const { listingService } = await load('listing/services/listingService.js');
const { paymentService } = await load('payments/services/paymentService.js');
const { QUERY_KEYS } = await load('common/constants/queryKeys.js');
after(closeApp);

const mountShowcase = (purchase) => {
  stub(showcaseService, 'getQuotes', () => []);
  stub(showcaseService, 'getUserShowcases', () => []);
  stub(listingService, 'getListingById', () => ({ id: 'l1', title: 'Bisiklet' }));
  return mountHook(
    () => useShowcasePurchase({ isOpen: true, listingId: 'l1', listingTitle: 'Bisiklet', initialDays: 7, ...purchase }),
    { data: [[QUERY_KEYS.ewallet.byUser(USER.id), { balance: 500 }]] },
  );
};
const payShowcase = async (view) => {
  await view.run((purchase) => purchase.setVerificationCode('123456'));
  await view.run((purchase) => purchase.handleFinalizePayment());
};

test('extending a showcase again after a lost answer repeats the same payment key', async () => {
  const lost = stub(showcaseService, 'extendShowcase', reject('Zaman aşımı'));
  const view = await mountShowcase({ isExtension: true, showcaseId: 's1' });
  await payShowcase(view);
  assert.equal(view.result().error, 'Zaman aşımı');
  assert.ok(view.refreshed.has('ewallet'), 'the wallet is read again, the payment may have gone through');

  const retried = stub(showcaseService, 'extendShowcase', () => ({}));
  await payShowcase(view);
  const [firstKey, retryKey] = [lost[0][1].idempotencyKey, retried[0][1].idempotencyKey];
  assert.ok(firstKey);
  assert.equal(retryKey, firstKey);

  await payShowcase(view);
  assert.notEqual(retried[1][1].idempotencyKey, firstKey, 'the next purchase is a new payment');
  await view.unmount();
});

test('changing the number of days is another purchase, so it gets another key', async () => {
  const calls = stub(showcaseService, 'extendShowcase', reject('Zaman aşımı'));
  const view = await mountShowcase({ isExtension: true, showcaseId: 's1' });
  await payShowcase(view);
  await view.run((purchase) => purchase.setDays(14));
  await payShowcase(view);
  assert.notEqual(calls[0][1].idempotencyKey, calls[1][1].idempotencyKey);
  await view.unmount();
});

test('an incomplete code never reaches the payment', async () => {
  const calls = stub(showcaseService, 'createShowcase', () => ({}));
  const view = await mountShowcase();
  await view.run((purchase) => purchase.setVerificationCode('123'));
  await view.run((purchase) => purchase.handleFinalizePayment());
  assert.equal(calls.length, 0);
  assert.ok(view.result().error);
  await view.unmount();
});

test('paying the listing fee again after an error repeats the same payment key', async () => {
  const selectedListing = { id: 'l1' };
  const feeConfig = {};
  const lost = stub(paymentService, 'createListingFeePayment', reject('Zaman aşımı'));
  const view = await mountHook(() => usePayListingFee({ selectedListing, feeConfig, onSuccess: () => {} }));
  await view.run((fee) => fee.verifyAndPay());
  const retried = stub(paymentService, 'createListingFeePayment', () => ({}));
  await view.run((fee) => fee.verifyAndPay());

  assert.ok(lost[0][0].idempotencyKey);
  assert.equal(retried[0][0].idempotencyKey, lost[0][0].idempotencyKey);
  await view.unmount();
});
