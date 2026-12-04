import { Modal, Notice, Plugin, normalizePath } from 'obsidian';
import type { SponsorsManager } from './license/index';
import { WHAT_PRO_TITLE, createGitHubSponsors } from './license/github-obsidian';
import { setupHello, type HelloController } from './hello/index';
import {
	buildClientPortalReport,
	type ClientPortalReport,
	type DeliverableSourceNote,
} from './engine';
import { BasesClientPortalModal, renderClientPortal } from './modal';
import {
	bindPro,
	bindWhatPro,
	CLIENT_REPORT_PRO_LEAD,
	isPro,
	openUpgradePage,
	proNotice,
	resetPro,
	SPONSORS,
	UPGRADE_COMMAND_ID,
	UPGRADE_COMMAND_NAME,
} from './pro';
import {
	BasesClientPortalSettingTab,
	DEFAULT_SETTINGS,
	normalizeSettings,
	type BasesClientPortalSettings,
} from './settings';
import { openWhatPro } from './what-pro';
import whatsNew from './whats-new.json';

const PRO_TICK_MS = 60 * 60 * 1000;

export default class BasesClientPortalPlugin extends Plugin {
	settings: BasesClientPortalSettings = { ...DEFAULT_SETTINGS };
	pro: SponsorsManager | null = null;
	hello: HelloController | null = null;
	private settingTab: BasesClientPortalSettingTab | null = null;
	readonly openModals = new Set<Modal>();

	async onload(): Promise<void> {
		this.hello = setupHello(this, whatsNew);
		await this.loadSettings();

		const pro = createGitHubSponsors(this.app, this.manifest.id, SPONSORS, this);
		pro.init();
		this.pro = pro;
		bindPro(pro);
		bindWhatPro(() => this.openWhatPro());
		this.register(
			pro.onChange(() => {
				this.settingTab?.update();
			}),
		);

		this.settingTab = new BasesClientPortalSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);

		this.addRibbonIcon('clipboard-check', 'Open client deliverable portal', () => {
			this.openPortalModal();
		});

		this.addCommand({
			id: 'open-client-portal',
			name: 'Open client deliverable portal',
			callback: () => {
				this.openPortalModal();
			},
		});

		this.addCommand({
			id: 'copy-client-summary',
			name: 'Copy client deliverable Markdown summary',
			callback: () => {
				void this.copyCurrentPortalMarkdown();
			},
		});

		this.addCommand({
			id: 'export-client-status-report',
			name: 'Export client-ready status report Markdown and CSV to vault',
			callback: () => {
				void this.exportClientReportToVault();
			},
		});

		this.addCommand({
			id: UPGRADE_COMMAND_ID,
			name: UPGRADE_COMMAND_NAME,
			callback: () => {
				openUpgradePage('command');
			},
		});

		this.addCommand({
			id: 'what-pro-adds',
			name: WHAT_PRO_TITLE,
			callback: () => {
				this.openWhatPro();
			},
		});

		this.registerMarkdownCodeBlockProcessor('bases-client-portal', async (source, el) => {
			const report = await this.evaluateCurrentVault(source.trim() || undefined);
			renderClientPortal(el, report);
		});

		this.registerInterval(
			window.setInterval(() => {
				void this.pro?.refresh();
			}, PRO_TICK_MS),
		);
	}

	onunload(): void {
		for (const modal of [...this.openModals]) {
			modal.close();
		}
		this.openModals.clear();
		resetPro();
		this.pro = null;
		this.hello = null;
		this.settingTab = null;
	}

	openWhatPro(): void {
		const modal = openWhatPro(this.app, this.pro, this.manifest.id, this.manifest.name);
		this.openModals.add(modal);
	}

	openPortalModal(): void {
		const modal = new BasesClientPortalModal(this.app, this);
		modal.open();
	}

	async collectDeliverableNotes(): Promise<DeliverableSourceNote[]> {
		const files = this.app.vault.getMarkdownFiles();
		const notes: DeliverableSourceNote[] = [];
		for (const file of files) {
			const cache = this.app.metadataCache.getFileCache(file);
			const fm = (cache?.frontmatter ?? {}) as Record<string, unknown>;
			const fmTags = Array.isArray(fm.tags)
				? fm.tags.map((t) => String(t).replace(/^#/, ''))
				: typeof fm.tags === 'string'
					? [fm.tags.replace(/^#/, '')]
					: [];
			const inlineTags = (cache?.tags ?? []).map((t) => t.tag.replace(/^#/, ''));
			const body = await this.app.vault.cachedRead(file);
			const folder = file.path.includes('/')
				? file.path.slice(0, file.path.lastIndexOf('/'))
				: '';

			notes.push({
				path: file.path,
				title: file.basename,
				folder,
				tags: [...new Set([...fmTags, ...inlineTags])],
				properties: fm,
				body,
			});
		}
		return notes;
	}

	async evaluateCurrentVault(baseYaml?: string): Promise<ClientPortalReport> {
		const notes = await this.collectDeliverableNotes();
		return buildClientPortalReport({
			notes,
			baseYaml,
			scopeFolder: this.settings.scopeFolder,
			scopeTag: this.settings.scopeTag,
			clientFilter: this.settings.defaultClient,
			defaultSlaDays: this.settings.defaultSlaDays,
			referenceDate: new Date().toISOString().slice(0, 10),
			isPro: isPro(),
		});
	}

	async copyCurrentPortalMarkdown(): Promise<void> {
		const report = await this.evaluateCurrentVault();
		await navigator.clipboard.writeText(report.summaryMarkdown);
		new Notice(`Copied client portal summary for ${report.deliverableCount} deliverables.`);
	}

	async exportClientReportToVault(): Promise<void> {
		if (!isPro()) { proNotice(CLIENT_REPORT_PRO_LEAD); return; }
		const report = await this.evaluateCurrentVault();
		const folder = normalizePath(this.settings.exportFolder || DEFAULT_SETTINGS.exportFolder);
		const adapter = this.app.vault.adapter;
		if (!(await adapter.exists(folder))) {
			await this.app.vault.createFolder(folder);
		}
		const stamp = new Date().toISOString().slice(0, 10);
		await adapter.write(normalizePath(`${folder}/client-status-report-${stamp}.md`), report.clientReportMarkdown);
		await adapter.write(normalizePath(`${folder}/client-deliverables-${stamp}.csv`), report.deliverablesCsv);
		await adapter.write(normalizePath(`${folder}/client-sla-metrics-${stamp}.csv`), report.slaCsv);
		new Notice(`Exported client status report Markdown and CSV files to ${folder}.`);
	}

	async loadSettings(): Promise<void> {
		const loaded = (await this.loadData()) as Partial<BasesClientPortalSettings> | null;
		this.settings = normalizeSettings(loaded);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}

export const NOTEMODS_TIER2_META = { cutoff: '2026-12-04T00:00:00Z', oneTimeTier: 690565, monthlyTier: 690564, oneTimeUsd: 29, monthlyUsd: 9 };
