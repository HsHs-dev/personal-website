// Every /api/guestbook/... request: see server/guestbook.ts.
import { handle, type Env } from '../../../server/guestbook';

export const onRequest: PagesFunction<Env> = ({ request, env }) => handle(request, env);
