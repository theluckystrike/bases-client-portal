# Bases Client Portal

Bases Client Portal reads your Obsidian Bases `.base` files and deliverable frontmatter to render a client deliverable and milestone tracker with approval status badges, turnaround SLA metrics, and per-client rollups inside your vault. Everything runs locally on your Markdown notes with zero cloud sync and zero telemetry.

<img src="https://raw.githubusercontent.com/theluckystrike/bases-client-portal/HEAD/docs/bases-client-portal.gif" alt="Bases Client Portal cycling through approval status badges, turnaround SLA metrics, and Pro client status report exports" width="720">

## Features

### Approval status badges and Bases deliverable views

<img src="https://raw.githubusercontent.com/theluckystrike/bases-client-portal/HEAD/docs/portal-approval-badges.png" alt="Bases Client Portal overview showing Approved, Awaiting Client, Changes Requested, and Overdue badges" width="720">

Client work gets messy when deliverable approvals live in email threads while project notes sit in Obsidian. Before a weekly call, you end up scrambling to figure out which drafts are waiting on stakeholder sign-off and which ones slipped past due.

Bases Client Portal scans the Markdown deliverable notes you already keep in Obsidian. Scope any view with a standard `.base` YAML snippet (`file.inFolder`, `file.hasTag`, `client ==`, `status ==`) or use your plugin default folder and tag settings. Each deliverable displays a clear approval status badge (`Approved`, `Delivered`, `Awaiting Client`, `Changes Requested`, `Overdue`, `In Progress`, or `Draft`) sorted so overdue items and revision requests rise straight to the top.

### Turnaround metrics and SLA compliance per client

<img src="https://raw.githubusercontent.com/theluckystrike/bases-client-portal/HEAD/docs/portal-turnaround-sla.png" alt="Bases Client Portal per-client approval rate, average turnaround days, and SLA compliance rollups" width="720">

Delivery delays don't always start on your side of the desk. When a client sits on a review link for twelve days, your entire milestone schedule shifts unless you measure turnaround clearly.

The engine compares `submitted_date` and `approved_date` (or the current date while a deliverable waits on client review) against `sla_days` to calculate turnaround days and SLA compliance automatically. Per-client rollups show total deliverables, approval rate, open client review counts, average turnaround days, and SLA hit rate without building spreadsheet formulas by hand.

### Pro client-ready status report Markdown and CSV export

<img src="https://raw.githubusercontent.com/theluckystrike/bases-client-portal/HEAD/docs/portal-pro-status-report.png" alt="Bases Client Portal Pro client-ready status report Markdown briefing and RFC-4180 CSV export" width="720">

Agencies and independent consultants outgrow five active retainers quickly. Rewriting internal notes into polished Friday status updates for ten different accounts burns hours every week.

NoteMods Pro raises the tracking cap to 150 clients and 2,000 deliverables across your vault. One command writes a clean client-ready status report Markdown briefing (pulling only external `client_summary` notes), an RFC-4180 deliverables CSV, and an RFC-4180 client turnaround SLA CSV straight into your configured vault export folder.

## Install

Install Bases Client Portal directly in Obsidian through BRAT or a manual GitHub release download.

1. Open Settings, go to Community plugins, and install BRAT if you don't already have it.
2. Open BRAT settings, select Add Beta plugin, and enter `theluckystrike/bases-client-portal`.
3. Enable Bases Client Portal under Community plugins and run `Open client deliverable portal` from the command palette.

## Usage

Add YAML frontmatter to each deliverable note with client, milestone, status, and review dates.

```yaml
---
type: deliverable
client: Northstar Labs
milestone: Phase 2
owner: Marcus
status: awaiting-client
due_date: 2026-12-10
submitted_date: 2026-11-30
sla_days: 5
client_summary: Staging link shared for stakeholder sign-off.
---
- [x] Complete responsive layout QA
- [ ] Collect final stakeholder sign-off
```

Embed a live client portal inside any account hub note with a `bases-client-portal` code block. Paste a `.base` YAML snippet inside the block to restrict the view by folder, tag, client, or approval status.

```bases-client-portal
views:
  - type: table
    name: Northstar Q4 Deliverables
    filters:
      and:
        - file.inFolder("Clients/Northstar")
        - file.hasTag("deliverable")
        - client == "Northstar Labs"
```

## Settings

Open Settings and select Bases Client Portal to set your vault defaults. Scope folder and Scope tag control which notes the plugin scans when no `.base` snippet is supplied. Default client focuses the modal on a single account automatically.

Default turnaround SLA sets the target approval window in days when a deliverable note omits `sla_days`. Export folder controls where NoteMods Pro writes dated client-ready status reports and RFC-4180 CSV tables.

## FAQ

### Does Bases Client Portal modify my deliverable notes

No. Reading frontmatter properties, classifying approval badges, and computing turnaround metrics are strictly read-only. The plugin only creates new files inside your configured export folder when you run the Pro status report export command.

### How does the client-ready report avoid leaking internal notes

The Pro status report pulls only structured metadata and the optional `client_summary` frontmatter field instead of raw note bodies. Your internal checklists and scratchpad notes stay private in your vault.

### How are turnaround days calculated when a deliverable is still awaiting approval

If `submitted_date` is set and `approved_date` is empty while the status is `awaiting-client`, the engine counts elapsed days from `submitted_date` to the current date so stale client reviews show up in your SLA metrics right away.

## NoteMods Pro

The free MIT core handles approval status badges, overdue detection, turnaround metrics, per-client rollups, embedded `.base` views, and clipboard Markdown summaries for up to 5 clients and 20 deliverables with no account required. NoteMods Pro raises the limit to 150 clients and 2,000 deliverables and writes client-ready status report Markdown and RFC-4180 CSV files into your vault.

NoteMods Pro costs $29 once (Tier 2, next $49, final $79) or $9 a month, and one sponsorship activates Pro across every NoteMods plugin.

- [Sponsor $29 once on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565) for lifetime Tier 2 Pro access.
- [Sponsor $9 a month on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564) for monthly Pro access.

## Payment, account and network

The core features are free. Pro features need a GitHub Sponsors sponsorship of theluckystrike: $9 a month or more, or $29 once. A total payment of $29 meets the payment requirement for Pro without further payment. Sign-in and the checks below still apply. Your notes stay readable and editable with or without Pro.

[One payment turns on Pro in every NoteMods plugin](https://notemods.com/pro/).

GitHub handles the payment. Sponsor at https://notemods.com/pro/go?p=bases-client-portal&s=readme. You need no account for the free features. Pro needs the GitHub account that sponsors.

Until you select "Sign in with GitHub" in the settings, Bases Client Portal makes no network requests. Sign in uses the GitHub device flow. Bases Client Portal sends its public client ID and the scope `read:user` to `https://github.com/login/device/code` and shows you a code. While you enter the code at https://github.com/login/device, it asks `https://github.com/login/oauth/access_token` every few seconds to check the sign-in status. The scope permits profile reads only. GitHub needs this access to show the sponsorship tier. It grants no repository scope and no write access.

After sign in, Bases Client Portal sends one query to `https://api.github.com/graphql`. It checks if the signed-in account sponsors theluckystrike. It asks for the tier and the total payment to theluckystrike. The plugin reuses a successful check for 7 days. Failed checks can retry after 6 hours. Select Refresh to request an earlier check. It sends no note content, file names or other vault data, and it has no telemetry.

After a successful check, Pro can work offline for up to 14 days. Sign out or a negative sponsorship answer turns Pro off. The plugin stores the GitHub token through the secret storage API of Obsidian. It does not put the token in its saved settings or its local sponsorship data. The local storage of this device keeps your GitHub login, the tier and the time of the last check. Sign out clears the token. You can also revoke the access in your GitHub settings, under Applications.

## Support

Report bugs or request portal features on the [Bases Client Portal GitHub repository](https://github.com/theluckystrike/bases-client-portal/issues). You can also browse the [NoteMods documentation](https://notemods.com/docs/bases-client-portal/) and starter vault templates at [notemods.com](https://notemods.com/starter-vault/).
