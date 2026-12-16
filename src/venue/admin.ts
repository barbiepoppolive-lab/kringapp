/**
 * Kring admin: kringapp.com/app/admin.html (admins only; checked again on the server by kr8_is_admin()).
 * Admin v3 (7 Dec): three tabs (Review, Numbers, Members), English only. The UI lives in adminV3.ts. The old adminApp.ts / adminV2.ts are no longer loaded.
 */
import '../lib/sentry';   // also installs the stale-chunk guard (lib/chunkGuard.ts) before anything else runs
import { installChunkGuard } from '../lib/chunkGuard';
import { start } from './adminV3';

installChunkGuard();   // stale admin tab after a deploy: reload once (max 1 per 60 s); no-op if already installed
start();
;(window as unknown as { __KR8_BOOTED__?: boolean }).__KR8_BOOTED__ = true   // T-398 boot watchdog
