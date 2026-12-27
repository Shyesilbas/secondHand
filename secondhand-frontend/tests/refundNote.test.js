import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeApp, load, renderText } from './support.js';

const { default: PendingOrderBand } = await load('order/components/shared/PendingOrderBand.jsx');
after(closeApp);

const band = (allowedActions) =>
  renderText(PendingOrderBand, {
    step: 'COMPLETE',
    viewMode: 'buyer',
    onComplete: () => {},
    order: { id: 1, name: 'Forma', allowedActions, refundDeadline: '2026-12-28T22:49:00', orderItems: [] },
  });

test('the delivery confirmation offers a refund only while the backend allows it', () => {
  assert.match(band(['COMPLETE', 'REFUND']), /28.*22:49.*İade Talep Et/);
  assert.doesNotMatch(band(['COMPLETE']), /İade/);
});
