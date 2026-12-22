// POST /api/contact: a postcard from the contact page. See server/contact.ts.
import { handleContact } from '../../server/contact';
import type { Env } from '../../server/visitor';

export const onRequest: PagesFunction<Env> = ({ request, env }) => handleContact(request, env);
