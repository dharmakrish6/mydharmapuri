import { SITE_URL, breadcrumbs, type PageSeo } from '@/components/Seo';
import { CATEGORIES, CATEGORY_BY_KEY, TALUKS, areaSlug } from './categories';
import { jobPath, type Job } from './jobs';
import { estimatedTotal, formatPrice, propertyPath, type Property } from './property';
import { placePath, type CategoryKey, type Place } from './types';

/** schema.org type per category, for Google rich results. */
const SCHEMA_TYPE: Record<CategoryKey, string> = {
  restaurants: 'Restaurant',
  hotels: 'Hotel',
  hospitals: 'Hospital',
  sightseeing: 'TouristAttraction',
  showrooms: 'Store',
  colleges: 'CollegeOrUniversity',
  schools: 'School',
  government_offices: 'GovernmentOffice',
  services: 'LocalBusiness',
};

/** Singular, lower-case noun per category for titles ("Hospital in Harur"). */
const NOUN: Record<CategoryKey, string> = {
  restaurants: 'Restaurant',
  hotels: 'Hotel',
  hospitals: 'Hospital',
  sightseeing: 'Tourist place',
  showrooms: 'Shop',
  colleges: 'College',
  schools: 'School',
  government_offices: 'Government office',
  services: 'Service',
};

export function placeSeo(place: Place) {
  const path = placePath(place);
  // Services read better by their type alone: "Two-wheeler mechanic in Harur".
  const noun = place.category === 'services' && place.subcategory ? place.subcategory : NOUN[place.category];
  const kind = place.subcategory && place.category !== 'services' ? `${place.subcategory} ${noun.toLowerCase()}` : noun;
  const where = place.taluk === 'Dharmapuri' ? 'Dharmapuri' : `${place.taluk}, Dharmapuri`;
  const title = `${place.name} – ${noun} in ${where}`;
  // Phone first: descriptions are cut at ~160 characters.
  const description = [
    `${place.name}: ${kind.toLowerCase()} in ${where}, Tamil Nadu.`,
    place.phone && `Phone ${place.phone}.`,
    place.address && `Address: ${place.address.replace(/\.$/, '')}.`,
    place.description,
  ].filter(Boolean).join(' ');

  const meta = CATEGORY_BY_KEY[place.category];
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': SCHEMA_TYPE[place.category],
      '@id': `${SITE_URL}${path}`,
      name: place.name,
      url: `${SITE_URL}${path}`,
      ...(place.description && { description: place.description }),
      ...(place.phone && { telephone: place.phone }),
      ...(place.image && { image: place.image.url }),
      ...(place.brand && { brand: { '@type': 'Brand', name: place.brand } }),
      address: {
        '@type': 'PostalAddress',
        ...(place.address && { streetAddress: place.address }),
        addressLocality: place.taluk,
        addressRegion: 'Tamil Nadu',
        addressCountry: 'IN',
      },
      areaServed: { '@type': 'AdministrativeArea', name: 'Dharmapuri district' },
    },
    breadcrumbs([
      { name: 'Home', path: '/' },
      { name: meta.label, path: `/category/${place.category}` },
      { name: place.name, path },
    ]),
  ];
  return { title, description, path, image: place.image?.url ?? null, jsonLd };
}

export function categorySeo(key: CategoryKey, places: Place[]) {
  const meta = CATEGORY_BY_KEY[key];
  const path = `/category/${key}`;
  const subs = topValues(places.map((p) => p.subcategory));
  const areas = topValues(places.map((p) => p.taluk), TALUKS.length);
  const title = `${meta.label} in Dharmapuri – ${places.length} listings with phone & address`;
  const description = [
    `${places.length} ${meta.label.toLowerCase()} in Dharmapuri district`,
    subs.length ? `including ${subs.slice(0, 4).join(', ').toLowerCase()}` : null,
    `across ${areas.join(', ')}.`,
  ].filter(Boolean).join(' ') + ' Addresses, phone numbers and directions.';

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${meta.label} in Dharmapuri`,
      url: `${SITE_URL}${path}`,
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: places.length,
        itemListElement: places.slice(0, 50).map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${SITE_URL}${placePath(p)}`,
          name: p.name,
        })),
      },
    },
    breadcrumbs([{ name: 'Home', path: '/' }, { name: meta.label, path }]),
  ];
  return { title, description, path, jsonLd };
}

export const HOME_SEO: PageSeo = {
  title: 'MyDharmapuri: Jobs, Local Services, Hospitals, Shops & Restaurants in Dharmapuri',
  description:
    'Jobs in Dharmapuri from local businesses, plus gyms, beauty parlours, mechanics and other local services, hospitals, schools, offices, shops, hotels and restaurants — with phone numbers and directions.',
  path: '/',
  jsonLd: {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'MyDharmapuri',
    url: `${SITE_URL}/`,
    inLanguage: 'en-IN',
    potentialAction: {
      '@type': 'SearchAction',
      target: `${SITE_URL}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
    publisher: {
      '@type': 'Organization',
      name: 'MyDharmapuri',
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/icon-512.png`,
    },
  },
};

/** Area (taluk) landing page: every listing in one taluk, grouped by category. */
export function areaSeo(taluk: string, places: Place[]) {
  const path = `/area/${areaSlug(taluk)}`;
  const where = taluk === 'Dharmapuri' ? 'Dharmapuri town & taluk' : `${taluk}, Dharmapuri`;
  const kinds = CATEGORIES.filter((c) => places.some((p) => p.category === c.key)).map((c) => c.label.toLowerCase());
  const title = `${taluk} – ${places.length} places: hospitals, schools, offices, shops & restaurants`;
  const description = `${places.length} listings in ${where}: ${kinds.join(', ')}. Addresses, phone numbers and directions.`;
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `Places in ${taluk}, Dharmapuri`,
      url: `${SITE_URL}${path}`,
      about: { '@type': 'AdministrativeArea', name: `${taluk} taluk`, containedInPlace: { '@type': 'AdministrativeArea', name: 'Dharmapuri district' } },
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: places.length,
        itemListElement: places.slice(0, 50).map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: `${SITE_URL}${placePath(p)}`,
          name: p.name,
        })),
      },
    },
    breadcrumbs([{ name: 'Home', path: '/' }, { name: taluk, path }]),
  ];
  return { title, description, path, jsonLd };
}

function topValues(values: (string | null)[], n = 6) {
  const m = new Map<string, number>();
  for (const v of values) if (v) m.set(v, (m.get(v) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([v]) => v);
}

export const SEARCH_SEO: PageSeo = {
  title: 'Search – MyDharmapuri',
  description: 'Search offices, schools, hospitals, hotels and restaurants across Dharmapuri district.',
  path: '/search',
  noindex: true,
};
export const SUBMIT_SEO: PageSeo = {
  title: 'Add a place – MyDharmapuri',
  description: 'Suggest a business or place in Dharmapuri district for the directory.',
  path: '/submit',
  noindex: true,
};
export function urbanSeo(places: Place[]): PageSeo {
  const path = '/urban-services';
  const types = [...new Set(places.map((p) => p.subcategory).filter(Boolean))] as string[];
  // Lower-case all but the first letter, leaving acronyms like "RO" alone.
  const lower = (t: string) => t.replace(/\b([A-Z])([a-z])/g, (_, a: string, b: string) => a.toLowerCase() + b);
  // Categories are open-ended, so name only the first few.
  const some = (n: number) => (types.length ? types.slice(0, n).map(lower).join(', ') + (types.length > n ? ' and more' : '') : 'local service providers');
  return {
    title: `Urban Services in Dharmapuri – ${some(3).replace(/^./, (c) => c.toUpperCase())}`,
    description: `${places.length || 'Local'} service providers in Dharmapuri district: ${some(6)}. Phone numbers, addresses and directions on MyDharmapuri.`,
    path,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Urban Services in Dharmapuri',
        url: `${SITE_URL}${path}`,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: places.length,
          itemListElement: places.slice(0, 50).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_URL}${placePath(p)}`, name: p.name })),
        },
      },
      breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Urban Services', path }]),
    ],
  };
}
export const NOT_FOUND_SEO: PageSeo = {
  title: 'Page not found – MyDharmapuri',
  description: "This page doesn't exist on MyDharmapuri.",
  path: '/404',
  noindex: true,
};

// ---------- Jobs ----------

export function jobsSeo(jobs: Job[]): PageSeo {
  const path = '/jobs';
  return {
    title: `Jobs in Dharmapuri – ${jobs.length ? `${jobs.length} openings` : 'local job openings'} from local businesses`,
    description: `Latest job vacancies in Dharmapuri district from shops, salons, gyms, hospitals and other local businesses. Call or WhatsApp the employer directly. Businesses can post openings free.`,
    path,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Jobs in Dharmapuri',
        url: `${SITE_URL}${path}`,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: jobs.length,
          itemListElement: jobs.slice(0, 50).map((j, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_URL}${jobPath(j)}`, name: j.title })),
        },
      },
      breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Jobs', path }]),
    ],
  };
}

const EMPLOYMENT_TYPE: Record<Job['jobType'], string> = {
  'Full-time': 'FULL_TIME', 'Part-time': 'PART_TIME', Contract: 'CONTRACTOR', Internship: 'INTERN',
};

/** A job page, with schema.org JobPosting so it can appear in Google's job search. */
export function jobSeo(job: Job, place?: Place): PageSeo {
  const path = jobPath(job);
  const where = job.taluk === 'Dharmapuri' ? 'Dharmapuri' : `${job.taluk}, Dharmapuri`;
  const title = `${job.title} job at ${job.businessName}, ${where}`;
  const description = [
    `${job.businessName} is hiring: ${job.title} (${job.jobType.toLowerCase()}) in ${where}.`,
    job.salary && `Salary: ${job.salary}.`,
    job.description,
  ].filter(Boolean).join(' ');
  return {
    title,
    description,
    path,
    image: place?.image?.url ?? null,
    noindex: job.status !== 'approved',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'JobPosting',
        title: job.title,
        description: job.description.replace(/\n/g, '<br>'),
        datePosted: job.postedAt.slice(0, 10),
        validThrough: `${job.expiresOn}T23:59:59+05:30`,
        employmentType: EMPLOYMENT_TYPE[job.jobType],
        hiringOrganization: {
          '@type': 'Organization',
          name: job.businessName,
          ...(place && { sameAs: `${SITE_URL}${placePath(place)}` }),
        },
        jobLocation: {
          '@type': 'Place',
          address: {
            '@type': 'PostalAddress',
            ...(job.address && { streetAddress: job.address }),
            addressLocality: job.taluk,
            addressRegion: 'Tamil Nadu',
            addressCountry: 'IN',
          },
        },
        ...(job.openings && { totalJobOpenings: job.openings }),
        directApply: false,
      },
      breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Jobs', path: '/jobs' }, { name: job.title, path }]),
    ],
  };
}

export const POST_JOB_SEO: PageSeo = {
  title: 'Post a job – MyDharmapuri',
  description: 'Post a job opening for your Dharmapuri business, free.',
  path: '/jobs/new',
  noindex: true,
};

// ---------- Real estate ----------

export function realEstateSeo(items: Property[]): PageSeo {
  const path = '/real-estate';
  return {
    title: `Real Estate in Dharmapuri by Owners – Houses, Plots & Land${items.length ? ` (${items.length})` : ''}`,
    description: 'Houses, plots, sites, agricultural land and shops for sale or rent in Dharmapuri district, posted directly by owners. No brokers — call or WhatsApp the owner.',
    path,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Real estate in Dharmapuri by owners',
        url: `${SITE_URL}${path}`,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: items.length,
          itemListElement: items.slice(0, 50).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_URL}${propertyPath(p)}`, name: p.title })),
        },
      },
      breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Real estate', path }]),
    ],
  };
}

export function propertySeo(p: Property): PageSeo {
  const path = propertyPath(p);
  const where = p.taluk === 'Dharmapuri' ? 'Dharmapuri' : `${p.taluk}, Dharmapuri`;
  const title = `${p.title}, ${where} – ${formatPrice(p)}`;
  const description = [
    `${p.title} (${p.size}) in ${p.locality}, ${where}. Asking ${formatPrice(p)}${p.negotiable ? ', negotiable' : ''}.`,
    'Posted by the owner — no brokers.',
    p.description,
  ].filter(Boolean).join(' ');
  return {
    title,
    description,
    path,
    image: p.photos[0] ?? null,
    noindex: p.status !== 'approved',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'RealEstateListing',
        name: p.title,
        url: `${SITE_URL}${path}`,
        ...(p.description && { description: p.description }),
        datePosted: p.postedAt.slice(0, 10),
        ...(p.photos.length && { image: p.photos }),
        offers: {
          '@type': 'Offer',
          price: estimatedTotal(p) ?? p.price,
          priceCurrency: 'INR',
          availability: 'https://schema.org/InStock',
          businessFunction: p.deal === 'Rent' ? 'http://purl.org/goodrelations/v1#LeaseOut' : 'http://purl.org/goodrelations/v1#Sell',
        },
        contentLocation: {
          '@type': 'Place',
          address: { '@type': 'PostalAddress', streetAddress: p.locality, addressLocality: p.taluk, addressRegion: 'Tamil Nadu', addressCountry: 'IN' },
        },
      },
      breadcrumbs([{ name: 'Home', path: '/' }, { name: 'Real estate', path: '/real-estate' }, { name: p.title, path }]),
    ],
  };
}
