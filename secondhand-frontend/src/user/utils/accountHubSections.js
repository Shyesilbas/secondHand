import { ROUTES } from '../../common/constants/routes.js';

/** Link directory of the account hub, in reading order. Selling uses Campaigns, buying uses Coupons. */
export const getAccountHubNavGroups = (userId) => [
  {
    id: 'buying',
    labelKey: 'nav_buying',
    items: [
      { nameKey: 'my_orders', route: ROUTES.MY_ORDERS },
      { nameKey: 'shopping_cart', route: ROUTES.SHOPPING_CART },
      { nameKey: 'offers', route: ROUTES.OFFERS },
      { nameKey: 'platform_coupons', route: ROUTES.PLATFORM_COUPONS },
      { nameKey: 'favorites', route: ROUTES.FAVORITES },
      { nameKey: 'my_lists', route: ROUTES.FAVORITES_LISTS },
      { nameKey: 'reviews_given', route: ROUTES.REVIEWS_GIVEN(userId) },
      { nameKey: 'buyer_analytics', route: ROUTES.BUYER_DASHBOARD },
    ],
  },
  {
    id: 'selling',
    labelKey: 'nav_selling',
    items: [
      { nameKey: 'my_listings', route: ROUTES.MY_LISTINGS },
      { nameKey: 'i_sold', route: ROUTES.I_SOLD },
      { nameKey: 'showcases', route: ROUTES.MY_SHOWCASES },
      { nameKey: 'campaigns', route: ROUTES.SELLER_CAMPAIGNS },
      { nameKey: 'reviews_received', route: ROUTES.REVIEWS_RECEIVED(userId) },
      { nameKey: 'seller_analytics', route: ROUTES.SELLER_DASHBOARD },
    ],
  },
  {
    id: 'payments',
    labelKey: 'nav_payments',
    items: [
      { nameKey: 'ewallet', route: ROUTES.EWALLET },
      { nameKey: 'payment_history', route: ROUTES.PAYMENTS },
      { nameKey: 'pay_listing_fee', route: ROUTES.PAY_LISTING_FEE },
    ],
  },
  {
    id: 'account',
    labelKey: 'nav_account',
    items: [
      { nameKey: 'profile_page', route: ROUTES.PROFILE },
      { nameKey: 'verify_account', route: ROUTES.VERIFY_ACCOUNT },
      { nameKey: 'security_activity', route: ROUTES.SECURITY },
      { nameKey: 'change_password', route: ROUTES.CHANGE_PASSWORD },
      { nameKey: 'restrictions_title', route: ROUTES.MY_RESTRICTIONS },
    ],
  },
  {
    id: 'inbox',
    labelKey: 'nav_inbox',
    items: [
      { nameKey: 'inbox', route: ROUTES.INBOX },
      { nameKey: 'aura_assistant', route: ROUTES.AURA_CHAT },
      { nameKey: 'support_my_title', route: ROUTES.SUPPORT_REQUESTS },
      { nameKey: 'complaints', route: ROUTES.COMPLAINTS },
      { nameKey: 'agreements', route: ROUTES.AGREEMENTS },
    ],
  },
];
