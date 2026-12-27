/**
 * What the buyer pays for a listing now. A campaign counts only when it is really below the list price;
 * every screen reads the price from here, so none of them can show a different one.
 */
export const listingPricing = (listing) => {
  const listPrice = listing?.price;
  const campaignPrice = listing?.campaignPrice;
  const isDiscounted =
    Boolean(listing?.campaignId) && campaignPrice != null && Number(campaignPrice) < Number(listPrice);
  return {
    currentPrice: isDiscounted ? campaignPrice : listPrice,
    listPrice,
    isDiscounted,
    discountPercent: isDiscounted ? Math.round((1 - Number(campaignPrice) / Number(listPrice)) * 100) : 0,
  };
};
