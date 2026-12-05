<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '$app/forms';
	import DataTable from '#lib/components/DataTable.svelte';
	import Dialog from '#lib/components/Dialog.svelte';
	import Flash from '#lib/components/Flash.svelte';
	import LinkCopy from '#lib/components/LinkCopy.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import ReportTable from '#lib/components/ReportTable.svelte';
	import { formatDateTime, titleCase } from '#lib/services.ts';
	import type { Column } from '#lib/table.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const c = $derived(data.company);
	const keep = () => async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => update({ reset: false });

	let adding = $state(false);
	let saving = $state(false);
	$effect(() => { if (form?.userError) adding = true; });
	const addUser: SubmitFunction = () => {
		saving = true;
		return async ({ result, update }) => {
			saving = false;
			if (result.type === 'success') adding = false;
			await update();
		};
	};

	const userCols: Column[] = [{ label: 'User' }, { label: 'Status' }, { label: 'Last Sign-in', hideSm: true }];
	const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
</script>

<svelte:head><title>{c.name} | MK Textile Service</title></svelte:head>

<PageHeader icon="building" title={c.name} description={[c.country, c.contact_email].filter(Boolean).join(' · ') || 'Client company'}>
	{#snippet actions()}
		<span class="badge badge-{c.status} badge-lg">{titleCase(c.status)}</span>
		<a class="btn btn-primary" href="/reports/new?company={c.id}"><Icon name="upload" /> Upload Report</a>
		<form method="POST" action="?/status" use:enhance onsubmit={(e) => { if (c.status === 'active' && !confirm('Archive this company? Its users will be signed out and lose access.')) e.preventDefault(); }}>
			<input type="hidden" name="status" value={c.status === 'active' ? 'archived' : 'active'} />
			<button class="btn {c.status === 'active' ? 'btn-danger' : 'btn-outline'}" type="submit">{c.status === 'active' ? 'Archive Company' : 'Restore Company'}</button>
		</form>
	{/snippet}
</PageHeader>

<Flash ok={form?.saved ? 'Company details saved.' : form?.userMsg ?? null} error={form?.error ?? form?.userMailError} />
{#if form?.link}<LinkCopy link={form.link} />{/if}

<div class="split">
	<section class="card">
		<div class="card-head"><h2>Company Details</h2></div>
		<form method="POST" action="?/update" use:enhance={keep}>
			<div class="field"><label for="name">Company Name</label><input id="name" name="name" type="text" required value={c.name} /></div>
			<div class="grid-2">
				<div class="field"><label for="country">Country</label><input id="country" name="country" type="text" value={c.country ?? ''} /></div>
				<div class="field"><label for="contact">Contact Email</label><input id="contact" name="contact_email" type="email" value={c.contact_email ?? ''} /></div>
			</div>
			<div class="field"><label for="notes">Internal Notes</label><textarea id="notes" name="notes">{c.notes ?? ''}</textarea></div>
			<button class="btn btn-outline" type="submit">Save Details</button>
		</form>
	</section>

	<DataTable title="Users" rows={data.users} columns={userCols} empty="No users yet. Add the first one." emptyIcon="users">
		{#snippet actions()}
			<button class="btn btn-primary btn-sm" type="button" disabled={c.status !== 'active'} onclick={() => (adding = true)}><Icon name="userPlus" size={16} /> Add User</button>
		{/snippet}
		{#snippet row(u)}
			<td>
				<div class="cell-user">
					<span class="avatar sm">{initials(u.name)}</span>
					<span><a class="cell-link" href="/users?q={encodeURIComponent(u.email)}">{u.name}</a><small>{u.email}</small></span>
				</div>
			</td>
			<td><span class="badge badge-{u.invited ? 'invited' : u.status}">{titleCase(u.invited ? 'invited' : u.status)}</span></td>
			<td class="hide-sm nowrap small">{formatDateTime(u.last_login_at)}</td>
		{/snippet}
	</DataTable>
</div>

<ReportTable title="Reports" rows={data.reports} base="/reports" admin>
	{#snippet actions()}<a class="btn btn-outline btn-sm" href="/reports?company={c.id}">Open in Reports</a>{/snippet}
</ReportTable>

<p class="back-link"><a href="/companies"><Icon name="chevronLeft" size={16} /> All companies</a></p>

<Dialog bind:open={adding} icon="userPlus" title="Add User to {c.name}" description="An invitation to set a password is emailed to the new user.">
	{#if form?.userError}<p class="alert alert-error">{form.userError}</p>{/if}
	<form method="POST" action="?/addUser" use:enhance={addUser}>
		<div class="field"><label for="uname">Full Name</label><input id="uname" name="name" type="text" required autocomplete="off" value={form && 'uname' in form ? (form.uname ?? '') : ''} /></div>
		<div class="field"><label for="uemail">Email Address</label><input id="uemail" name="email" type="email" required autocomplete="off" value={form && 'uemail' in form ? (form.uemail ?? '') : ''} /></div>
		<div class="dlg-foot">
			<button class="btn btn-outline" type="button" onclick={() => (adding = false)}>Cancel</button>
			<button class="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Adding…' : 'Add User'}</button>
		</div>
	</form>
</Dialog>
