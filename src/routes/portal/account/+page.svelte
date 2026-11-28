<script lang="ts">
	import AccountForms from '#lib/components/AccountForms.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Account | MK Textile Service Client Portal</title></svelte:head>

<div class="page-head"><div><h1>Account</h1><p>Your details, email notifications and password.</p></div></div>
<AccountForms account={data.account} {form} />
