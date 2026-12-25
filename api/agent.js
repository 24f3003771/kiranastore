import { limitAI } from '../server/db.js';
import { vercel } from '../server/http.js';
import { handleAgent } from '../server/agent.js';

export const config = { maxDuration: 60 };
export default vercel(limitAI(handleAgent));
