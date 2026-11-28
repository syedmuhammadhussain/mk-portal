<script lang="ts">
	import AccountForms from '#lib/components/AccountForms.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>My Account | MK Admin Portal</title></svelte:head>

<div class="page-head"><div><h1>My account</h1></div></div>
<AccountForms account={data.account} {form} showNotify={false} />
