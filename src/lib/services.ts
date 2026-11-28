// The seven agreed services. Keys and names match the public website
// (mk-textile/build.mjs) so enquiries, reports and filters line up.
export const SERVICES = [
	{ key: 'sample-picking', name: 'Sample Picking' },
	{ key: 'production-monitoring', name: 'Production Monitoring' },
	{ key: 'final-inspection', name: 'Final Inspection' },
	{ key: 'during-production', name: 'During Production Inspection' },
	{ key: 'defect-sorting', name: '100% Inspection & Defect Sorting' },
	{ key: 'container', name: 'Container Loading & Unloading Inspection' },
	{ key: 'factory-assessment', name: 'Factory Assessment' }
] as const;

export type ServiceKey = (typeof SERVICES)[number]['key'];
export const SERVICE_KEYS = SERVICES.map((s) => s.key) as string[];
export const serviceName = (key: string) => SERVICES.find((s) => s.key === key)?.name ?? key;

// Enquiry workflow, in order. Cancelled and Declined can be set at any point.
export const ENQUIRY_STATUSES = [
	{ key: 'new', label: 'New' },
	{ key: 'under_review', label: 'Under Review' },
	{ key: 'quotation_sent', label: 'Quotation Sent' },
	{ key: 'confirmed', label: 'Confirmed' },
	{ key: 'in_progress', label: 'In Progress' },
	{ key: 'completed', label: 'Completed' },
	{ key: 'closed', label: 'Closed' },
	{ key: 'cancelled', label: 'Cancelled' },
	{ key: 'declined', label: 'Declined' }
] as const;
export const ENQUIRY_STATUS_KEYS = ENQUIRY_STATUSES.map((s) => s.key) as string[];
export const enquiryStatusLabel = (key: string) => ENQUIRY_STATUSES.find((s) => s.key === key)?.label ?? key;

export const REPORT_STATUSES = ['draft', 'published', 'archived'] as const;

export const formatDate = (iso: string | null | undefined) => {
	if (!iso) return '—';
	const d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso);
	return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
};
export const formatDateTime = (iso: string | null | undefined) => {
	if (!iso) return '—';
	const d = new Date(iso);
	return Number.isNaN(d.getTime()) ? iso : d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
export const formatSize = (bytes: number) =>
	bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** "under_review" -> "Under Review", "draft" -> "Draft". Used for every status badge and dropdown. */
export const titleCase = (s: string | null | undefined) =>
	(s ?? '').replace(/_/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase());

export const ROLES = [
	{ key: 'super_admin', label: 'Super Admin' },
	{ key: 'admin', label: 'Admin' },
	{ key: 'qa', label: 'QA Inspector' },
	{ key: 'client', label: 'Client' }
] as const;
export const roleLabel = (r: string) => ROLES.find((x) => x.key === r)?.label ?? titleCase(r);

export const CONTACT = { website: 'https://mktextileservice.com', whatsapp: 'https://wa.me/923202308768', whatsappDisplay: '+92 320 2308768', email: 'info@mktextileservice.com' };

// Chart colours. Validated together (lightness band, chroma, colour-blind
// separation, contrast) and always used in this fixed order.
export const VIZ = ['#b0334a', '#b8891a', '#2f86b0', '#4f9a4a', '#8b6cc0'] as const;

// Greeting and date in Pakistan time, so server and browser render the same text.
const TZ = 'Asia/Karachi';
export const greeting = () => {
	const h = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: TZ }).format(new Date()));
	return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};
export const todayLong = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
