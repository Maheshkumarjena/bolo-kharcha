import { describe, it, expect } from 'vitest';
import { checkRateLimit } from '../src/lib/rate-limit';
import fs from 'fs';
import path from 'path';

describe('Phase 6 - Settings, Rate Limiter & PWA Verification', () => {
  it('should enforce rate limits correctly', () => {
    const userId = 'test-user-123';
    const limit = 5;

    for (let i = 0; i < limit; i++) {
      const res = checkRateLimit(userId, limit, 60000);
      expect(res.success).toBe(true);
    }

    // Next request exceeds limit
    const blockedRes = checkRateLimit(userId, limit, 60000);
    expect(blockedRes.success).toBe(false);
    expect(blockedRes.remaining).toBe(0);
  });

  it('should have a valid PWA manifest.json', () => {
    const manifestPath = path.join(process.cwd(), 'public', 'manifest.json');
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
    expect(manifest.name).toContain('Bolo-Kharcha');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color).toBe('#22c55e');
  });

  it('should define persistent production voice quota controls', () => {
    const migrationPath = path.join(process.cwd(), 'supabase', 'migrations', '20261008000000_voice_usage_limits.sql');
    expect(fs.existsSync(migrationPath)).toBe(true);

    const sql = fs.readFileSync(migrationPath, 'utf-8');
    expect(sql).toContain('create table if not exists public.voice_usage_events');
    expect(sql).toContain('create or replace function public.check_and_record_voice_usage');
    expect(sql).toContain('p_authenticated_daily_limit int default 6');
    expect(sql).toContain('p_guest_weekly_limit int default 6');
    expect(sql).toContain("interval '7 days'");
  });
});
