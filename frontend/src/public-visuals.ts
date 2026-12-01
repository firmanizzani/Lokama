export const publicImages = {
  platform: '/images/lokama-platform.webp',
  platformSmall: '/images/lokama-platform-720.webp',
  producer: '/images/lokama-producer.webp',
  consignment: '/images/lokama-consignment.webp',
  food: '/images/lokama-food.webp',
  bakery: '/images/lokama-store-bakery.webp',
  market: '/images/lokama-store-market.webp',
  craft: '/images/lokama-store-craft.webp',
  coffee: '/images/lokama-store-coffee.webp',
};

export function shopIllustration(business: { category?: string; supplies_products: boolean; accepts_consignment: boolean }) {
  if (business.accepts_consignment && !business.supplies_products) return publicImages.market;
  if (business.category === 'makanan') return publicImages.bakery;
  if (business.category === 'minuman') return publicImages.coffee;
  if (business.category === 'kerajinan' || business.category === 'fesyen') return publicImages.craft;
  return business.supplies_products ? publicImages.craft : publicImages.market;
}
