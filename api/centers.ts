import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleCenters } from '../server/handlers.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await handleCenters(req, res);
}
