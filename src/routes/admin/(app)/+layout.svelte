<script lang="ts">
	import Shell from '#lib/components/Shell.svelte';
	import { roleLabel } from '#lib/services.ts';
	import type { LayoutProps } from './$types';
	let { data, children }: LayoutProps = $props();
	const qa = $derived(data.admin.role === 'qa');
</script>

<Shell
	portal="admin"
	home="/admin"
	nav={qa
		? [
				{ href: '/admin', label: 'Dashboard', icon: 'dashboard', exact: true },
				{ href: '/admin/reports', label: 'Reports', icon: 'file' }
			]
		: [
				{ href: '/admin', label: 'Dashboard', icon: 'dashboard', exact: true },
				{ href: '/admin/enquiries', label: 'Enquiries', icon: 'inbox', count: data.newEnquiries },
				{ href: '/admin/reports', label: 'Reports', icon: 'file' },
				{ href: '/admin/companies', label: 'Client Companies', icon: 'building' },
				{ href: '/admin/users', label: 'Users', icon: 'users' },
				{ href: '/admin/notifications', label: 'Notifications & Emails', icon: 'mail' },
				{ href: '/admin/audit', label: 'Audit Log', icon: 'shield' }
			]}
	crumbLabels={{ enquiries: 'Enquiries', reports: 'Reports', new: 'Upload Report', companies: 'Client Companies', users: 'Users', notifications: 'Notifications & Emails', audit: 'Audit Log', account: 'My Account' }}
	bell={data.bell}
	user={{ name: data.admin.name, email: data.admin.email, role: roleLabel(data.admin.role) }}
	accountHref="/admin/account"
	logoutAction="/admin/logout"
>
	{@render children()}
</Shell>
