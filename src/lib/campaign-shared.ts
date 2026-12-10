// Shared (client + server) definitions for creating campaigns and ad sets.
export const OBJECTIVES = [
  { value: "OUTCOME_SALES", label: "Sales", needsPixel: true },
  { value: "OUTCOME_LEADS", label: "Leads (website)", needsPixel: true },
  { value: "OUTCOME_TRAFFIC", label: "Traffic", needsPixel: false },
  { value: "OUTCOME_ENGAGEMENT", label: "Engagement", needsPixel: false },
  { value: "OUTCOME_AWARENESS", label: "Awareness", needsPixel: false },
] as const;
export type Objective = (typeof OBJECTIVES)[number]["value"];

export const CONVERSION_EVENTS = [
  { value: "PURCHASE", label: "Purchase" },
  { value: "INITIATED_CHECKOUT", label: "Initiate checkout" },
  { value: "ADD_TO_CART", label: "Add to cart" },
  { value: "LEAD", label: "Lead" },
  { value: "COMPLETE_REGISTRATION", label: "Complete registration" },
  { value: "CONTENT_VIEW", label: "View content" },
];

export const SPECIAL_CATEGORIES = [
  { value: "", label: "None" },
  { value: "CREDIT", label: "Financial products / credit" },
  { value: "EMPLOYMENT", label: "Employment" },
  { value: "HOUSING", label: "Housing" },
  { value: "ISSUES_ELECTIONS_POLITICS", label: "Social issues, elections or politics" },
];

export type NewCampaign = {
  name: string;
  objective: Objective;
  cbo: boolean; // Advantage campaign budget (budget on the campaign)
  dailyBudget?: number; // in account currency, e.g. 50 = €50
  specialCategory?: string;
};

export type GeoLocation = { key: string; type: string; name: string; region?: string; country?: string; radius?: number };

// Meta's geo_locations from a list of picked locations.
export function geoLocations(locs: GeoLocation[]) {
  const g: Record<string, any[]> = {};
  const add = (k: string, v: any) => { (g[k] ||= []).push(v); };
  for (const l of locs) {
    if (l.type === "country") add("countries", l.key);
    else if (l.type === "region") add("regions", { key: l.key });
    else if (l.type === "city") add("cities", { key: l.key, ...(l.radius ? { radius: l.radius, distance_unit: "kilometer" } : {}) });
    else if (l.type === "zip") add("zips", { key: l.key });
    else if (l.type === "geo_market") add("geo_markets", { key: l.key });
    else if (l.type === "subcity" || l.type === "neighborhood") add(l.type === "subcity" ? "subcities" : "neighborhoods", { key: l.key });
  }
  return g;
}

export type NewAdSet = {
  name: string;
  dailyBudget?: number; // only when the campaign does NOT use campaign budget
  pixelId?: string;
  event?: string;
  countries: string[];
  // Countries, regions (provinces/states), cities, postcodes, like Ads Manager's Locations.
  locations?: GeoLocation[];
  ageMin: number;
  ageMax: number;
  gender: "all" | "men" | "women";
  advantageAudience: boolean;
  startTime?: string; // ISO; empty = now
  active: boolean;
};

// Meta budgets are in the currency's smallest unit (cents) except zero-decimal currencies.
const ZERO_DECIMAL = ["JPY", "KRW", "CLP", "COP", "CRC", "HUF", "ISK", "IDR", "PYG", "TWD", "VND"];
export const toMinor = (amount: number, currency = "EUR") => Math.round(amount * (ZERO_DECIMAL.includes(currency.toUpperCase()) ? 1 : 100));
