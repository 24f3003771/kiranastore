import { handleAgent } from '../server/agent.js';

export const config = { maxDuration: 60 };

export default async function (req, res) {
  const out = await handleAgent(req.method, req.body);
  res.status(out.status).json(out.body);
}
