export const dynamic = 'force-dynamic';

import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  const { data, error } = await (supabase.from('profiles') as any)
    .select('*')
    .eq('id', user.id)
    .single();

  if (error) {
    return NextResponse.json({ error: { code: 'DB_ERROR', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ data: { ...data, email: user.email } });
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid JSON payload' } }, { status: 400 });
  }

  const { display_name, auto_save_voice, preferred_language, default_payment_method } = body;
  const updateData: any = {};
  if (display_name !== undefined) updateData.display_name = display_name;
  if (auto_save_voice !== undefined) updateData.auto_save_voice = Boolean(auto_save_voice);
  if (preferred_language !== undefined) updateData.preferred_language = preferred_language;
  if (default_payment_method !== undefined) updateData.default_payment_method = default_payment_method;

  const { data, error } = await (supabase.from('profiles') as any)
    .update(updateData)
    .eq('id', user.id)
    .select()
    .single();

  if (error) {
    console.error('[Profile PATCH Error]:', error);
    return NextResponse.json({ error: { code: 'DB_ERROR', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ data });
}

export async function DELETE() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  // Delete all user transactions & categories & profile
  await (supabase.from('transactions') as any).delete().eq('user_id', user.id);
  await (supabase.from('budgets') as any).delete().eq('user_id', user.id);
  await (supabase.from('voice_logs') as any).delete().eq('user_id', user.id);
  await (supabase.from('categories') as any).delete().eq('user_id', user.id);
  await (supabase.from('profiles') as any).delete().eq('id', user.id);

  // Sign out user session
  await supabase.auth.signOut();

  return NextResponse.json({ message: 'Account and all data deleted permanently' });
}
