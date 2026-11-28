// Server-side pagination: ?page=N (or another param name), fixed page size.
export const PAGE_SIZE = 15;

export interface Paging { page: number; size: number; offset: number }
export interface PageInfo { page: number; size: number; total: number; pages: number; param: string }

export function paging(url: URL, param = 'page', size = PAGE_SIZE): Paging {
	const page = Math.max(1, Math.floor(Number(url.searchParams.get(param))) || 1);
	return { page, size, offset: (page - 1) * size };
}

export const pageInfo = (p: Paging, total: number, param = 'page'): PageInfo =>
	({ page: p.page, size: p.size, total, pages: Math.max(1, Math.ceil(total / p.size)), param });
