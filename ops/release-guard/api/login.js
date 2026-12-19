import { restrict, login } from '../lib/http.mjs';
export const GET = restrict(login, ['GET']);
