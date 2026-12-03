// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vitest';
import { App, type PluginManifest } from 'obsidian';
import BasesClientPortalPlugin from '../src/main';
import { buildClientPortalReport } from '../src/engine';
import { renderClientPortal } from '../src/modal';
import { normalizeSettings } from '../src/settings';
import { MONTHLY_SPONSOR_URL, ONE_TIME_SPONSOR_URL, PRO_UI, SPONSORS } from '../src/pro';

const MANIFEST: PluginManifest = {
	id: 'bases-client-portal',
	name: 'Bases Client Portal',
	version: '1.0.0',
	minAppVersion: '1.13.4',
	description: 'Bases Client Portal',
	author: 'Michael Lip',
	isDesktopOnly: false,
};

describe('BasesClientPortalPlugin', () => {
	it('aligns Pro thresholds and native tier URLs from Day 1', () => {
		expect(SPONSORS.minMonthlyUsd).toBe(9);
		expect(SPONSORS.oneTimeUsd).toBe(29);
		expect(PRO_UI.priceText).toBe('$29 once or $9 a month');
		expect(ONE_TIME_SPONSOR_URL).toContain('tier_id=690565');
		expect(MONTHLY_SPONSOR_URL).toContain('tier_id=690564');
	});

	it('normalizes settings safely', () => {
		const s = normalizeSettings({ scopeFolder: ' Clients ', scopeTag: '#deliverable', defaultSlaDays: 0, exportFolder: '' });
		expect(s.scopeFolder).toBe('Clients');
		expect(s.scopeTag).toBe('deliverable');
		expect(s.defaultSlaDays).toBe(5);
		expect(s.exportFolder).toBe('Client-Reports');
	});

	it('loads and unloads commands and code block processor cleanly', async () => {
		const app = new App();
		const plugin = new BasesClientPortalPlugin(app, MANIFEST);
		const cmdSpy = vi.spyOn(plugin, 'addCommand');
		const cbSpy = vi.spyOn(plugin, 'registerMarkdownCodeBlockProcessor');
		await plugin.onload();
		expect(cmdSpy).toHaveBeenCalled();
		expect(cbSpy).toHaveBeenCalledWith('bases-client-portal', expect.any(Function));
		plugin.onunload();
		expect(plugin.pro).toBeNull();
	});

	it('renders KPI cards, approval badges, and client rows into the DOM', () => {
		const report = buildClientPortalReport({
			notes: [
				{
					path: 'Clients/A.md',
					title: 'Brand Deck',
					properties: { type: 'deliverable', client: 'Northstar', status: 'awaiting-client', due_date: '2026-12-10' },
				},
			],
			referenceDate: '2026-12-03',
		});
		const host = document.createElement('div');
		renderClientPortal(host, report);
		expect(host.querySelectorAll('.bcp-kpi-card').length).toBe(4);
		expect(host.querySelectorAll('.bcp-badge').length).toBe(1);
		expect(host.querySelectorAll('.bcp-client-row').length).toBe(1);
	});

	it('renders empty state cleanly when no deliverables match', () => {
		const report = buildClientPortalReport({ notes: [], referenceDate: '2026-12-03' });
		const host = document.createElement('div');
		renderClientPortal(host, report);
		expect(host.querySelector('.bcp-empty')).not.toBeNull();
	});
});
