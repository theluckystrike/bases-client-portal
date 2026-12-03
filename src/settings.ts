import { PluginSettingTab, type App, type Setting, type SettingDefinitionItem } from 'obsidian';
import { helloSettingItems } from './hello/settings';
import {
	proNoticeKind,
	renderProValueCard,
	sponsorsSettingItemsWithWhatPro,
} from './license/github-obsidian';
import { DEFAULT_SLA_DAYS } from './engine';
import type BasesClientPortalPlugin from './main';
import { PLUGIN_ID, PRO_UI } from './pro';

export interface BasesClientPortalSettings {
	scopeFolder: string;
	scopeTag: string;
	defaultClient: string;
	defaultSlaDays: number;
	exportFolder: string;
}

export const DEFAULT_SETTINGS: BasesClientPortalSettings = {
	scopeFolder: '',
	scopeTag: '',
	defaultClient: '',
	defaultSlaDays: DEFAULT_SLA_DAYS,
	exportFolder: 'Client-Reports',
};

export function normalizeSettings(
	raw: Partial<BasesClientPortalSettings> | null | undefined,
): BasesClientPortalSettings {
	const parsedSla = Number(raw?.defaultSlaDays);
	return {
		scopeFolder: typeof raw?.scopeFolder === 'string' ? raw.scopeFolder.trim() : '',
		scopeTag: typeof raw?.scopeTag === 'string' ? raw.scopeTag.trim().replace(/^#/, '') : '',
		defaultClient: typeof raw?.defaultClient === 'string' ? raw.defaultClient.trim() : '',
		defaultSlaDays:
			Number.isFinite(parsedSla) && parsedSla >= 1
				? Math.round(parsedSla)
				: DEFAULT_SETTINGS.defaultSlaDays,
		exportFolder:
			typeof raw?.exportFolder === 'string' && raw.exportFolder.trim()
				? raw.exportFolder.trim()
				: DEFAULT_SETTINGS.exportFolder,
	};
}

export class BasesClientPortalSettingTab extends PluginSettingTab {
	private plugin: BasesClientPortalPlugin;

	constructor(app: App, plugin: BasesClientPortalPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			...(this.plugin.hello ? helloSettingItems(this.plugin.hello) : []),
			{
				name: 'Client portal defaults',
				items: [
					{
						name: 'Scope folder',
						desc: 'Optional folder path to scan when no .base snippet is supplied.',
						control: { type: 'text', key: 'scopeFolder', placeholder: 'Clients' },
					},
					{
						name: 'Scope tag',
						desc: 'Optional tag filter without the leading hash.',
						control: { type: 'text', key: 'scopeTag', placeholder: 'deliverable' },
					},
					{
						name: 'Default client',
						desc: 'Optional client name to filter by default.',
						control: { type: 'text', key: 'defaultClient', placeholder: 'Northstar Labs' },
					},
					{
						name: 'Default turnaround SLA (days)',
						desc: 'Target client approval turnaround in days when a note omits sla_days.',
						control: { type: 'text', key: 'defaultSlaDays', placeholder: '5' },
					},
					{
						name: 'Export folder',
						desc: 'Vault folder where Pro writes client-ready status reports and RFC-4180 CSV files.',
						control: { type: 'text', key: 'exportFolder', placeholder: 'Client-Reports' },
					},
				],
			},
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: PLUGIN_ID,
						surface: 'settings',
						detail: PRO_UI.proSummary,
					});
				},
			},
			...(this.plugin.pro
				? sponsorsSettingItemsWithWhatPro(this.plugin.pro, PRO_UI, () => this.plugin.openWhatPro())
				: []),
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const next: Record<string, unknown> = { ...this.plugin.settings, [key]: value };
		this.plugin.settings = normalizeSettings(next);
		await this.plugin.saveSettings();
	}
}
