<script lang="ts">
	import AccountForms from '#lib/components/AccountForms.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>My Account | MK Textile Service</title></svelte:head>

<PageHeader icon="user" title="My Account" description={data.client ? 'Your details, email notifications and password.' : 'Your details and password.'} />
<AccountForms account={data.account} {form} showNotify={data.client} />
