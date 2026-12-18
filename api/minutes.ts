import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleMinutes } from '../server/handlers.js';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await handleMinutes(req, res);
}
