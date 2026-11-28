// Minimal typing for the Workers runtime module; the bindings are typed in src/lib/server/env.ts.
declare module 'cloudflare:workers' {
	export const env: unknown;
}
