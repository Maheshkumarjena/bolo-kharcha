export const dynamic = 'force-dynamic';

import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { UpdateTransactionSchema } from '@/lib/schemas/transaction';

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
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

  const parseResult = UpdateTransactionSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parseResult.error.format() } }, { status: 400 });
  }

  const updateData = {
    ...parseResult.data,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await (supabase.from('transactions') as any)
    .update(updateData)
    .eq('id', params.id)
    .eq('user_id', user.id)
    .select(`
      *,
      category:categories!category_id(id, name, slug, icon, color),
      subcategory:categories!subcategory_id(id, name, slug, icon, color)
    `)
    .single();

  if (error) {
    console.error('[Transaction PATCH Error]:', error);
    return NextResponse.json({ error: { code: 'DB_ERROR', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ data });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  // Soft Delete: set deleted_at to current timestamp
  const { data, error } = await (supabase.from('transactions') as any)
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', params.id)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: { code: 'DB_ERROR', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ data, message: 'Transaction soft deleted' });
}
