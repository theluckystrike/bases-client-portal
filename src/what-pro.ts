import type { App } from 'obsidian';
import type { SponsorsManager } from './license/index';
import {
	showWhatProAdds,
	type WhatProDemoFeature,
	type WhatProModal,
} from './license/github-obsidian';
import { buildClientPortalReport, type DeliverableSourceNote } from './engine';
import { PRO_UI, SPONSORS } from './pro';
import { PRO_FEATURES } from './pro-features';

const SAMPLE_NOTES: DeliverableSourceNote[] = [
	{
		path: 'Clients/Northstar/Brand-System.md',
		title: 'Brand Design System',
		folder: 'Clients/Northstar',
		tags: ['deliverable'],
		properties: {
			type: 'deliverable',
			client: 'Northstar Labs',
			milestone: 'Phase 1',
			owner: 'Elena',
			status: 'approved',
			due_date: '2026-11-25',
			submitted_date: '2026-11-18',
			approved_date: '2026-11-21',
			sla_days: 5,
			client_summary: 'Final Figma tokens approved and handed off.',
		},
	},
	{
		path: 'Clients/Northstar/Web-Prototype.md',
		title: 'Interactive Web Prototype',
		folder: 'Clients/Northstar',
		tags: ['deliverable'],
		properties: {
			type: 'deliverable',
			client: 'Northstar Labs',
			milestone: 'Phase 2',
			owner: 'Marcus',
			status: 'awaiting-client',
			due_date: '2026-12-10',
			submitted_date: '2026-11-30',
			sla_days: 5,
			client_summary: 'Staging link shared for stakeholder sign-off.',
		},
	},
];

function demoText(el: HTMLElement, label: string, body: string): void {
	el.createEl('p', { text: label, cls: 'setting-item-description' });
	el.createEl('pre', { text: body });
}

const DEMOS: Record<string, WhatProDemoFeature['demo']> = {
	'client-scale': (el) => {
		demoText(
			el,
			'Track up to 150 active clients and 2,000 deliverables across your entire agency vault.',
			'Free cap: 5 clients / 20 deliverables | Pro cap: 150 clients / 2,000 deliverables',
		);
	},
	'sla-analytics': (el) => {
		const report = buildClientPortalReport({ notes: SAMPLE_NOTES, referenceDate: '2026-12-03', isPro: true });
		demoText(el, 'Cross-client approval turnaround SLA metrics in RFC-4180 CSV.', report.slaCsv);
	},
	'client-status-export': (el) => {
		const report = buildClientPortalReport({ notes: SAMPLE_NOTES, referenceDate: '2026-12-03', isPro: true });
		demoText(
			el,
			'Client-ready status report Markdown written straight into your vault.',
			report.clientReportMarkdown.slice(0, 420),
		);
	},
};

export function whatProFeatures(): WhatProDemoFeature[] {
	return PRO_FEATURES.map((f) => ({
		...f,
		demo: DEMOS[f.id] ?? ((el: HTMLElement) => void el.createEl('p', { text: f.line })),
	}));
}

export function openWhatPro(
	app: App,
	pro: SponsorsManager | null,
	pluginId: string,
	pluginName: string,
): WhatProModal {
	return showWhatProAdds(
		app,
		pro,
		{
			pluginId,
			pluginName,
			features: whatProFeatures(),
			priceText: PRO_UI.priceText,
		},
		SPONSORS,
	);
}
