import type { WhatProFeature } from './license/github-obsidian';

export const PRO_FEATURES: WhatProFeature[] = [
	{
		id: 'client-scale',
		line: 'Track up to 150 active clients and 2,000 deliverables instead of the 5-client / 20-deliverable free cap.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (report.truncated && !isPro()) { proNotice(CLIENT_SCALE_PRO_LEAD); }',
		},
	},
	{
		id: 'sla-analytics',
		line: 'Export cross-client approval turnaround SLA metrics as an RFC-4180 CSV table.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (this.showSlaExport && !isPro()) { proNotice(SLA_ANALYTICS_PRO_LEAD); }',
		},
	},
	{
		id: 'client-status-export',
		line: 'Write polished client-ready status report Markdown and RFC-4180 deliverable CSV files into your vault.',
		gate: {
			file: 'src/main.ts',
			text: 'if (!isPro()) { proNotice(CLIENT_REPORT_PRO_LEAD); return; }',
		},
	},
];
