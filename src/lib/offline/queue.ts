// Offline upload queue (PWA). Runs in the page and in the service worker.
//
// A report saved while offline is kept in this browser's IndexedDB: the form
// fields and the PDF itself. syncUploads() sends waiting items to
// POST /reports/upload as soon as there is a connection, one at a time.
// Each item has its own id, so a retry never creates a second report.

export type UploadStatus = 'pending' | 'uploading' | 'done' | 'failed' | 'signin';

export interface QueuedUpload {
	id: string;
	createdAt: string;
	fields: Record<string, string>;
	file: Blob;
	fileName: string;
	status: UploadStatus;
	message?: string;
	reportId?: string;
	attempts: number;
}

const DB_NAME = 'mk-portal';
const STORE = 'uploads';
export const SYNC_TAG = 'mk-uploads';
export const CHANNEL = 'mk-uploads';

function open(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const req = indexedDB.open(DB_NAME, 1);
		req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
		req.onsuccess = () => resolve(req.result);
		req.onerror = () => reject(req.error);
	});
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
	const db = await open();
	try {
		return await new Promise<T>((resolve, reject) => {
			const req = fn(db.transaction(STORE, mode).objectStore(STORE));
			req.onsuccess = () => resolve(req.result);
			req.onerror = () => reject(req.error);
		});
	} finally {
		db.close();
	}
}

export const listUploads = async () =>
	(await tx<QueuedUpload[]>('readonly', (s) => s.getAll())).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
const put = (u: QueuedUpload) => tx('readwrite', (s) => s.put(u));
export const removeUpload = (id: string) => tx('readwrite', (s) => s.delete(id));

/** Tell every open page (and the service worker) that the queue changed. */
function announce() {
	try { new BroadcastChannel(CHANNEL).postMessage('changed'); } catch { /* old browsers */ }
}

export async function addUpload(fields: Record<string, string>, file: File): Promise<QueuedUpload> {
	const u: QueuedUpload = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), fields, file, fileName: file.name, status: 'pending', attempts: 0 };
	await put(u);
	announce();
	return u;
}

export async function retryUpload(id: string) {
	const u = (await listUploads()).find((x) => x.id === id);
	if (u) { u.status = 'pending'; u.message = undefined; await put(u); announce(); }
}

export async function clearFinished() {
	for (const u of await listUploads()) if (u.status === 'done') await removeUpload(u.id);
	announce();
}

async function sendOne(u: QueuedUpload): Promise<void> {
	const body = new FormData();
	for (const [k, v] of Object.entries(u.fields)) body.append(k, v);
	body.append('file', new File([u.file], u.fileName, { type: 'application/pdf' }));
	u.status = 'uploading';
	u.attempts++;
	await put(u);
	announce();
	let res: Response;
	try {
		res = await fetch('/reports/upload', { method: 'POST', body, credentials: 'same-origin', headers: { 'x-upload-id': u.id } });
	} catch {
		// No connection (or it dropped): try again later.
		u.status = 'pending';
		await put(u);
		throw new Error('offline');
	}
	const data = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string; message?: string };
	if (res.ok && data.ok) { u.status = 'done'; u.reportId = data.id; u.message = undefined; }
	else if (res.status === 401) { u.status = 'signin'; u.message = data.message ?? 'Sign in again to send this report.'; }
	else if (res.status >= 500) { u.status = 'pending'; u.message = 'The server could not take it just now. It will try again.'; }
	else { u.status = 'failed'; u.message = data.message ?? `Upload refused (${res.status}).`; }
	await put(u);
	announce();
	if (u.status === 'signin') throw new Error('signin');
}

/**
 * Sends every waiting upload. Safe to call often: a lock (where the browser has
 * one) stops the page and the service worker sending the same item at once.
 */
export async function syncUploads(): Promise<{ sent: number; left: number }> {
	const run = async () => {
		let sent = 0;
		for (const u of await listUploads()) {
			if (u.status !== 'pending' && u.status !== 'signin' && u.status !== 'uploading') continue;
			try { await sendOne(u); if ((u.status as UploadStatus) === 'done') sent++; }
			catch { break; } // offline or signed out: stop for now
		}
		const left = (await listUploads()).filter((u) => u.status !== 'done').length;
		return { sent, left };
	};
	const locks = (globalThis.navigator as Navigator | undefined)?.locks;
	return locks ? locks.request('mk-sync', run) : run();
}
