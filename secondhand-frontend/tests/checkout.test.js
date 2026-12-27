import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeApp, load, mountHook, reject, stub, USER } from './support.js';

const { useCheckout } = await load('cart/hooks/useCheckout.js');
const { orderService } = await load('order/services/orderService.js');
const { QUERY_KEYS } = await load('common/constants/queryKeys.js');
after(closeApp);

const mountCheckout = async () => {
  const cart = { resets: 0 };
  const calculateTotal = () => 100;
  const clearCart = () => {
    cart.resets += 1;
  };
  const view = await mountHook(() => useCheckout(1, calculateTotal, clearCart, 'KUPON', null, {}), {
    data: [[QUERY_KEYS.ewallet.byUser(USER.id), { balance: 500 }]],
  });
  await view.run((checkout) => checkout.setPaymentVerificationCode(' 123456 '));
  return { ...view, cart };
};

test('pressing pay twice sends one order, then empties the cart and refreshes the wallet', async () => {
  const calls = stub(orderService, 'checkout', () => ({ orders: [{ id: 1, orderNumber: 'A' }], totalAmount: 100 }));
  const view = await mountCheckout();
  await view.run((checkout) => {
    checkout.handleCheckout();
    checkout.handleCheckout();
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0][0].paymentVerificationCode, '123456');
  assert.equal(calls[0][0].couponCode, 'KUPON');
  assert.equal(view.cart.resets, 1);
  for (const root of ['ewallet', 'orders', 'payments']) assert.ok(view.refreshed.has(root), root);
  await view.unmount();
});

test('a refused payment keeps the cart and shows why', async () => {
  stub(orderService, 'checkout', reject('Bakiye yetersiz'));
  const view = await mountCheckout();
  await view.run((checkout) => checkout.handleCheckout());

  assert.deepEqual(view.messages.at(-1), { type: 'error', text: 'Bakiye yetersiz' });
  assert.equal(view.cart.resets, 0);
  assert.equal(view.result().isCheckingOut, false);
  await view.unmount();
});
