export type ApprovalStatus =
	| 'draft'
	| 'in-progress'
	| 'awaiting-client'
	| 'changes-requested'
	| 'approved'
	| 'delivered';

export type ApprovalBadge =
	| 'Approved'
	| 'Delivered'
	| 'Awaiting Client'
	| 'Changes Requested'
	| 'Overdue'
	| 'In Progress'
	| 'Draft';

export interface DeliverableSourceNote {
	path: string;
	title: string;
	folder?: string;
	tags?: string[];
	properties: Record<string, unknown>;
	body?: string;
}

export interface DeliverableRecord {
	id: string;
	title: string;
	path: string;
	client: string;
	milestone: string;
	owner: string;
	status: ApprovalStatus;
	badge: ApprovalBadge;
	dueDate: string;
	submittedDate: string;
	approvedDate: string;
	slaDays: number;
	turnaroundDays: number | null;
	slaMet: boolean | null;
	overdue: boolean;
	checklistDone: number;
	checklistTotal: number;
	clientSummary: string;
}

export interface ClientPortalSummary {
	client: string;
	deliverableCount: number;
	approvedCount: number;
	awaitingClientCount: number;
	changesRequestedCount: number;
	overdueCount: number;
	approvalRatePercent: number;
	averageTurnaroundDays: number | null;
	slaHitRatePercent: number | null;
}

export interface BasePortalConfig {
	viewName: string;
	folder: string;
	tag: string;
	client: string;
	status: string;
}

export interface ClientPortalInput {
	notes: DeliverableSourceNote[];
	baseYaml?: string;
	scopeFolder?: string;
	scopeTag?: string;
	clientFilter?: string;
	defaultSlaDays?: number;
	referenceDate?: string;
	isPro?: boolean;
}

export interface ClientPortalReport {
	viewName: string;
	isPro: boolean;
	truncated: boolean;
	truncatedReason: string;
	totalDeliverablesScanned: number;
	deliverableCount: number;
	clientCount: number;
	approvedCount: number;
	awaitingClientCount: number;
	changesRequestedCount: number;
	overdueCount: number;
	approvalRatePercent: number;
	averageTurnaroundDays: number | null;
	slaHitRatePercent: number | null;
	availableClients: string[];
	deliverables: DeliverableRecord[];
	clients: ClientPortalSummary[];
	summaryMarkdown: string;
	clientReportMarkdown: string;
	deliverablesCsv: string;
	slaCsv: string;
}

export const FREE_MAX_CLIENTS = 5;
export const FREE_MAX_DELIVERABLES = 20;
export const PRO_MAX_CLIENTS = 150;
export const PRO_MAX_DELIVERABLES = 2000;
export const DEFAULT_SLA_DAYS = 5;

function round2(n: number): number {
	return Math.round(n * 100) / 100;
}

function asString(v: unknown): string {
	if (typeof v === 'string') return v.trim();
	if (typeof v === 'number' || typeof v === 'boolean') return String(v);
	return '';
}

function asEntityLabel(v: unknown): string {
	const raw = asString(v);
	if (!raw) return '';
	const linkMatch = /^\[\[([^\]|]+)(?:\|([^\]]+))?\]\]$/.exec(raw);
	if (linkMatch) {
		const target = (linkMatch[2] ?? linkMatch[1] ?? '').trim();
		const leaf = target.includes('/') ? target.slice(target.lastIndexOf('/') + 1) : target;
		return leaf.trim();
	}
	return raw;
}

function tagMatches(noteTag: string, required: string): boolean {
	return noteTag === required || noteTag.startsWith(`${required}/`);
}

function extractIsoDatePrefix(raw: string): string | null {
	const m = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/.exec(raw.trim());
	if (!m) return null;
	const y = Number(m[1]);
	const mo = Number(m[2]);
	const d = Number(m[3]);
	const dt = new Date(Date.UTC(y, mo - 1, d));
	if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== mo || dt.getUTCDate() !== d) {
		return null;
	}
	return `${m[1]}-${m[2]}-${m[3]}`;
}

function asNumber(v: unknown): number | null {
	if (typeof v === 'number' && Number.isFinite(v)) return v;
	if (typeof v === 'string') {
		const cleaned = v.replace(/[,\s]/g, '');
		if (!cleaned) return null;
		const parsed = Number(cleaned);
		if (Number.isFinite(parsed)) return parsed;
	}
	return null;
}

function normalizeTag(tag: string): string {
	return tag.trim().replace(/^#/, '').toLowerCase();
}

function csvCell(value: string | number | boolean | null): string {
	const text = value === null ? '' : String(value);
	if (/[",\r\n]/.test(text)) {
		return `"${text.replace(/"/g, '""')}"`;
	}
	return text;
}

export function normalizeApprovalStatus(raw: string): ApprovalStatus {
	const s = raw.trim().toLowerCase().replace(/[_\s]+/g, '-');
	if (s === 'approved' || s === 'signed-off' || s === 'accepted') return 'approved';
	if (s === 'delivered' || s === 'shipped' || s === 'complete' || s === 'completed') return 'delivered';
	if (s === 'awaiting-client' || s === 'pending-review' || s === 'in-review' || s === 'review') {
		return 'awaiting-client';
	}
	if (s === 'changes-requested' || s === 'revision' || s === 'revisions' || s === 'rejected') {
		return 'changes-requested';
	}
	if (s === 'in-progress' || s === 'active' || s === 'wip') return 'in-progress';
	return 'draft';
}

export function daysBetweenIso(startIso: string, endIso: string): number | null {
	const startDate = extractIsoDatePrefix(startIso);
	const endDate = extractIsoDatePrefix(endIso);
	if (!startDate || !endDate) {
		return null;
	}
	const start = Date.parse(`${startDate}T00:00:00Z`);
	const end = Date.parse(`${endDate}T00:00:00Z`);
	if (!Number.isFinite(start) || !Number.isFinite(end)) return null;
	return Math.max(0, Math.round((end - start) / 86_400_000));
}

export function classifyApprovalBadge(
	status: ApprovalStatus,
	dueDate: string,
	referenceDate: string,
): { badge: ApprovalBadge; overdue: boolean } {
	const closed = status === 'approved' || status === 'delivered';
	const duePrefix = extractIsoDatePrefix(dueDate);
	const overdue = !closed && duePrefix !== null && duePrefix < referenceDate;
	if (status === 'delivered') return { badge: 'Delivered', overdue: false };
	if (status === 'approved') return { badge: 'Approved', overdue: false };
	if (overdue) return { badge: 'Overdue', overdue: true };
	if (status === 'changes-requested') return { badge: 'Changes Requested', overdue: false };
	if (status === 'awaiting-client') return { badge: 'Awaiting Client', overdue: false };
	if (status === 'in-progress') return { badge: 'In Progress', overdue: false };
	return { badge: 'Draft', overdue: false };
}

export function parseBasePortalConfig(baseYaml?: string): BasePortalConfig {
	const cfg: BasePortalConfig = {
		viewName: 'Client Deliverable Portal',
		folder: '',
		tag: '',
		client: '',
		status: '',
	};
	if (!baseYaml || !baseYaml.trim()) return cfg;

	const nameMatch = baseYaml.match(/^\s*name\s*:\s*["']?([^"'\r\n]+)["']?/m);
	if (nameMatch?.[1]) cfg.viewName = nameMatch[1].trim();

	const folderMatch = baseYaml.match(/file\.inFolder\(\s*["']([^"']+)["']\s*\)/);
	if (folderMatch?.[1]) cfg.folder = folderMatch[1].trim().replace(/^\/+|\/+$/g, '');

	const tagMatch = baseYaml.match(/file\.hasTag\(\s*["']([^"']+)["']\s*\)/);
	if (tagMatch?.[1]) cfg.tag = normalizeTag(tagMatch[1]);

	const clientMatch = baseYaml.match(/\bclient\s*==\s*["']([^"']+)["']/);
	if (clientMatch?.[1]) cfg.client = clientMatch[1].trim();

	const statusMatch = baseYaml.match(/\bstatus\s*==\s*["']([^"']+)["']/);
	if (statusMatch?.[1]) cfg.status = statusMatch[1].trim();

	return cfg;
}

function isDeliverableNote(note: DeliverableSourceNote): boolean {
	const type = asString(note.properties.type).toLowerCase();
	if (type === 'deliverable' || type === 'client-deliverable' || type === 'milestone') return true;
	const tags = (note.tags ?? []).map(normalizeTag);
	if (tags.some((t) => tagMatches(t, 'deliverable') || tagMatches(t, 'client-portal'))) return true;
	return Boolean(asEntityLabel(note.properties.client));
}

function countChecklist(body?: string): { done: number; total: number } {
	if (!body) return { done: 0, total: 0 };
	let done = 0;
	let total = 0;
	for (const line of body.split(/\r?\n/)) {
		const m = line.match(/^\s*[-*]\s*\[([ xX])\]\s+/);
		if (!m) continue;
		total++;
		if ((m[1] ?? '').toLowerCase() === 'x') done++;
	}
	return { done, total };
}

export function buildClientPortalReport(input: ClientPortalInput): ClientPortalReport {
	const isProUser = Boolean(input.isPro);
	const baseCfg = parseBasePortalConfig(input.baseYaml);
	const folder = baseCfg.folder || (input.scopeFolder ?? '').trim().replace(/^\/+|\/+$/g, '');
	const tag = baseCfg.tag || normalizeTag(input.scopeTag ?? '');
	const clientFilter = baseCfg.client || (input.clientFilter ?? '').trim();
	const statusFilter = baseCfg.status ? normalizeApprovalStatus(baseCfg.status) : '';
	const defaultSla = Math.max(1, input.defaultSlaDays ?? DEFAULT_SLA_DAYS);
	const refDate =
		input.referenceDate && /^\d{4}-\d{2}-\d{2}$/.test(input.referenceDate)
			? input.referenceDate
			: '2026-12-03';

	const matchedNotes = input.notes.filter((note) => {
		if (!isDeliverableNote(note)) return false;
		if (folder) {
			const nf = (
				note.folder ??
				(note.path.includes('/') ? note.path.slice(0, note.path.lastIndexOf('/')) : '')
			).replace(/^\/+|\/+$/g, '');
			if (nf !== folder && !nf.startsWith(`${folder}/`)) return false;
		}
		if (tag) {
			const tags = (note.tags ?? []).map(normalizeTag);
			if (!tags.some((t) => tagMatches(t, tag))) return false;
		}
		const noteClient = asEntityLabel(note.properties.client) || 'General Client';
		if (clientFilter && noteClient.toLowerCase() !== clientFilter.toLowerCase()) return false;
		if (statusFilter) {
			const st = normalizeApprovalStatus(asString(note.properties.status));
			if (st !== statusFilter) return false;
		}
		return true;
	});

	const totalDeliverablesScanned = matchedNotes.length;
	const maxClients = isProUser ? PRO_MAX_CLIENTS : FREE_MAX_CLIENTS;
	const maxDeliverables = isProUser ? PRO_MAX_DELIVERABLES : FREE_MAX_DELIVERABLES;

	const seenClients = new Set<string>();
	const scopedNotes: DeliverableSourceNote[] = [];
	let truncated = false;
	for (const note of matchedNotes) {
		const clientName = asEntityLabel(note.properties.client) || 'General Client';
		if (!seenClients.has(clientName.toLowerCase()) && seenClients.size >= maxClients) {
			truncated = true;
			continue;
		}
		if (scopedNotes.length >= maxDeliverables) {
			truncated = true;
			break;
		}
		seenClients.add(clientName.toLowerCase());
		scopedNotes.push(note);
	}

	const truncatedReason = truncated
		? `Showing ${scopedNotes.length} deliverables across ${seenClients.size} clients. Upgrade to Pro to track up to ${PRO_MAX_CLIENTS} clients and ${PRO_MAX_DELIVERABLES} deliverables.`
		: '';

	const deliverables: DeliverableRecord[] = scopedNotes.map((note) => {
		const client = asEntityLabel(note.properties.client) || 'General Client';
		const milestone = asEntityLabel(note.properties.milestone) || 'Phase 1';
		const owner = asEntityLabel(note.properties.owner) || 'Unassigned';
		const status = normalizeApprovalStatus(asString(note.properties.status));
		const dueDate = asString(note.properties.due_date ?? note.properties.dueDate);
		const submittedDate = asString(note.properties.submitted_date ?? note.properties.submittedDate);
		const approvedDate = asString(note.properties.approved_date ?? note.properties.approvedDate);
		const slaDays = Math.max(1, asNumber(note.properties.sla_days ?? note.properties.slaDays) ?? defaultSla);
		const { badge, overdue } = classifyApprovalBadge(status, dueDate, refDate);

		let turnaroundDays: number | null = null;
		if (submittedDate && approvedDate) {
			turnaroundDays = daysBetweenIso(submittedDate, approvedDate);
		} else if (submittedDate && status === 'awaiting-client') {
			turnaroundDays = daysBetweenIso(submittedDate, refDate);
		}
		const slaMet = turnaroundDays !== null ? turnaroundDays <= slaDays : null;
		const checklist = countChecklist(note.body);
		const clientSummary = asString(note.properties.client_summary ?? note.properties.summary);

		return {
			id: note.path.toLowerCase(),
			title: note.title,
			path: note.path,
			client,
			milestone,
			owner,
			status,
			badge,
			dueDate,
			submittedDate,
			approvedDate,
			slaDays,
			turnaroundDays,
			slaMet,
			overdue,
			checklistDone: checklist.done,
			checklistTotal: checklist.total,
			clientSummary,
		};
	});

	const badgeRank: Record<ApprovalBadge, number> = {
		Overdue: 0,
		'Changes Requested': 1,
		'Awaiting Client': 2,
		'In Progress': 3,
		Draft: 4,
		Approved: 5,
		Delivered: 6,
	};
	deliverables.sort((a, b) => badgeRank[a.badge] - badgeRank[b.badge] || a.title.localeCompare(b.title));

	const byClient = new Map<string, DeliverableRecord[]>();
	for (const d of deliverables) {
		const list = byClient.get(d.client) ?? [];
		list.push(d);
		byClient.set(d.client, list);
	}

	const clients: ClientPortalSummary[] = [...byClient.entries()]
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([client, items]) => {
			const approved = items.filter((d) => d.status === 'approved' || d.status === 'delivered').length;
			const awaiting = items.filter((d) => d.status === 'awaiting-client').length;
			const changes = items.filter((d) => d.status === 'changes-requested').length;
			const overdue = items.filter((d) => d.overdue).length;
			const turns = items
				.map((d) => d.turnaroundDays)
				.filter((v): v is number => v !== null);
			const slaChecked = items.filter((d) => d.slaMet !== null);
			const slaHits = slaChecked.filter((d) => d.slaMet === true).length;
			return {
				client,
				deliverableCount: items.length,
				approvedCount: approved,
				awaitingClientCount: awaiting,
				changesRequestedCount: changes,
				overdueCount: overdue,
				approvalRatePercent: items.length > 0 ? round2((approved / items.length) * 100) : 0,
				averageTurnaroundDays:
					turns.length > 0 ? round2(turns.reduce((s, v) => s + v, 0) / turns.length) : null,
				slaHitRatePercent:
					slaChecked.length > 0 ? round2((slaHits / slaChecked.length) * 100) : null,
			};
		});

	const deliverableCount = deliverables.length;
	const approvedCount = deliverables.filter(
		(d) => d.status === 'approved' || d.status === 'delivered',
	).length;
	const awaitingClientCount = deliverables.filter((d) => d.status === 'awaiting-client').length;
	const changesRequestedCount = deliverables.filter((d) => d.status === 'changes-requested').length;
	const overdueCount = deliverables.filter((d) => d.overdue).length;
	const approvalRatePercent =
		deliverableCount > 0 ? round2((approvedCount / deliverableCount) * 100) : 0;

	const allTurns = deliverables
		.map((d) => d.turnaroundDays)
		.filter((v): v is number => v !== null);
	const averageTurnaroundDays =
		allTurns.length > 0 ? round2(allTurns.reduce((s, v) => s + v, 0) / allTurns.length) : null;

	const allSla = deliverables.filter((d) => d.slaMet !== null);
	const slaHitRatePercent =
		allSla.length > 0
			? round2((allSla.filter((d) => d.slaMet === true).length / allSla.length) * 100)
			: null;

	const summaryMarkdown = [
		`# ${baseCfg.viewName}`,
		'',
		`Clients: ${clients.length} | Deliverables: ${deliverableCount} | Approval rate: ${approvalRatePercent}% | Overdue: ${overdueCount}`,
		`Avg turnaround: ${averageTurnaroundDays === null ? 'N/A' : `${averageTurnaroundDays}d`} | SLA hit rate: ${slaHitRatePercent === null ? 'N/A' : `${slaHitRatePercent}%`}`,
		'',
		'| Client | Deliverable | Milestone | Badge | Due | Turnaround |',
		'| --- | --- | --- | --- | --- | --- |',
		...deliverables.map(
			(d) =>
				`| ${d.client} | ${d.title} | ${d.milestone} | ${d.badge} | ${d.dueDate || 'TBD'} | ${d.turnaroundDays === null ? 'N/A' : `${d.turnaroundDays}d`} |`,
		),
	].join('\n');

	let clientReportMarkdown = '';
	let deliverablesCsv = '';
	let slaCsv = '';

	if (isProUser) {
		const sections: string[] = [
			`# ${baseCfg.viewName} Status Report`,
			'',
			'## Client turnaround summary',
			'',
			'| Client | Deliverables | Approved | Awaiting client | Overdue | Avg turnaround | SLA hit rate |',
			'| --- | --- | --- | --- | --- | --- | --- |',
			...clients.map(
				(c) =>
					`| ${c.client} | ${c.deliverableCount} | ${c.approvedCount} | ${c.awaitingClientCount} | ${c.overdueCount} | ${c.averageTurnaroundDays === null ? 'N/A' : `${c.averageTurnaroundDays}d`} | ${c.slaHitRatePercent === null ? 'N/A' : `${c.slaHitRatePercent}%`} |`,
			),
			'',
			'## Deliverable schedule',
			'',
			'| Client | Deliverable | Milestone | Status | Due date | Turnaround | Notes |',
			'| --- | --- | --- | --- | --- | --- | --- |',
			...deliverables.map(
				(d) =>
					`| ${d.client} | ${d.title} | ${d.milestone} | ${d.badge} | ${d.dueDate || 'TBD'} | ${d.turnaroundDays === null ? 'N/A' : `${d.turnaroundDays}d`} | ${d.clientSummary || 'On schedule'} |`,
			),
		];
		clientReportMarkdown = sections.join('\n');

		deliverablesCsv = [
			'Client,Deliverable,Path,Milestone,Owner,Status,Badge,DueDate,SubmittedDate,ApprovedDate,SlaDays,TurnaroundDays,SlaMet,Overdue',
			...deliverables.map((d) =>
				[
					csvCell(d.client),
					csvCell(d.title),
					csvCell(d.path),
					csvCell(d.milestone),
					csvCell(d.owner),
					csvCell(d.status),
					csvCell(d.badge),
					csvCell(d.dueDate),
					csvCell(d.submittedDate),
					csvCell(d.approvedDate),
					csvCell(d.slaDays),
					csvCell(d.turnaroundDays),
					csvCell(d.slaMet),
					csvCell(d.overdue),
				].join(','),
			),
		].join('\r\n');

		slaCsv = [
			'Client,Deliverables,Approved,AwaitingClient,ChangesRequested,Overdue,ApprovalRatePercent,AverageTurnaroundDays,SlaHitRatePercent',
			...clients.map((c) =>
				[
					csvCell(c.client),
					csvCell(c.deliverableCount),
					csvCell(c.approvedCount),
					csvCell(c.awaitingClientCount),
					csvCell(c.changesRequestedCount),
					csvCell(c.overdueCount),
					csvCell(c.approvalRatePercent),
					csvCell(c.averageTurnaroundDays),
					csvCell(c.slaHitRatePercent),
				].join(','),
			),
		].join('\r\n');
	}

	return {
		viewName: baseCfg.viewName,
		isPro: isProUser,
		truncated,
		truncatedReason,
		totalDeliverablesScanned,
		deliverableCount,
		clientCount: clients.length,
		approvedCount,
		awaitingClientCount,
		changesRequestedCount,
		overdueCount,
		approvalRatePercent,
		averageTurnaroundDays,
		slaHitRatePercent,
		availableClients: clients.map((c) => c.client),
		deliverables,
		clients,
		summaryMarkdown,
		clientReportMarkdown,
		deliverablesCsv,
		slaCsv,
	};
}
