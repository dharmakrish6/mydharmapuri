export type Tab = 'pending' | 'all' | 'featured' | 'payments' | 'jobs' | 'realestate' | 'banners' | 'users' | 'analytics';

/** What each page is called and what it is for, shown in the page header. */
export const PAGES: Record<Tab, { label: string; title: string; hint: string }> = {
  pending: { label: 'Review queue', title: 'Review queue', hint: 'New places and suggested changes waiting for approval.' },
  all: { label: 'All places', title: 'All places', hint: 'Search, edit, approve or remove any listing.' },
  featured: { label: 'Featured', title: 'Featured listings', hint: 'Paid placements, their order, dates and fees.' },
  payments: { label: 'Payments', title: 'Payments', hint: 'Record and track payments from featured businesses.' },
  jobs: { label: 'Jobs', title: 'Jobs', hint: 'Job posts submitted to the website.' },
  realestate: { label: 'Real estate', title: 'Real estate', hint: 'Property listings for sale and rent.' },
  banners: { label: 'Banners', title: 'Sponsored banners', hint: 'Banner ads shown across the website.' },
  users: { label: 'App users', title: 'App users', hint: 'Signed-in app users, their searches and search insight reports.' },
  analytics: { label: 'Analytics', title: 'Analytics', hint: 'Visits, clicks and today’s activity.' },
};
