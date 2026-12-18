import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleCommittees } from '../server/handlers.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await handleCommittees(req, res);
}
