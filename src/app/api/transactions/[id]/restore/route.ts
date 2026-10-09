export const dynamic = 'force-dynamic';

import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  // Restore soft deleted transaction
  const { data, error } = await (supabase.from('transactions') as any)
    .update({ deleted_at: null, updated_at: new Date().toISOString() })
    .eq('id', params.id)
    .eq('user_id', user.id)
    .select(`
      *,
      category:categories!category_id(id, name, slug, icon, color),
      subcategory:categories!subcategory_id(id, name, slug, icon, color)
    `)
    .single();

  if (error) {
    console.error('[Transaction RESTORE Error]:', error);
    return NextResponse.json({ error: { code: 'DB_ERROR', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ data, message: 'Transaction restored successfully' });
}
