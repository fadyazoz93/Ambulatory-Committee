import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleArchive } from '../server/handlers.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await handleArchive(req, res);
}
