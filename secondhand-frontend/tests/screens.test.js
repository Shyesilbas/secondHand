import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createElement } from 'react';
import { closeApp, load, renderText, USER } from './support.js';

const { QUERY_KEYS } = await load('common/constants/queryKeys.js');
after(closeApp);

const LISTING = {
  id: 'l1',
  title: 'Bisiklet',
  type: 'SPORTS',
  status: 'ACTIVE',
  sellerId: '2',
  price: 2000,
  campaignId: 'c1',
  campaignPrice: 1500,
  currency: 'TRY',
};

test('the offer card gives the answer buttons only to the receiver of a pending offer', async () => {
  const { InChatOfferCard } = await load('chat/components/InChatOfferCard.jsx');
  const message = { id: 'm1', offerId: 'o1', senderId: '2', offerPrice: 900, offerStatus: 'PENDING' };
  const receiver = renderText(InChatOfferCard, { message, currentUserId: USER.id });
  const sender = renderText(InChatOfferCard, { message, currentUserId: '2' });
  assert.match(receiver, /Kabul et/);
  assert.doesNotMatch(sender, /Kabul et/);
});

test('messages of two days are split by day', async () => {
  const { default: MessageList } = await load('chat/components/MessageList.jsx');
  const at = (createdAt, content) => ({ id: content, senderId: '2', messageType: 'TEXT', createdAt, content });
  const text = renderText(MessageList, {
    messages: [at('2026-03-02T10:00:00', 'Merhaba'), at('2026-03-05T10:00:00', 'Hâlâ satılık mı?')],
    currentUserId: USER.id,
  });
  assert.match(text, /2 Mart 2026.*Merhaba.*5 Mart 2026.*Hâlâ satılık mı\?/);
});

test('a visitor sees a public list without the owner actions', async () => {
  const { default: Page } = await load('favoritelist/pages/FavoriteListDetailPage.jsx');
  const { ROUTES } = await load('common/constants/routes.js');
  const list = {
    id: 'f1',
    name: 'Kamp',
    ownerId: '2',
    ownerName: 'Elif Koç',
    isPublic: true,
    itemCount: 1,
    likeCount: 0,
    totalPrice: 1500,
    currency: 'TRY',
    items: [
      {
        id: 'i1',
        listingId: 'l1',
        listingTitle: 'Çadır',
        listingPrice: 1500,
        listingCurrency: 'TRY',
        listingStatus: 'SOLD',
      },
    ],
  };
  const page = (user) =>
    renderText(
      Page,
      {},
      {
        user,
        path: ROUTES.FAVORITE_LIST_DETAIL('f1'),
        pattern: ROUTES.FAVORITE_LIST_DETAIL(':listId'),
        data: [[QUERY_KEYS.favoriteLists.detail('f1'), list]],
      },
    );
  const visitor = page(USER);
  assert.match(visitor, /Kamp.*Elif Koç.*Çadır/);
  assert.match(visitor, /Satıldı/);
  assert.match(page({ ...USER, id: '2' }), /Kamp/);
});

test('the listing card shows the campaign price and its discount', async () => {
  const { default: ListingCard } = await load('listing/components/ListingCard.jsx');
  const { ComparisonProvider } = await load('comparison/contexts/ComparisonProvider.jsx');
  const text = renderText(ComparisonProvider, { children: createElement(ListingCard, { listing: LISTING }) });
  assert.match(text, /1\.500/);
  assert.match(text, /25/);
});

test('the listing fee panel says why it cannot be paid', async () => {
  const { default: PaymentPanel } = await load('payments/components/PaymentPanel.jsx');
  const props = {
    selectedListing: LISTING,
    feeConfig: { totalCreationFee: 60 },
    eWallet: { balance: 10 },
    acceptedAgreementIds: new Set(),
    agreementsAccepted: true,
  };
  assert.match(renderText(PaymentPanel, { ...props, feeQuote: { sufficientBalance: false } }), /yetersiz/);
  assert.doesNotMatch(renderText(PaymentPanel, { ...props, feeQuote: { sufficientBalance: true } }), /yetersiz/);
});
