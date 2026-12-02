export const publicImages = {
  platform: '/images/lokama-platform-orbit.webp',
  platformSmall: '/images/lokama-platform-orbit-720.webp',
  dashboardPreview: '/images/lokama-dashboard-screen.webp',
  producer: '/images/lokama-producer.webp',
  consignment: '/images/lokama-consignment.webp',
  food: '/images/lokama-food.webp',
  bakery: '/images/lokama-store-bakery.webp',
  market: '/images/lokama-store-market.webp',
  craft: '/images/lokama-store-craft.webp',
  coffee: '/images/lokama-store-coffee.webp',
};

export function shopIllustration(business: {
  category?: string;
  supplies_products: boolean;
  accepts_consignment: boolean;
}) {
  if (business.accepts_consignment && !business.supplies_products) return publicImages.market;
  if (business.category === 'makanan') return publicImages.bakery;
  if (business.category === 'minuman') return publicImages.coffee;
  if (business.category === 'kerajinan' || business.category === 'fesyen')
    return publicImages.craft;
  return business.supplies_products ? publicImages.craft : publicImages.market;
}

const productArt = [
  [/brownie/i, '/images/lokama-product-brownies.webp'],
  [/kuki|cookie|biskuit|nastar|kastengel/i, '/images/lokama-product-cookies.webp'],
  [/keripik|kerupuk|emping/i, '/images/lokama-product-chips.webp'],
  [/roti|bolu|donat|pastri/i, '/images/lokama-product-bread.webp'],
  [/kopi|latte|espresso|cappuccino/i, '/images/lokama-product-coffee.webp'],
  [/anyam|rotan/i, '/images/lokama-product-rattan.webp'],
] as const;

export function productIllustration(name: string, category: string) {
  const match = productArt.find(([pattern]) => pattern.test(name));
  return match?.[1] ?? (category === 'makanan' ? publicImages.food : publicImages.consignment);
}
