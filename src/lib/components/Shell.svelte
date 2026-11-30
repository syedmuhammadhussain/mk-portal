<script lang="ts">
	import type { Snippet } from 'svelte';
	import { navigating, page } from '$app/state';
	import Icon from './Icon.svelte';
	import { CONTACT, formatDateTime } from '#lib/services.ts';

	type NavItem = { href: string; label: string; icon: string; count?: number; exact?: boolean };
	type BellItem = { href: string; title: string; sub?: string | null; time: string; unread?: boolean };
	let { nav, home, base, crumbLabels, bell, user, accountHref, logoutAction, portal, children }: {
		nav: NavItem[];
		home: string;
		/** Path the breadcrumbs start from ('' for the whole app). */
		base: string;
		crumbLabels: Record<string, string>;
		bell: { count: number; heading: string; empty: string; items: BellItem[]; allHref: string; allLabel: string };
		user: { name: string; email: string; role: string };
		accountHref: string;
		logoutAction: string;
		portal: 'admin' | 'client';
		children: Snippet;
	} = $props();

	let sideOpen = $state(false);
	// Desktop: the sidebar can shrink to an icon rail. Saved per browser.
	let collapsed = $state(false);
	let mobile = $state(false);
	$effect(() => {
		collapsed = document.documentElement.dataset.side === 'collapsed';
		const mq = window.matchMedia('(max-width: 960px)');
		const sync = () => (mobile = mq.matches);
		sync();
		mq.addEventListener('change', sync);
		return () => mq.removeEventListener('change', sync);
	});
	function toggleSide() {
		if (mobile) { sideOpen = !sideOpen; return; }
		collapsed = !collapsed;
		if (collapsed) document.documentElement.dataset.side = 'collapsed';
		else delete document.documentElement.dataset.side;
		try { localStorage.setItem('mk-side', collapsed ? 'collapsed' : 'open'); } catch {}
	}
	let menu = $state<'bell' | 'user' | null>(null);

	// Reveal page sections as they scroll into view (see motion.css). Must match
	// the hiding selector there. New sections (next page, a flash message) are
	// picked up by the MutationObserver.
	const REVEAL = '.main > :not(.kpis, .dash-grid, .grid-2, .grid-3, dialog, script, style), .main > :is(.kpis, .dash-grid, .grid-2, .grid-3) > *';
	let mainEl: HTMLElement;
	$effect(() => {
		const root = document.documentElement;
		root.classList.add('motion-ready');
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) { root.classList.remove('motion'); return; }
		root.classList.add('motion');
		const seen = new WeakSet<Element>();
		const io = new IntersectionObserver((entries) => {
			let n = 0;
			for (const e of entries) {
				if (!e.isIntersecting) continue;
				const el = e.target as HTMLElement;
				el.style.setProperty('--rv-d', `${Math.min(n++, 8) * 80}ms`);
				el.classList.add('rv-in');
				io.unobserve(el);
			}
		}, { rootMargin: '0px 0px -5% 0px' });
		const scan = () => mainEl.querySelectorAll(REVEAL).forEach((el) => { if (!seen.has(el)) { seen.add(el); io.observe(el); } });
		scan();
		const mo = new MutationObserver(scan);
		mo.observe(mainEl, { childList: true, subtree: true });
		return () => { io.disconnect(); mo.disconnect(); };
	});

	const current = (item: NavItem) =>
		item.exact ? page.url.pathname === item.href : page.url.pathname === item.href || page.url.pathname.startsWith(item.href + '/');

	// Breadcrumbs from the URL. Record pages (an id segment) use the page's own
	// `crumb` (report number, enquiry reference, company name).
	const crumbs = $derived.by(() => {
		const out: { label: string; href: string }[] = [{ label: 'Dashboard', href: home }];
		const rest = page.url.pathname.slice(base.length).split('/').filter(Boolean);
		if (rest[0] === 'dashboard') rest.shift();
		let href = base;
		for (const seg of rest) {
			href += '/' + seg;
			out.push({ label: crumbLabels[seg] ?? ((page.data as { crumb?: string }).crumb || 'Details'), href });
		}
		return out;
	});

	const initials = $derived(user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'U');
	const year = new Date().getFullYear();

	$effect(() => { page.url.pathname; sideOpen = false; menu = null; });

	function outside(node: HTMLElement) {
		const click = (e: MouseEvent) => { if (menu && !node.contains(e.target as Node)) menu = null; };
		const key = (e: KeyboardEvent) => {
			if (e.key === 'Escape') { menu = null; sideOpen = false; }
			// Ctrl+B / Cmd+B collapses or expands the sidebar (not while typing).
			const t = e.target as HTMLElement;
			if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b' && !t.closest('input, textarea, select, [contenteditable]')) { e.preventDefault(); toggleSide(); }
		};
		document.addEventListener('click', click);
		document.addEventListener('keydown', key);
		return { destroy() { document.removeEventListener('click', click); document.removeEventListener('keydown', key); } };
	}
</script>

{#if navigating.to}<div class="nav-progress" aria-hidden="true"></div>{/if}
<div class="shell" class:side-open={sideOpen}>
	<nav class="side" id="side-menu" aria-label="Main menu">
		<a class="side-brand" href={home} aria-label="MK Textile Service, dashboard">
			<img class="brand-wide" src="/logo-landscape.png" alt="MK Textile Service" width="1130" height="180" />
			<img class="brand-mark" src="/logo-mark.png" alt="" width="439" height="192" />
		</a>
		<div class="side-nav">
			{#each nav as item, i}
				<a class="nav" style="--i:{i}" href={item.href} aria-current={current(item) ? 'page' : undefined} data-tip={item.count ? `${item.label} (${item.count})` : item.label}>
					<Icon name={item.icon} />
					<span class="nav-label">{item.label}</span>
					{#if item.count}<span class="count">{item.count}</span>{/if}
				</a>
			{/each}
		</div>
	</nav>
	<button class="side-toggle" type="button" onclick={toggleSide} aria-controls="side-menu" aria-expanded={!collapsed}
		aria-label="{collapsed ? 'Expand' : 'Collapse'} menu" title="{collapsed ? 'Expand' : 'Collapse'} menu (Ctrl+B)">
		<Icon name={collapsed ? 'chevronRight' : 'chevronLeft'} size={16} />
	</button>
	<button class="side-scrim" type="button" aria-label="Close menu" tabindex="-1" onclick={() => (sideOpen = false)}></button>

	<div class="main-col">
		<header class="topbar" use:outside>
			<button class="icon-btn menu-btn" type="button" aria-controls="side-menu" aria-label={sideOpen ? 'Close menu' : 'Open menu'} aria-expanded={sideOpen} onclick={toggleSide}><Icon name="menu" size={20} /></button>
			<nav class="crumbs" aria-label="Breadcrumb">
				<ol>
					{#each crumbs as c, i}
						<li>
							{#if i > 0}<span class="sep"><Icon name="chevronRight" size={14} /></span>{/if}
							{#if i === crumbs.length - 1}<span class="crumb" aria-current="page">{#if i === 0}<Icon name="home" size={15} />{/if}{c.label}</span>
							{:else}<a class="crumb" href={c.href}>{#if i === 0}<Icon name="home" size={15} />{/if}{c.label}</a>{/if}
						</li>
					{/each}
				</ol>
			</nav>

			<div class="top-actions">
				<div class="drop">
					<button class="icon-btn" type="button" aria-label="Notifications{bell.count ? `, ${bell.count} new` : ''}" aria-expanded={menu === 'bell'} onclick={() => (menu = menu === 'bell' ? null : 'bell')}>
						<Icon name="bell" size={20} />
						{#if bell.count}<span class="bell-badge">{bell.count > 99 ? '99+' : bell.count}</span>{/if}
					</button>
					{#if menu === 'bell'}
						<div class="drop-panel bell-panel">
							<div class="drop-head"><strong>{bell.heading}</strong>{#if bell.count}<span class="pill">{bell.count} new</span>{/if}</div>
							<ul>
								{#each bell.items as n}
									<li><a href={n.href} class:unread={n.unread}>
										<span class="dot" aria-hidden="true"></span>
										<span class="txt"><b>{n.title}</b>{#if n.sub}<small>{n.sub}</small>{/if}<time>{formatDateTime(n.time)}</time></span>
									</a></li>
								{:else}<li class="drop-empty">{bell.empty}</li>{/each}
							</ul>
							<a class="drop-all" href={bell.allHref}>{bell.allLabel}</a>
						</div>
					{/if}
				</div>

				<div class="drop">
					<button class="user-btn" type="button" aria-expanded={menu === 'user'} aria-label="Account menu" onclick={() => (menu = menu === 'user' ? null : 'user')}>
						<span class="avatar">{initials}</span>
						<span class="user-txt"><b>{user.name}</b><small>{user.role}</small></span>
						<Icon name="chevronDown" size={16} />
					</button>
					{#if menu === 'user'}
						<div class="drop-panel user-panel">
							<div class="user-card">
								<span class="avatar lg">{initials}</span>
								<span class="txt"><b>{user.name}</b><span class="role-pill">{user.role}</span><small>{user.email}</small></span>
							</div>
							<a class="drop-item" href={accountHref}><Icon name="user" /> My Account</a>
							<form method="POST" action={logoutAction} onsubmit={() => navigator.serviceWorker?.controller?.postMessage('logout')}><button class="drop-item danger" type="submit"><Icon name="logout" /> Sign Out</button></form>
						</div>
					{/if}
				</div>
			</div>
		</header>

		<main class="main" bind:this={mainEl}>
			{@render children()}
		</main>

		<footer class="foot">
			<span>© {year} MK Textile Service · Karachi, Pakistan</span>
			<span class="foot-links">
				{#if portal === 'client'}<a href={CONTACT.whatsapp} target="_blank" rel="noopener">WhatsApp Support {CONTACT.whatsappDisplay}</a>{/if}
				<a href={CONTACT.website} target="_blank" rel="noopener">mktextileservice.com</a>
				<a href="{CONTACT.website}/privacy-policy.html" target="_blank" rel="noopener">Privacy Policy</a>
				<a href="{CONTACT.website}/terms.html" target="_blank" rel="noopener">Terms</a>
			</span>
		</footer>
	</div>
</div>
