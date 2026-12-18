import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleBackup } from '../server/handlers.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await handleBackup(req, res);
}
