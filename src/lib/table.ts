// Column definition shared by DataTable and the pages that use it.
export interface Column {
	label: string;
	/** Hide on phones (under 620px). */
	hideSm?: boolean;
	/** Extra class for the header cell, e.g. "num" for right-aligned numbers. */
	class?: string;
	/** Optional fixed width, e.g. "140px". */
	width?: string;
}
