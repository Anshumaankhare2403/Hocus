import type { PlatformAdapter } from '../types.js';
import { genericAdapter } from './generic.js';
import { greenhouseAdapter } from './greenhouse.js';
import { indeedAdapter } from './indeed.js';
import { internshalaAdapter } from './internshala.js';
import { leverAdapter } from './lever.js';
import { linkedinAdapter } from './linkedin.js';
import { naukriAdapter } from './naukri.js';
import { wellfoundAdapter } from './wellfound.js';
import { workdayAdapter } from './workday.js';

export const PLATFORM_ADAPTERS: PlatformAdapter[] = [
  linkedinAdapter,
  indeedAdapter,
  naukriAdapter,
  internshalaAdapter,
  wellfoundAdapter,
  greenhouseAdapter,
  leverAdapter,
  workdayAdapter,
];

export function detectPlatformAdapter(url: string, doc: Document): PlatformAdapter {
  // 1. Prefer explicit hostname/URL matching before DOM heuristics
  const urlChecks: Array<{ pattern: RegExp; adapter: PlatformAdapter }> = [
    { pattern: /linkedin\.com/i, adapter: linkedinAdapter },
    { pattern: /indeed\./i, adapter: indeedAdapter },
    { pattern: /naukri\.com/i, adapter: naukriAdapter },
    { pattern: /internshala\.com/i, adapter: internshalaAdapter },
    { pattern: /wellfound\.com|angel\.co/i, adapter: wellfoundAdapter },
    { pattern: /greenhouse\.io/i, adapter: greenhouseAdapter },
    { pattern: /lever\.co/i, adapter: leverAdapter },
    { pattern: /myworkdayjobs\.com|workday\.com/i, adapter: workdayAdapter },
  ];

  for (const check of urlChecks) {
    if (check.pattern.test(url)) {
      return check.adapter;
    }
  }

  // 2. Fallback to embedded DOM markers (e.g. company career portals embedding Greenhouse/Lever)
  for (const adapter of PLATFORM_ADAPTERS) {
    if (adapter.matches(url, doc)) {
      return adapter;
    }
  }
  return genericAdapter;
}
