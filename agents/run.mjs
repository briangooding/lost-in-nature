// Orchestrator: scanner and competitor analyst work independently, the designer builds on both,
// and the manager closes the loop. A failure in one agent never stops the others.
import { runScanner } from './scanner.mjs';
import { runCompetitor } from './competitor.mjs';
import { runDesigner } from './designer.mjs';
import { runManager } from './manager.mjs';
import { log } from './lib.mjs';

const safe = async (name, fn) => { try { await fn(); } catch (e) { log(name, `FAILED: ${e.stack || e}`); } };
await Promise.all([safe('scanner', runScanner), safe('competitor', runCompetitor)]);
await safe('designer', runDesigner);
await safe('manager', runManager);
