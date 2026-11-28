<script lang="ts">
	import Shell from '#lib/components/Shell.svelte';
	import type { LayoutProps } from './$types';
	let { data, children }: LayoutProps = $props();
</script>

<Shell
	portal="client"
	home="/portal"
	nav={[
		{ href: '/portal', label: 'Dashboard', icon: 'dashboard', exact: true },
		{ href: '/portal/reports', label: 'Reports', icon: 'file' },
		{ href: '/portal/notifications', label: 'Notifications', icon: 'bell', count: data.unread }
	]}
	crumbLabels={{ reports: 'Reports', notifications: 'Notifications', account: 'My Account' }}
	bell={data.bell}
	user={{ name: data.user.name, email: data.user.email, role: data.user.companyName ?? 'Client' }}
	accountHref="/portal/account"
	logoutAction="/logout"
>
	{@render children()}
</Shell>
