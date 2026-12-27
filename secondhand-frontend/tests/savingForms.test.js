import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { closeApp, load, mountHook, reject, stub } from './support.js';

const { useReviewSubmission } = await load('reviews/hooks/useReviewSubmission.js');
const { reviewService } = await load('reviews/services/reviewService.js');
const { useToggleListLike } = await load('favoritelist/hooks/useFavoriteLists.js');
const { favoriteListService } = await load('favoritelist/services/favoriteListService.js');
after(closeApp);

test('a review is saved with a trimmed comment; an empty one is sent as null', async () => {
  const calls = stub(reviewService, 'createReview', () => ({}));
  const saved = [];
  const view = await mountHook(() => useReviewSubmission());
  const review = { orderItemId: 5, rating: 4, orderId: 9, onSuccess: (value) => saved.push(value) };
  await view.run(({ submitReview }) => submitReview({ ...review, comment: ' Güzel ' }));
  await view.run(({ submitReview }) => submitReview({ ...review, comment: ' ' }));
  assert.deepEqual(
    calls.map(([body]) => body.comment),
    ['Güzel', null],
  );
  assert.deepEqual(saved[0], { orderItemId: 5, rating: 4, comment: 'Güzel', orderId: 9 });
  await view.unmount();
});

test('a refused review shows the reason until the form is opened again', async () => {
  stub(reviewService, 'createReview', reject('Süre doldu'));
  const view = await mountHook(() => useReviewSubmission());
  await view.run(({ submitReview }) => submitReview({ orderItemId: 5, rating: 4, comment: '', onSuccess: () => {} }));
  assert.equal(view.result().error, 'Süre doldu');
  await view.run(({ clearError }) => clearError());
  assert.equal(view.result().error, null);
  await view.unmount();
});

test('liking a list asks for the state the user wants', async () => {
  const likes = stub(favoriteListService, 'likeList', () => ({}));
  const unlikes = stub(favoriteListService, 'unlikeList', () => ({}));
  const view = await mountHook(() => useToggleListLike());
  await view.run(({ mutate }) => mutate({ listId: 'f1', liked: true }));
  await view.run(({ mutate }) => mutate({ listId: 'f1', liked: false }));
  assert.deepEqual([likes, unlikes], [[['f1']], [['f1']]]);
  assert.ok(view.refreshed.has('favoriteLists'));
  await view.unmount();
});
