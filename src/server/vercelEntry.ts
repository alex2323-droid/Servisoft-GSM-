import type { Request, Response } from 'express';
import { createApiApp } from './createApiApp.ts';

const app = createApiApp(process.cwd());

export default function handler(req: Request, res: Response) {
  return app(req, res);
}
