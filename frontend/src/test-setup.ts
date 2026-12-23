// Unit tests render pages in every language without the app's routes, so nothing awaits a dictionary there
// (app.config.ts, langReady): load them all once before the tests.
import { vi } from 'vitest';
import { loadDict } from './app/core/i18n/i18n';
import { SUPPORTED_LANGS } from './app/core/i18n/langs';

await Promise.all(SUPPORTED_LANGS.map(loadDict));

// the big page specs pass 5 s when the computer is busy (another suite or a build beside them)
vi.setConfig({ testTimeout: 20_000 });
