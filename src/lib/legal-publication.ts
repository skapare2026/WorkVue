import type { PolicySection } from './legal-policies';

type Version = { slug: string; status: string; effective_date: string | null; created_at: string };
export function publishedPolicies<T extends Version>(versions: T[], today: string): T[] {
 const latest = new Map<string, T>();
 for (const version of versions) {
  if (version.status !== 'approved' || !version.effective_date || version.effective_date > today) continue;
  const previous = latest.get(version.slug);
  if (!previous || version.created_at > previous.created_at) latest.set(version.slug, version);
 }
 return [...latest.values()];
}
export const HOSTING_DISCLOSURE = 'WorkVue utilizes authorized third-party cloud infrastructure and technology service providers to support hosting, authentication, data storage, application performance and security. These providers process information in accordance with applicable contractual obligations and data protection requirements.';
export const ANALYTICS_DISCLOSURE = 'We record clicks and other actions for every visitor, unless your browser sends a Global Privacy Control signal. We count basic visit statistics for every visitor: pages visited, time on page, page speed and errors. This uses no cookies and does not identify you. Lovable’s analytics uses no cookies, stores nothing on your device, does not keep IP addresses and does not identify visitors. Statistics also include where visitors came from, country, browser, operating system and device type. Detailed data is kept for 90 days and daily summaries for a year. Lovable collects this data for us. Lovable’s privacy policy explains how it handles it.';
export const COOKIE_DISCLOSURE = 'Our hosting provider sets one strictly necessary cookie. It makes sure every page you load comes from the same version of the site. It holds no information about you and expires within 7 days.';
export const SERVICE_PROVIDERS = [
 {name:'Lovable',purpose:'Application hosting, platform services and cookie-free visitor analytics. Hosting receives page requests; analytics processes visit statistics, clicks and error reports as described in website privacy information.',url:'https://lovable.dev/privacy'},
 {name:'Supabase',purpose:'Managed authentication, database and file storage underlying Lovable Cloud. Account information, tenant-scoped workforce records, authorized location data and uploaded files are processed to operate customer workspaces.',url:'https://supabase.com/privacy'},
 {name:'Google',purpose:'Google Fonts receives font requests, including network request information. If Google sign-in is selected, Google processes authentication and supplies account identity to WorkVue.',url:'https://policies.google.com/privacy'},
 {name:'OpenStreetMap',purpose:'When a location map is viewed, its tile service receives network request information and the requested map area. WorkVue’s employee record identifiers are not sent in tile requests.',url:'https://osmfoundation.org/wiki/Privacy_Policy'},
] as const;
const UPDATED_HEADING = 'Last updated date';
export function withPolicyUpdatedDate(sections: PolicySection[], date: string): PolicySection[] {
 const body = sections.filter(s => s.heading !== UPDATED_HEADING);
 return date ? [...body, {heading:UPDATED_HEADING,text:date}] : body;
}
export function policyUpdatedDate(sections: PolicySection[], fallback: string): string {
 const date = sections.find(s => s.heading === UPDATED_HEADING)?.text;
 return date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : fallback.slice(0,10);
}
export const policyContent = (sections: PolicySection[]) => sections.filter(s => s.heading !== UPDATED_HEADING);