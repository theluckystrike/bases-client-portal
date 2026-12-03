import { Modal, type App } from 'obsidian';
import type { ApprovalBadge, ClientPortalReport } from './engine';
import type BasesClientPortalPlugin from './main';
import {
	CLIENT_SCALE_PRO_LEAD,
	isPro,
	proNotice,
	SLA_ANALYTICS_PRO_LEAD,
} from './pro';

function badgeClass(badge: ApprovalBadge): string {
	return badge.toLowerCase().replace(/\s+/g, '-');
}

export function renderClientPortal(container: HTMLElement, report: ClientPortalReport): void {
	container.empty();
	const root = container.createDiv({ cls: 'bcp-root' });

	const header = root.createDiv({ cls: 'bcp-header' });
	header.createEl('h3', { text: report.viewName, cls: 'bcp-title' });
	header.createSpan({
		text: `${report.clientCount} clients | ${report.deliverableCount} deliverables`,
		cls: 'bcp-subtitle',
	});

	if (report.truncated && report.truncatedReason) {
		root.createDiv({ cls: 'bcp-banner', text: report.truncatedReason });
	}

	if (report.deliverables.length === 0) {
		root.createDiv({
			cls: 'bcp-empty',
			text: 'No client deliverables matched the active scope. Add client frontmatter or adjust your .base filter.',
		});
		return;
	}

	const kpis = root.createDiv({ cls: 'bcp-kpi-grid' });
	const kpiItems: Array<[string, string]> = [
		['Approval rate', `${report.approvalRatePercent}%`],
		['Awaiting client', String(report.awaitingClientCount)],
		['Overdue', String(report.overdueCount)],
		[
			'Avg turnaround',
			report.averageTurnaroundDays === null ? 'N/A' : `${report.averageTurnaroundDays}d`,
		],
	];
	for (const [label, value] of kpiItems) {
		const card = kpis.createDiv({ cls: 'bcp-kpi-card' });
		card.createDiv({ cls: 'bcp-kpi-label', text: label });
		card.createDiv({ cls: 'bcp-kpi-value', text: value });
	}

	const list = root.createDiv({ cls: 'bcp-deliverable-list' });
	for (const item of report.deliverables) {
		const card = list.createDiv({ cls: 'bcp-deliverable-card' });
		const top = card.createDiv({ cls: 'bcp-card-top' });
		top.createEl('strong', { text: `${item.client}: ${item.title}` });
		top.createSpan({
			cls: `bcp-badge bcp-badge-${badgeClass(item.badge)}`,
			text: item.badge,
		});

		const turnText =
			item.turnaroundDays === null
				? 'Turnaround: N/A'
				: `Turnaround: ${item.turnaroundDays}d (SLA ${item.slaDays}d)`;
		card.createDiv({
			cls: 'bcp-card-meta',
			text: `${item.milestone} | Owner: ${item.owner} | Due: ${item.dueDate || 'TBD'} | ${turnText}`,
		});
	}

	if (report.clients.length > 0) {
		const section = root.createDiv({ cls: 'bcp-client-section' });
		section.createEl('h4', { text: `Client turnaround metrics (${report.clients.length})` });
		for (const c of report.clients) {
			const row = section.createDiv({ cls: 'bcp-client-row' });
			row.createEl('strong', { text: c.client });
			row.createSpan({
				text: `${c.approvedCount}/${c.deliverableCount} approved (${c.approvalRatePercent}%) | SLA: ${c.slaHitRatePercent === null ? 'N/A' : `${c.slaHitRatePercent}%`}`,
			});
		}
	}
}

export class BasesClientPortalModal extends Modal {
	private plugin: BasesClientPortalPlugin;
	private showSlaExport = false;

	constructor(app: App, plugin: BasesClientPortalPlugin) {
		super(app);
		this.plugin = plugin;
	}

	onOpen(): void {
		this.plugin.openModals.add(this);
		void this.render();
	}

	onClose(): void {
		this.plugin.openModals.delete(this);
		this.contentEl.empty();
	}

	private async render(): Promise<void> {
		const { contentEl } = this;
		contentEl.empty();

		const report = await this.plugin.evaluateCurrentVault();
		if (report.truncated && !isPro()) { proNotice(CLIENT_SCALE_PRO_LEAD); }

		const toolbar = contentEl.createDiv({ cls: 'bcp-toolbar' });
		const copyBtn = toolbar.createEl('button', { text: 'Copy Markdown summary' });
		copyBtn.addEventListener('click', () => {
			void this.plugin.copyCurrentPortalMarkdown();
		});

		const slaBtn = toolbar.createEl('button', { text: 'Export SLA CSV (Pro)' });
		slaBtn.addEventListener('click', () => {
			this.showSlaExport = true;
			if (this.showSlaExport && !isPro()) { proNotice(SLA_ANALYTICS_PRO_LEAD); }
			else {
				void this.plugin.exportClientReportToVault();
			}
		});

		const exportBtn = toolbar.createEl('button', { text: 'Export client status report (Pro)' });
		exportBtn.addEventListener('click', () => {
			void this.plugin.exportClientReportToVault();
		});

		const body = contentEl.createDiv();
		renderClientPortal(body, report);
	}
}
