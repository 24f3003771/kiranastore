import { handleRemind } from '../server/remind.js';

export const config = { maxDuration: 60 };

export default async function (req, res) {
  const out = await handleRemind(req.method, req.body);
  res.status(out.status).json(out.body);
}
