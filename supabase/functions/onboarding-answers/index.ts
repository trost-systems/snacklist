import { serviceDb } from '../_shared/db.ts';
import { handler } from './handler.ts';

Deno.serve(handler(serviceDb, Deno.env));
