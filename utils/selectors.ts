import type { Locator, Page } from '@playwright/test';

export async function fieldByLabelOrName(
  page: Page,
  opts: {
    label?: RegExp;
    name?: string;
    type?: 'email' | 'password' | 'text';
    placeholder?: RegExp;
  }
): Promise<Locator> {
  const candidates: Locator[] = [];

  if (opts.label) candidates.push(page.getByLabel(opts.label));
  if (opts.name) candidates.push(page.locator(`input[name="${opts.name}"]`));
  if (opts.type) candidates.push(page.locator(`input[type="${opts.type}"]`));
  if (opts.placeholder) candidates.push(page.getByPlaceholder(opts.placeholder));

  for (const loc of candidates) {
    try {
      const n = await loc.count();
      if (n > 0) return loc.first();
    } catch {
      // ignore and try next
    }
  }

  throw new Error(
    `Cannot find field: label=${String(opts.label)} name=${opts.name ?? ''} type=${opts.type ?? ''} placeholder=${String(
      opts.placeholder
    )}`
  );
}
