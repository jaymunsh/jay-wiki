import { describe, expect, it } from 'vitest';

import { GET } from './route';

describe('blog robots.txt', () => {
  it('lets crawlers in so they can read noindex, and lists no sitemap', async () => {
    const body = await GET().text();
    expect(body).toContain('Allow: /');
    expect(body).not.toMatch(/Disallow/i);
    expect(body).not.toMatch(/Sitemap/i);
  });
});
