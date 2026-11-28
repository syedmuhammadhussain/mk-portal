import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Cloudflare Workers. In `vite dev` the D1 database and R2 bucket from
			// wrangler.jsonc are emulated locally through getPlatformProxy.
			adapter: adapter(),
			// The website posts its enquiry form to /api/enquiries from these origins.
			csrf: {
				trustedOrigins: ['http://localhost:4173', 'https://mk-textile.vercel.app', 'https://mktextileservice.com', 'https://www.mktextileservice.com']
			}
		})
	]
});
