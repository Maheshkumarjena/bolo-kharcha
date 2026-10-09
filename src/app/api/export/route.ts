export const dynamic = 'force-dynamic';

import { type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { generateTransactionsCsv } from '@/lib/csv';

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { searchParams } = new URL(request.url);
  const from = searchParams.get('from');
  const to = searchParams.get('to');
  const category = searchParams.get('category');
  const type = searchParams.get('type');
  const payment = searchParams.get('payment');

  let query = (supabase.from('transactions') as any)
    .select(`
      *,
      category:categories!category_id(id, name, slug),
      subcategory:categories!subcategory_id(id, name, slug)
    `)
    .eq('user_id', user.id)
    .is('deleted_at', null);

  if (from) query = query.gte('occurred_on', from);
  if (to) query = query.lte('occurred_on', to);
  if (type) query = query.eq('type', type);
  if (payment) query = query.eq('payment_method', payment);
  if (category) query = query.or(`category_id.eq.${category},subcategory_id.eq.${category}`);

  query = query.order('occurred_on', { ascending: false });

  const { data, error } = await query;

  if (error) {
    console.error('[Export API Error]:', error);
    return new Response(JSON.stringify({ error: { code: 'DB_ERROR', message: error.message } }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const csvContent = generateTransactionsCsv(data || []);
  const fileName = `bolo-kharcha-export-${new Date().toISOString().split('T')[0]}.csv`;

  return new Response(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${fileName}"`,
    },
  });
}
