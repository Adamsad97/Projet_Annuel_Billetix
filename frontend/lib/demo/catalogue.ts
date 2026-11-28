// Catalogue fictif affiché quand l'API n'a aucun événement publié
// (bases vides ou serveur injoignable). Les vrais événements le remplacent.

import type { ApiCategory } from "@/lib/api/categories";
import type { ApiEvent, ApiTicketCategory, ListEventsParams, ListEventsResult } from "@/lib/api/events";

const ORGANIZER_ID = "a1000000-0000-4000-8000-000000000001";
const PAGE_SIZE = 20;

interface Draft {
  id: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  venue: string;
  address: string;
  city: string;
  postal: string;
  lat: number;
  lng: number;
  startInHours: number;
  durationHours: number;
  capacity: number;
  featured?: boolean;
  access?: string;
  createdDaysAgo: number;
  tickets: Array<{ id: string; name: string; priceHt: number; priceTtc: number; quota: number; remaining: number }>;
}

const DRAFTS: Draft[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    slug: "jazz-a-l-olympia",
    title: "Jazz à l'Olympia",
    description:
      "Une soirée acoustique avec le quartet Léna Morel. Deux sets, un piano à queue, et les lumières basses de la salle historique.",
    category: "CONCERT",
    venue: "L'Olympia",
    address: "28 boulevard des Capucines",
    city: "Paris",
    postal: "75009",
    lat: 48.8702,
    lng: 2.3282,
    startInHours: 26,
    durationHours: 3,
    capacity: 2000,
    featured: true,
    createdDaysAgo: 12,
    tickets: [
      { id: "t-101-a", name: "Placement libre", priceHt: 33.18, priceTtc: 35, quota: 1500, remaining: 640 },
      { id: "t-101-b", name: "Carré or", priceHt: 52.13, priceTtc: 55, quota: 200, remaining: 40 },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    slug: "festival-des-quais",
    title: "Festival des Quais",
    description:
      "Trois scènes au bord du Rhône, de midi à minuit. Le samedi est gratuit pour les moins de 12 ans accompagnés.",
    category: "FESTIVAL",
    venue: "Quais du Rhône",
    address: "Berges du Rhône",
    city: "Lyon",
    postal: "69002",
    lat: 45.7485,
    lng: 4.8467,
    startInHours: 24 * 18,
    durationHours: 12,
    capacity: 8000,
    featured: true,
    createdDaysAgo: 30,
    tickets: [
      { id: "t-102-a", name: "Pass 1 jour", priceHt: 45.5, priceTtc: 48, quota: 6000, remaining: 2100 },
      { id: "t-102-b", name: "Pass 2 jours", priceHt: 75.83, priceTtc: 80, quota: 2000, remaining: 900 },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    slug: "le-misanthrope",
    title: "Le Misanthrope",
    description: "Mise en scène d'Inès Kalifa. Alceste en costume contemporain, dans la salle Richelieu, sans micro.",
    category: "THEATRE",
    venue: "Comédie-Française",
    address: "1 place Colette",
    city: "Paris",
    postal: "75001",
    lat: 48.8636,
    lng: 2.3364,
    startInHours: 24 * 4,
    durationHours: 2.5,
    capacity: 800,
    createdDaysAgo: 20,
    access: "Ouverture des portes 45 minutes avant. Retardataires admis à l'entracte.",
    tickets: [{ id: "t-103-a", name: "Catégorie unique", priceHt: 26.54, priceTtc: 28, quota: 800, remaining: 120 }],
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    slug: "finale-coupe-de-printemps",
    title: "Finale de la Coupe de printemps",
    description:
      "Le dernier match de la saison, au Stade de France. Les deux finalistes sont tirés au sort une semaine avant.",
    category: "SPORT",
    venue: "Stade de France",
    address: "Rue de la Couture",
    city: "Saint-Denis",
    postal: "93200",
    lat: 48.9245,
    lng: 2.3601,
    startInHours: 24 * 16,
    durationHours: 2,
    capacity: 12000,
    featured: true,
    createdDaysAgo: 8,
    tickets: [
      { id: "t-104-a", name: "Virage", priceHt: 42.65, priceTtc: 45, quota: 8000, remaining: 3500 },
      { id: "t-104-b", name: "Tribune", priceHt: 85.31, priceTtc: 90, quota: 4000, remaining: 80 },
    ],
  },
  {
    id: "11111111-1111-4111-8111-111111111105",
    slug: "forum-des-metiers-du-spectacle",
    title: "Forum des métiers du spectacle",
    description:
      "Tables rondes et rencontres avec des régisseurs, des programmateurs et des équipes de billetterie. Entrée libre, sur inscription sur place.",
    category: "CONFERENCE",
    venue: "Maison des métallos",
    address: "94 rue Jean-Pierre Timbaud",
    city: "Paris",
    postal: "75011",
    lat: 48.8664,
    lng: 2.372,
    startInHours: 30,
    durationHours: 6,
    capacity: 300,
    createdDaysAgo: 5,
    access: "Entrée libre dans la limite des places assises.",
    tickets: [{ id: "t-105-a", name: "Entrée libre", priceHt: 0, priceTtc: 0, quota: 300, remaining: 140 }],
  },
  {
    id: "11111111-1111-4111-8111-111111111106",
    slug: "ballet-de-l-opera",
    title: "Ballet de l'Opéra",
    description: "Programme court : Giselle, acte II, puis une création de la troupe. Orchestre en fosse.",
    category: "DANSE",
    venue: "Opéra Garnier",
    address: "Place de l'Opéra",
    city: "Paris",
    postal: "75009",
    lat: 48.8719,
    lng: 2.3316,
    startInHours: 24 * 25,
    durationHours: 2.5,
    capacity: 1900,
    featured: true,
    createdDaysAgo: 40,
    tickets: [{ id: "t-106-a", name: "Fauteuil", priceHt: 37.91, priceTtc: 40, quota: 1900, remaining: 70 }],
  },
  {
    id: "11111111-1111-4111-8111-111111111107",
    slug: "nuit-electro-warehouse",
    title: "Nuit électro au Warehouse",
    description: "De minuit à l'aube, quatre DJ. Le vestiaire est compris dans le billet.",
    category: "CONCERT",
    venue: "Le Warehouse",
    address: "8 rue de la République",
    city: "Marseille",
    postal: "13001",
    lat: 43.2965,
    lng: 5.3698,
    startInHours: 24 * 40,
    durationHours: 7,
    capacity: 900,
    createdDaysAgo: 3,
    tickets: [{ id: "t-107-a", name: "Entrée", priceHt: 20.85, priceTtc: 22, quota: 900, remaining: 500 }],
  },
  {
    id: "11111111-1111-4111-8111-111111111108",
    slug: "marche-des-createurs",
    title: "Marché des créateurs",
    description:
      "Quarante stands, une scène acoustique l'après-midi, et un atelier d'impression de billets pour les enfants. Entrée libre.",
    category: "AUTRE",
    venue: "Place des Quinconces",
    address: "Place des Quinconces",
    city: "Bordeaux",
    postal: "33000",
    lat: 44.8448,
    lng: -0.5734,
    startInHours: 24 * 12,
    durationHours: 8,
    capacity: 1500,
    createdDaysAgo: 15,
    tickets: [{ id: "t-108-a", name: "Entrée libre", priceHt: 0, priceTtc: 0, quota: 1500, remaining: 1500 }],
  },
];

function hoursFromNow(hours: number): string {
  return new Date(Date.now() + hours * 3_600_000).toISOString();
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 86_400_000).toISOString();
}

function toEvent(draft: Draft): ApiEvent {
  const start = hoursFromNow(draft.startInHours);
  return {
    id: draft.id,
    organizer_id: ORGANIZER_ID,
    title: draft.title,
    slug: draft.slug,
    description: draft.description,
    category: draft.category,
    status: "PUBLISHED",
    is_non_profit: false,
    non_profit_document_url: null,
    non_profit_verified: false,
    non_profit_rejected_at: null,
    non_profit_rejection_reason: null,
    start_date: start,
    end_date: hoursFromNow(draft.startInHours + draft.durationHours),
    timezone: "Europe/Paris",
    venue_name: draft.venue,
    venue_address_line1: draft.address,
    venue_address_line2: null,
    venue_city: draft.city,
    venue_postal_code: draft.postal,
    venue_country: "FR",
    venue_latitude: String(draft.lat),
    venue_longitude: String(draft.lng),
    poster_url: null,
    cover_url: null,
    vat_rate: "0.0550",
    vat_rate_label: "Spectacles vivants",
    featured_at: draft.featured ? daysAgo(1) : null,
    total_capacity: draft.capacity,
    sales_start_date: daysAgo(7),
    sales_end_date: start,
    refund_policy: "REFUNDABLE",
    refund_deadline_days: 7,
    access_conditions: draft.access ?? "Ouverture des portes une heure avant le début.",
    commission_rate: "10.00",
    rejection_reason: null,
    suspension_reason: null,
    cancellation_reason: null,
    postponed_at: null,
    postponement_reason: null,
    original_start_date: null,
    original_end_date: null,
    rescheduled_at: null,
    validated_at: daysAgo(2),
    validation_requested_at: daysAgo(6),
    is_hidden: false,
    hidden_reason: null,
    created_at: daysAgo(draft.createdDaysAgo),
  };
}

const TICKETS = new Map<string, ApiTicketCategory[]>();

function buildTickets(draft: Draft): ApiTicketCategory[] {
  return draft.tickets.map((ticket) => ({
    id: ticket.id,
    event_id: draft.id,
    name: ticket.name,
    description: null,
    price_ht: ticket.priceHt.toFixed(2),
    price_ttc: ticket.priceTtc,
    quota: ticket.quota,
    remaining_quota: ticket.remaining,
    max_per_order: 6,
    visibility: "PUBLIC",
    is_active: true,
  }));
}

/** Événements et billets recalculés à chaque lecture : les dates restent à venir. */
function catalogue(): { events: ApiEvent[]; tickets: Map<string, ApiTicketCategory[]> } {
  TICKETS.clear();
  const events = DRAFTS.map((draft) => {
    TICKETS.set(draft.id, buildTickets(draft));
    return toEvent(draft);
  });
  return { events, tickets: TICKETS };
}

export const FICTIONAL_CATEGORIES: ApiCategory[] = [
  { id: "cat-concert", code: "CONCERT", label: "Concert", emoji: "🎵", display_order: 1, is_active: true },
  { id: "cat-festival", code: "FESTIVAL", label: "Festival", emoji: "🎪", display_order: 2, is_active: true },
  { id: "cat-theatre", code: "THEATRE", label: "Théâtre", emoji: "🎭", display_order: 3, is_active: true },
  { id: "cat-sport", code: "SPORT", label: "Sport", emoji: "⚽", display_order: 4, is_active: true },
  { id: "cat-conference", code: "CONFERENCE", label: "Conférence", emoji: "💡", display_order: 5, is_active: true },
  { id: "cat-danse", code: "DANSE", label: "Danse", emoji: "💃", display_order: 6, is_active: true },
  { id: "cat-autre", code: "AUTRE", label: "Autre", emoji: "✨", display_order: 7, is_active: true },
];

function lowestPrice(eventId: string): number | null {
  const prices = (TICKETS.get(eventId) ?? []).filter((ticket) => ticket.is_active).map((ticket) => ticket.price_ttc);
  return prices.length === 0 ? null : Math.min(...prices);
}

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

function matches(event: ApiEvent, params: ListEventsParams): boolean {
  if (params.featured && !event.featured_at) return false;
  if (params.category && event.category !== params.category) return false;
  if (params.city && !event.venue_city.toLowerCase().includes(params.city.trim().toLowerCase())) return false;
  if (params.q) {
    const haystack = `${event.title} ${event.description} ${event.venue_name} ${event.venue_city}`.toLowerCase();
    if (!haystack.includes(params.q.trim().toLowerCase())) return false;
  }
  if (params.date_from && event.end_date < params.date_from) return false;
  if (params.date_to && event.start_date > params.date_to) return false;
  const price = lowestPrice(event.id);
  if (params.min_price !== undefined && (price === null || price < params.min_price)) return false;
  if (params.max_price !== undefined && (price === null || price > params.max_price)) return false;
  if (params.lat !== undefined && params.lng !== undefined && event.venue_latitude && event.venue_longitude) {
    const distance = distanceKm(params.lat, params.lng, Number(event.venue_latitude), Number(event.venue_longitude));
    if (params.radius_km !== undefined && distance > params.radius_km) return false;
    if (params.min_distance_km !== undefined && distance < params.min_distance_km) return false;
  }
  return true;
}

function compareEvents(sort: ListEventsParams["sort"]) {
  return (a: ApiEvent, b: ApiEvent) => {
    if (sort === "recent") return b.created_at.localeCompare(a.created_at);
    if (sort === "price_asc" || sort === "price_desc") {
      const left = lowestPrice(a.id) ?? Number.POSITIVE_INFINITY;
      const right = lowestPrice(b.id) ?? Number.POSITIVE_INFINITY;
      return sort === "price_asc" ? left - right : right - left;
    }
    return a.start_date.localeCompare(b.start_date);
  };
}

function select(params: ListEventsParams): ApiEvent[] {
  const { events } = catalogue();
  return events.filter((event) => matches(event, params)).sort(compareEvents(params.sort));
}

export function searchFictionalEvents(params: ListEventsParams = {}): ListEventsResult {
  const all = select(params);
  const page = params.page && params.page > 0 ? params.page : 1;
  const start = (page - 1) * PAGE_SIZE;
  return { data: all.slice(start, start + PAGE_SIZE), total: all.length };
}

export function findFictionalEvent(idOrSlug: string): ApiEvent | null {
  catalogue();
  const draft = DRAFTS.find((item) => item.id === idOrSlug || item.slug === idOrSlug);
  return draft ? toEvent(draft) : null;
}

export function fictionalTickets(eventId: string): ApiTicketCategory[] {
  catalogue();
  return TICKETS.get(eventId) ?? [];
}

export function fictionalCategoryCounts(params: ListEventsParams = {}): Record<string, number> {
  const { category: _category, ...rest } = params;
  const counts: Record<string, number> = {};
  for (const event of select(rest)) {
    counts[event.category] = (counts[event.category] ?? 0) + 1;
  }
  return counts;
}

export function fictionalPeriodCounts(
  periods: Array<{ key: string; from: string; to?: string }>,
  params: ListEventsParams = {},
): Record<string, number> {
  const { date_from: _from, date_to: _to, ...rest } = params;
  const counts: Record<string, number> = {};
  for (const period of periods) {
    counts[period.key] = select({ ...rest, date_from: period.from, date_to: period.to }).length;
  }
  return counts;
}
