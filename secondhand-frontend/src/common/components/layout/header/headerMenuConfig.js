import {
  Banknote,
  Bell,
  Bookmark,
  ChartNoAxesColumn,
  CircleUser,
  Flag,
  HandCoins,
  Heart,
  LifeBuoy,
  Mail,
  Megaphone,
  MessageSquare,
  Package,
  ReceiptText,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  Tag,
  Ticket,
  Users,
  Wallet,
} from 'lucide-react';
import { matchPath } from 'react-router-dom';
import { ROUTES } from '../../../constants/routes.js';
import { INBOX_TABS } from '../../../../inbox/inboxConstants.js';

/*
 * Links of the header menus, grouped by task. Every page has its own icon and sits in one menu only.
 * `key` ties an item to its waiting count.
 */
export const SAVED_ITEMS = [
  { to: ROUTES.FAVORITES, icon: Heart, labelKey: 'favorites' },
  { to: ROUTES.FAVORITES_LISTS, icon: Bookmark, labelKey: 'my_lists' },
];

export const BUYING_ITEMS = [
  { to: ROUTES.MY_ORDERS, icon: Package, labelKey: 'my_orders', key: 'orders' },
  { to: ROUTES.OFFERS, icon: HandCoins, labelKey: 'offers' },
  { to: ROUTES.PLATFORM_COUPONS, icon: Ticket, labelKey: 'platform_coupons' },
  { to: ROUTES.BUYER_DASHBOARD, icon: ChartNoAxesColumn, labelKey: 'buyer_analytics' },
];

export const SELLING_ITEMS = [
  { to: ROUTES.I_SOLD, icon: Banknote, labelKey: 'i_sold', key: 'sold' },
  { to: ROUTES.MY_LISTINGS, icon: Tag, labelKey: 'my_listings' },
  { to: ROUTES.MY_SHOWCASES, icon: Star, labelKey: 'showcases' },
  { to: ROUTES.SELLER_CAMPAIGNS, icon: Megaphone, labelKey: 'campaigns' },
  { to: ROUTES.SELLER_DASHBOARD, icon: ChartNoAxesColumn, labelKey: 'seller_analytics' },
];

const inboxTab = (tab) => `${ROUTES.INBOX}?tab=${tab}`;

export const INBOX_ITEMS = [
  { to: inboxTab(INBOX_TABS.EMAILS), icon: Mail, labelKey: 'mail', key: 'mail' },
  { to: inboxTab(INBOX_TABS.NOTIFICATIONS), icon: Bell, labelKey: 'notifications', key: 'notifications' },
  { to: inboxTab(INBOX_TABS.CHAT), icon: MessageSquare, labelKey: 'chat', key: 'chat' },
];

export const COMMUNITY_ITEMS = [{ to: ROUTES.FORUM, icon: Users, labelKey: 'forum_community' }];

export const ACCOUNT_ITEMS = [
  { to: ROUTES.DASHBOARD, icon: CircleUser, labelKey: 'account_hub' },
  { to: ROUTES.EWALLET, icon: Wallet, labelKey: 'ewallet' },
  { to: ROUTES.PAYMENTS, icon: ReceiptText, labelKey: 'payment_history' },
  { to: ROUTES.SECURITY, icon: Shield, labelKey: 'security_activity' },
];

export const HELP_ITEMS = [
  { to: ROUTES.AURA_CHAT, icon: Sparkles, labelKey: 'aura_assistant' },
  { to: ROUTES.SUPPORT_REQUESTS, icon: LifeBuoy, labelKey: 'support_my_title' },
  { to: ROUTES.COMPLAINTS, icon: Flag, labelKey: 'complaints' },
  { to: ROUTES.MY_RESTRICTIONS, icon: ShieldAlert, labelKey: 'restrictions_title' },
];

const NOT_A_LISTING = [ROUTES.LISTINGS_PREFILTER, ROUTES.CREATE_LISTING];

/** Id in the path of a listing detail page; null on every other page. */
export const getDetailListingId = (pathname) =>
  NOT_A_LISTING.includes(pathname) ? null : (matchPath(ROUTES.LISTING_DETAIL(':id'), pathname)?.params.id ?? null);

/** The category bar shows on the home, listings and listing detail pages. */
export const hasCategoryBar = (pathname) =>
  pathname === ROUTES.HOME || pathname === ROUTES.LISTINGS || Boolean(getDetailListingId(pathname));
