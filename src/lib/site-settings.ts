import { eq } from 'drizzle-orm';
import { ensureDatabaseTables } from '../db/bootstrap.ts';
import { db } from '../db/index.ts';
import { siteSettings } from '../db/schema.ts';
import {
  DEFAULT_SITE_SETTINGS,
  renderEmailTemplate,
  type SiteSettingsValues,
} from './site-settings-defaults.ts';

export {
  DEFAULT_SITE_SETTINGS,
  renderEmailTemplate,
  type SiteSettingsValues,
};

export async function getOrCreateSiteSettings() {
  await ensureDatabaseTables();
  const [existing] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, 'default'));

  if (existing) {
    return existing;
  }

  const [created] = await db
    .insert(siteSettings)
    .values({
      key: 'default',
      ...DEFAULT_SITE_SETTINGS,
    })
    .onConflictDoNothing()
    .returning();

  if (created) {
    return created;
  }

  const [fallback] = await db
    .select()
    .from(siteSettings)
    .where(eq(siteSettings.key, 'default'));

  return fallback;
}
