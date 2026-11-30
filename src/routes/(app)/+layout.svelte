<script lang="ts">
	import Shell from '#lib/components/Shell.svelte';
	import { roleLabel } from '#lib/services.ts';
	import type { LayoutProps } from './$types';
	let { data, children }: LayoutProps = $props();

	const role = $derived(data.admin.role);
	// The menu shows what each role may use; the server enforces it on every page.
	const nav = $derived(
		role === 'client'
			? [
					{ href: '/dashboard', label: 'Dashboard', icon: 'dashboard', exact: true },
					{ href: '/reports', label: 'Reports', icon: 'file' },
					{ href: '/notifications', label: 'Notifications', icon: 'bell', count: data.unread }
				]
			: role === 'qa'
				? [
						{ href: '/dashboard', label: 'Dashboard', icon: 'dashboard', exact: true },
						{ href: '/reports', label: 'Reports', icon: 'file' }
					]
				: [
						{ href: '/dashboard', label: 'Dashboard', icon: 'dashboard', exact: true },
						{ href: '/enquiries', label: 'Enquiries', icon: 'inbox', count: data.newEnquiries },
						{ href: '/reports', label: 'Reports', icon: 'file' },
						{ href: '/companies', label: 'Client Companies', icon: 'building' },
						{ href: '/users', label: 'Users', icon: 'users' },
						{ href: '/notifications', label: 'Notifications & Emails', icon: 'mail' },
						{ href: '/audit', label: 'Audit Log', icon: 'shield' }
					]
	);
</script>

<Shell
	portal={role === 'client' ? 'client' : 'admin'}
	home="/dashboard"
	base=""
	{nav}
	crumbLabels={{ enquiries: 'Enquiries', reports: 'Reports', new: 'Upload Report', companies: 'Client Companies', users: 'Users', notifications: role === 'client' ? 'Notifications' : 'Notifications & Emails', audit: 'Audit Log', account: 'My Account' }}
	bell={data.bell}
	user={{ name: data.admin.name, email: data.admin.email, role: role === 'client' ? (data.admin.companyName ?? 'Client') : roleLabel(role) }}
	accountHref="/account"
	logoutAction="/logout"
>
	{@render children()}
</Shell>
