import type { PageServerLoad, Actions } from './$types';
import { load as staff, actions as staffActions } from './staff.server';
import { load as client } from './client.server';

// One address for every role: MK staff and clients get their own view and data.
// Each loader checks the role itself on the server.
export const load: PageServerLoad = async (event) =>
	event.locals.user?.portal === 'admin'
		? { view: 'staff' as const, ...(await staff(event)) }
		: { view: 'client' as const, ...(await client(event)) };

// Report actions are for MK staff only (each one calls requireAdmin).
export const actions: Actions = staffActions;
