import { describe, expect, it } from 'vitest';
import {
	buildClientPortalReport,
	classifyApprovalBadge,
	daysBetweenIso,
	FREE_MAX_CLIENTS,
	FREE_MAX_DELIVERABLES,
	normalizeApprovalStatus,
	parseBasePortalConfig,
	type DeliverableSourceNote,
} from '../src/engine';

function makeDeliverable(
	title: string,
	props: Record<string, unknown> = {},
	body = '',
	folder = 'Clients',
	tags: string[] = ['deliverable'],
): DeliverableSourceNote {
	return {
		path: `${folder}/${title.replace(/\s+/g, '-')}.md`,
		title,
		folder,
		tags,
		properties: { type: 'deliverable', client: 'Northstar', status: 'in-progress', ...props },
		body,
	};
}

describe('parseBasePortalConfig', () => {
	it('returns defaults when yaml is empty', () => {
		const cfg = parseBasePortalConfig('');
		expect(cfg.viewName).toBe('Client Deliverable Portal');
		expect(cfg.client).toBe('');
	});

	it('extracts view name, folder, tag, client, and status', () => {
		const cfg = parseBasePortalConfig(`
views:
  - type: table
    name: "Northstar Portal"
    filters:
      and:
        - file.inFolder("Clients/Northstar")
        - file.hasTag("deliverable")
        - client == "Northstar Labs"
        - status == "awaiting-client"
`);
		expect(cfg.viewName).toBe('Northstar Portal');
		expect(cfg.folder).toBe('Clients/Northstar');
		expect(cfg.tag).toBe('deliverable');
		expect(cfg.client).toBe('Northstar Labs');
		expect(cfg.status).toBe('awaiting-client');
	});
});

describe('status normalization and turnaround helpers', () => {
	it('normalizes status aliases cleanly', () => {
		expect(normalizeApprovalStatus('signed_off')).toBe('approved');
		expect(normalizeApprovalStatus('shipped')).toBe('delivered');
		expect(normalizeApprovalStatus('pending review')).toBe('awaiting-client');
		expect(normalizeApprovalStatus('revisions')).toBe('changes-requested');
		expect(normalizeApprovalStatus('wip')).toBe('in-progress');
		expect(normalizeApprovalStatus('unknown')).toBe('draft');
	});

	it('calculates days between ISO dates', () => {
		expect(daysBetweenIso('2026-11-20', '2026-11-25')).toBe(5);
		expect(daysBetweenIso('2026-11-25', '2026-11-20')).toBe(0);
		expect(daysBetweenIso('bad-date', '2026-11-25')).toBeNull();
	});

	it('classifies overdue items when open past due_date', () => {
		const res = classifyApprovalBadge('in-progress', '2026-11-20', '2026-12-03');
		expect(res).toEqual({ badge: 'Overdue', overdue: true });
	});

	it('never marks approved or delivered items as overdue', () => {
		expect(classifyApprovalBadge('approved', '2026-11-01', '2026-12-03')).toEqual({
			badge: 'Approved',
			overdue: false,
		});
		expect(classifyApprovalBadge('delivered', '2026-11-01', '2026-12-03')).toEqual({
			badge: 'Delivered',
			overdue: false,
		});
	});
});

describe('buildClientPortalReport', () => {
	it('computes approval badges, turnaround days, and SLA hit rate', () => {
		const report = buildClientPortalReport({
			notes: [
				makeDeliverable('Brand Kit', {
					client: 'Northstar',
					status: 'approved',
					submitted_date: '2026-11-10',
					approved_date: '2026-11-13',
					sla_days: 5,
				}),
				makeDeliverable('Web App', {
					client: 'Northstar',
					status: 'awaiting-client',
					submitted_date: '2026-11-25',
					due_date: '2026-12-10',
					sla_days: 5,
				}),
			],
			referenceDate: '2026-12-03',
		});
		expect(report.deliverableCount).toBe(2);
		expect(report.approvedCount).toBe(1);
		expect(report.awaitingClientCount).toBe(1);
		expect(report.approvalRatePercent).toBe(50);
		expect(report.averageTurnaroundDays).toBe(5.5);
		expect(report.slaHitRatePercent).toBe(50);
	});

	it('sorts overdue and changes-requested deliverables ahead of approved items', () => {
		const report = buildClientPortalReport({
			notes: [
				makeDeliverable('Done Pack', { status: 'approved' }),
				makeDeliverable('Late Pack', { status: 'in-progress', due_date: '2026-11-01' }),
				makeDeliverable('Revision Pack', { status: 'changes-requested', due_date: '2026-12-15' }),
			],
			referenceDate: '2026-12-03',
		});
		expect(report.deliverables.map((d) => d.badge)).toEqual([
			'Overdue',
			'Changes Requested',
			'Approved',
		]);
	});

	it('aggregates per-client summaries accurately', () => {
		const report = buildClientPortalReport({
			notes: [
				makeDeliverable('D1', { client: 'Alpha', status: 'delivered', submitted_date: '2026-11-01', approved_date: '2026-11-03', sla_days: 5 }),
				makeDeliverable('D2', { client: 'Beta', status: 'changes-requested', due_date: '2026-12-20' }),
			],
			referenceDate: '2026-12-03',
		});
		expect(report.clientCount).toBe(2);
		expect(report.clients[0]?.client).toBe('Alpha');
		expect(report.clients[0]?.approvalRatePercent).toBe(100);
		expect(report.clients[1]?.changesRequestedCount).toBe(1);
	});

	it('counts inline checklist completion in deliverable body', () => {
		const report = buildClientPortalReport({
			notes: [
				makeDeliverable('Checklist Doc', {}, '- [x] Step 1\n- [x] Step 2\n- [ ] Step 3'),
			],
			referenceDate: '2026-12-03',
		});
		expect(report.deliverables[0]?.checklistDone).toBe(2);
		expect(report.deliverables[0]?.checklistTotal).toBe(3);
	});

	it('filters by .base YAML folder, tag, and client', () => {
		const report = buildClientPortalReport({
			notes: [
				makeDeliverable('Keep', { client: 'Northstar', status: 'approved' }, '', 'Clients/Northstar', ['deliverable']),
				makeDeliverable('SkipClient', { client: 'Other', status: 'approved' }, '', 'Clients/Northstar', ['deliverable']),
				makeDeliverable('SkipFolder', { client: 'Northstar', status: 'approved' }, '', 'Archive', ['deliverable']),
			],
			baseYaml: 'views:\n  - type: table\n    name: Northstar Active\n    filters:\n      and:\n        - file.inFolder("Clients/Northstar")\n        - file.hasTag("deliverable")\n        - client == "Northstar"',
			referenceDate: '2026-12-03',
		});
		expect(report.viewName).toBe('Northstar Active');
		expect(report.deliverableCount).toBe(1);
		expect(report.deliverables[0]?.title).toBe('Keep');
	});

	it('enforces Free 5-client cap and hides Pro exports', () => {
		const notes = Array.from({ length: 7 }, (_, i) =>
			makeDeliverable(`Del ${i + 1}`, { client: `Client ${i + 1}`, status: 'approved' }),
		);
		const report = buildClientPortalReport({ notes, isPro: false, referenceDate: '2026-12-03' });
		expect(report.clientCount).toBe(FREE_MAX_CLIENTS);
		expect(report.truncated).toBe(true);
		expect(report.clientReportMarkdown).toBe('');
		expect(report.deliverablesCsv).toBe('');
		expect(report.slaCsv).toBe('');
	});

	it('enforces Free 20-deliverable cap', () => {
		const notes = Array.from({ length: 24 }, (_, i) =>
			makeDeliverable(`Del ${i + 1}`, { client: 'Northstar', status: 'approved' }),
		);
		const report = buildClientPortalReport({ notes, isPro: false, referenceDate: '2026-12-03' });
		expect(report.deliverableCount).toBe(FREE_MAX_DELIVERABLES);
		expect(report.truncated).toBe(true);
	});

	it('generates Pro client-ready status report Markdown and RFC-4180 CSVs', () => {
		const report = buildClientPortalReport({
			notes: [
				makeDeliverable('Launch "Deck", Q4', {
					client: 'Northstar, Inc.',
					status: 'approved',
					submitted_date: '2026-11-10',
					approved_date: '2026-11-12',
					client_summary: 'Ready for board review.',
				}),
			],
			isPro: true,
			referenceDate: '2026-12-03',
		});
		expect(report.clientReportMarkdown).toContain('Ready for board review.');
		expect(report.deliverablesCsv).toContain('"Northstar, Inc."');
		expect(report.deliverablesCsv).toContain('"Launch ""Deck"", Q4"');
		expect(report.slaCsv).toContain('Client,Deliverables,Approved');
	});

	it('ignores non-deliverable notes cleanly', () => {
		const report = buildClientPortalReport({
			notes: [
				{ path: 'Daily/2026-12-03.md', title: 'Daily', properties: { type: 'daily' }, tags: ['journal'] },
			],
			referenceDate: '2026-12-03',
		});
		expect(report.deliverableCount).toBe(0);
		expect(report.averageTurnaroundDays).toBeNull();
	});

	it('resolves wikilink client/owner fields, nested tags, and ISO timestamps', () => {
		const report = buildClientPortalReport({
			notes: [
				makeDeliverable(
					'Q4 Audit',
					{
						client: '[[Clients/Northstar|Northstar]]',
						owner: '[[Team/Maya]]',
						milestone: '[[Milestones/Phase 2]]',
						status: 'approved',
						submitted_date: '2026-11-20T09:15:00Z',
						approved_date: '2026-11-23T17:45:00Z',
						sla_days: 5,
					},
					'',
					'Clients/Northstar',
					['deliverable/q4'],
				),
			],
			scopeTag: 'deliverable',
			clientFilter: 'Northstar',
			referenceDate: '2026-12-03',
		});
		expect(report.deliverableCount).toBe(1);
		expect(report.deliverables[0]?.client).toBe('Northstar');
		expect(report.deliverables[0]?.owner).toBe('Maya');
		expect(report.deliverables[0]?.milestone).toBe('Phase 2');
		expect(report.deliverables[0]?.turnaroundDays).toBe(3);
		expect(daysBetweenIso('2026-02-30', '2026-03-01')).toBeNull();
	});
});
