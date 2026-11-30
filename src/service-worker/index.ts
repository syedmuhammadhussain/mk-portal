// Service worker: makes the portal installable and lets MK staff upload
// reports without a connection (see src/lib/offline/queue.ts).
import { version } from '$app/env';
import { assets, immutable } from '$app/manifest';
import { self as sw } from '$app/service-worker';
import { SYNC_TAG, syncUploads } from '#lib/offline/queue.ts';

// App code (hashed file names) and files from /static.
const abs = (p: string) => (p.startsWith('/') ? p : '/' + p);
const build: string[] = immutable.map((a) => abs(a.path));
const files: string[] = assets.map((a) => abs(String(a.path)));
const ASSETS = `assets-${version}`;
const PAGES = 'pages-v1';
// Pages kept for offline use (refreshed every time they load online).
const OFFLINE_PAGES = ['/reports/new', '/dashboard'];

sw.addEventListener('install', (event) => {
	event.waitUntil((async () => {
		const c = await caches.open(ASSETS);
		await c.addAll([...build, ...files.filter((f) => f !== '/offline.html')]);
		// The host may redirect /offline.html to /offline; store the final page
		// without the redirect, so it can be shown for a navigation.
		const res = await fetch('/offline.html');
		if (res.ok) await c.put('/offline.html', new Response(await res.blob(), { headers: { 'content-type': 'text/html; charset=utf-8' } }));
		await sw.skipWaiting();
	})());
});

sw.addEventListener('activate', (event) => {
	event.waitUntil((async () => {
		for (const key of await caches.keys()) if (key.startsWith('assets-') && key !== ASSETS) await caches.delete(key);
		await sw.clients.claim();
	})());
});

const isOfflinePage = (path: string) => OFFLINE_PAGES.some((p) => path === p || path === `${p}/__data.json`);

sw.addEventListener('fetch', (event) => {
	const req = event.request;
	if (req.method !== 'GET') return;
	const url = new URL(req.url);
	if (url.origin !== sw.location.origin) return;

	// App code, styles, icons: from the cache first (they are versioned).
	if (build.includes(url.pathname) || files.includes(url.pathname)) {
		event.respondWith(caches.match(req).then((hit) => hit ?? fetch(req)));
		return;
	}

	// Upload page and dashboard: network first, keep a copy for offline.
	if (isOfflinePage(url.pathname)) {
		event.respondWith((async () => {
			try {
				const res = await fetch(req);
				if (res.ok && !res.redirected) (await caches.open(PAGES)).put(url.pathname, res.clone());
				return res;
			} catch {
				return (await caches.match(url.pathname)) ?? (await offlinePage());
			}
		})());
		return;
	}

	// Any other page while offline: a simple page pointing to the upload form.
	if (req.mode === 'navigate') {
		event.respondWith(fetch(req).catch(offlinePage));
	}
});

async function offlinePage() {
	return (await caches.match('/offline.html')) ?? new Response('You are offline.', { status: 503, headers: { 'content-type': 'text/plain' } });
}

// Background Sync (Chrome / Android): send waiting uploads when back online,
// even if the portal is closed. Safari has no Background Sync: the page sends
// them when it opens or the connection returns.
type SyncEvent = ExtendableEvent & { tag: string };
sw.addEventListener('sync', ((event: SyncEvent) => {
	if (event.tag === SYNC_TAG) event.waitUntil(syncUploads().then(() => undefined));
}) as EventListener);

sw.addEventListener('message', (event) => {
	if (event.data === 'sync') event.waitUntil(syncUploads().then(() => undefined));
	// Signed out: forget saved pages (they contain the user's name and company list).
	if (event.data === 'logout') event.waitUntil(caches.delete(PAGES).then(() => undefined));
});

