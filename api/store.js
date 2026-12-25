import { vercel } from '../server/http.js';
import { handleStore } from '../server/store.js';

export const config = { maxDuration: 60 };
export default vercel(handleStore);
