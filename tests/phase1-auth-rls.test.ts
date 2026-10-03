import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

describe('Phase 1 - Schema & RLS Security Policy Audits', () => {
  const migrationPath = path.join(process.cwd(), 'supabase', 'migrations', '20261003000000_init_schema.sql');

  it('should have the SQL migration file present', () => {
    expect(fs.existsSync(migrationPath)).toBe(true);
  });

  it('should define all 5 core tables with RLS enabled', () => {
    const sql = fs.readFileSync(migrationPath, 'utf-8');

    expect(sql).toContain('create table if not exists public.profiles');
    expect(sql).toContain('create table if not exists public.categories');
    expect(sql).toContain('create table if not exists public.transactions');
    expect(sql).toContain('create table if not exists public.budgets');
    expect(sql).toContain('create table if not exists public.voice_logs');

    expect(sql).toContain('alter table public.profiles     enable row level security;');
    expect(sql).toContain('alter table public.categories   enable row level security;');
    expect(sql).toContain('alter table public.transactions enable row level security;');
    expect(sql).toContain('alter table public.budgets      enable row level security;');
    expect(sql).toContain('alter table public.voice_logs   enable row level security;');
  });

  it('should enforce strict user isolation policy on all tables', () => {
    const sql = fs.readFileSync(migrationPath, 'utf-8');

    expect(sql).toContain('create policy "own profile"      on public.profiles     for all using (id = auth.uid())');
    expect(sql).toContain('create policy "own categories"   on public.categories   for all using (user_id = auth.uid())');
    expect(sql).toContain('create policy "own transactions" on public.transactions for all using (user_id = auth.uid())');
    expect(sql).toContain('create policy "own budgets"      on public.budgets      for all using (user_id = auth.uid())');
    expect(sql).toContain('create policy "own voice logs"   on public.voice_logs   for all using (user_id = auth.uid())');
  });

  it('should contain default category seeding with Hinglish keywords in trigger', () => {
    const sql = fs.readFileSync(migrationPath, 'utf-8');

    expect(sql).toContain('create or replace function public.handle_new_user()');
    expect(sql).toContain('Food & Dining');
    expect(sql).toContain('array[\'chai\',\'chaay\',\'cha\',\'tea\',\'coffee\',\'kaapi\',\'chai-sutta\']');
    expect(sql).toContain('array[\'auto\',\'rickshaw\',\'riksha\',\'tempo\',\'e-rickshaw\']');
    expect(sql).toContain('array[\'sabzi\',\'kirana\',\'rashan\',\'grocery\',\'doodh\',\'milk\',\'zepto\',\'blinkit\',\'instamart\']');
  });
});
