import { handle } from '../server/read-bill.js';

export const config = { maxDuration: 60 };

export default async function (req, res) {
  const out = await handle(req.method, req.body);
  res.status(out.status).json(out.body);
}
