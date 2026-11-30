<script lang="ts">
	import { enhance } from '$app/forms';
	import DataTable from '#lib/components/DataTable.svelte';
	import Dialog from '#lib/components/Dialog.svelte';
	import FilterBar from '#lib/components/FilterBar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { titleCase } from '#lib/services.ts';
	import type { Column } from '#lib/table.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// ?new=Name (from an enquiry) opens the dialog with the name filled in.
	let adding = $state(false);
	let saving = $state(false);
	$effect(() => { if (data.prefill || form?.error) adding = true; });

	const columns: Column[] = [
		{ label: 'Company' },
		{ label: 'Country', hideSm: true },
		{ label: 'Active Users', class: 'num' },
		{ label: 'Published Reports', class: 'num' },
		{ label: 'Status' }
	];
</script>

<svelte:head><title>Client Companies | MK Textile Service</title></svelte:head>

<PageHeader icon="building" title="Client Companies" description="Each company sees only its own published reports. Add users to a company to give them access.">
	{#snippet actions()}
		<button class="btn btn-primary" type="button" onclick={() => (adding = true)}><Icon name="plus" /> Add Company</button>
	{/snippet}
</PageHeader>

<DataTable rows={data.companies} {columns} pageInfo={data.pageInfo} noun="companies" empty="No companies yet." emptyIcon="building" filtered={!!(data.q || data.status)}>
	{#snippet toolbar()}
		<FilterBar q={data.q} placeholder="Search company, country or contact email">
			<label class="fbar-field"><span class="fbar-label">Status</span>
				<select name="status" value={data.status}>
				<option value="">All Statuses</option>
				<option value="active">Active</option>
				<option value="archived">Archived</option>
			</select>
			</label>
		</FilterBar>
	{/snippet}
	{#snippet row(c)}
		<td>
			<div class="cell-user">
				<span class="avatar sm sq"><Icon name="building" size={16} /></span>
				<span><a class="cell-link" href="/companies/{c.id}">{c.name}</a>{#if c.contact_email}<small>{c.contact_email}</small>{/if}</span>
			</div>
		</td>
		<td class="hide-sm">{c.country ?? '—'}</td>
		<td class="num">{c.users}</td>
		<td class="num">{c.reports}</td>
		<td><span class="badge badge-{c.status}">{titleCase(c.status)}</span></td>
	{/snippet}
</DataTable>

<Dialog bind:open={adding} icon="building" title="Add Company" description="You can add users and upload reports for it next.">
	{#if form?.error}<p class="alert alert-error">{form.error}</p>{/if}
	<form method="POST" action="?/create" use:enhance={() => { saving = true; return async ({ update }) => { saving = false; await update(); }; }}>
		<div class="field"><label for="name">Company Name</label><input id="name" name="name" type="text" required autocomplete="off" value={form?.name ?? data.prefill} /></div>
		<div class="grid-2">
			<div class="field"><label for="country">Country</label><input id="country" name="country" type="text" value={form?.country ?? ''} /></div>
			<div class="field"><label for="contact">Contact Email</label><input id="contact" name="contact_email" type="email" value={form?.contact ?? ''} /></div>
		</div>
		<div class="dlg-foot">
			<button class="btn btn-outline" type="button" onclick={() => (adding = false)}>Cancel</button>
			<button class="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Adding…' : 'Add Company'}</button>
		</div>
	</form>
</Dialog>
