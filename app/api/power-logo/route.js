import { readFile } from 'node:fs/promises';
import path from 'node:path';

export async function GET() {
  const dashboard = await readFile(path.join(process.cwd(), 'Dashboard OEE New.html'), 'utf8');
  const logo = dashboard.match(/<img\s+id="power-brand-logo"[^>]*\ssrc="data:image\/png;base64,([^"]+)"/);

  if (!logo) {
    return new Response('POWER logo not found', { status: 500 });
  }

  return new Response(Buffer.from(logo[1], 'base64'), {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}