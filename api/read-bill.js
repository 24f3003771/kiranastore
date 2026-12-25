import { limitAI } from '../server/db.js';
import { vercel } from '../server/http.js';
import { handle } from '../server/read-bill.js';

export const config = { maxDuration: 60 };
export default vercel(limitAI(handle));
