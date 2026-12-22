/** Listing packages offered after a business is added. Paid ones are arranged and paid for on WhatsApp. */

export const SALES_WHATSAPP = '919742623472';
export const SALES_PHONE_LABEL = '+91 97426 23472';

export interface ListingPackage {
  id: string;
  name: string;
  /** Price in rupees; 0 is free. */
  price: number;
  per: 'month' | 'report' | null;
  benefits: string[];
}

export const PACKAGES: ListingPackage[] = [
  { id: 'basic', name: 'Basic Listing', price: 0, per: null, benefits: ['Business name, address, phone'] },
  { id: 'featured', name: 'Featured Listing', price: 199, per: 'month', benefits: ['Featured placement', 'Photos', 'WhatsApp'] },
  { id: 'premium', name: 'Premium Listing', price: 399, per: 'month', benefits: ['Top placement', 'Multiple photos', 'Website & social links'] },
  { id: 'banner', name: 'Sponsored Banner', price: 999, per: 'month', benefits: ['Banner advertisement on the website'] },
  { id: 'homepage', name: 'Homepage Promotion', price: 1499, per: 'month', benefits: ['Homepage visibility and promotion'] },
  {
    id: 'insights',
    name: 'Customer Search Insights',
    price: 499,
    per: 'report',
    benefits: [
      'What people in Dharmapuri search for in your category',
      'Searches by area, week and top keywords',
      'Demand we could not match: customers you can win',
      'Sent on WhatsApp whenever you ask',
    ],
  },
];

export const packagePrice = (p: ListingPackage) =>
  p.price === 0 ? 'Free' : `₹${p.price.toLocaleString('en-IN')}${p.per ? `/${p.per}` : ''}`;

/** WhatsApp chat with the sales number, pre-filled with the business and the chosen package. */
export function packageWhatsAppUrl(p: ListingPackage, business: { name: string; taluk?: string | null }) {
  const where = business.taluk ? ` (${business.taluk})` : '';
  const text = `Hi, I just added "${business.name}"${where} on MyDharmapuri. I'm interested in the ${p.name} (${packagePrice(p)}). Please share the details.`;
  return `https://wa.me/${SALES_WHATSAPP}?text=${encodeURIComponent(text)}`;
}
