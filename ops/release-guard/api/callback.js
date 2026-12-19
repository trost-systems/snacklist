import { restrict, callback } from '../lib/http.mjs';
export const GET = restrict(callback, ['GET']);
