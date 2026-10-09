export const dynamic = 'force-dynamic';

import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { CreateTransactionSchema, BatchCreateTransactionSchema, TransactionFilterSchema } from '@/lib/schemas/transaction';
import type { Database } from '@/types/database';

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const filterResult = TransactionFilterSchema.safeParse({
    from: searchParams.get('from') || undefined,
    to: searchParams.get('to') || undefined,
    category: searchParams.get('category') || undefined,
    type: searchParams.get('type') || undefined,
    payment: searchParams.get('payment') || undefined,
    q: searchParams.get('q') || undefined,
    page: searchParams.get('page') || 1,
    limit: searchParams.get('limit') || 20,
  });

  if (!filterResult.success) {
    return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Invalid filter parameters', details: filterResult.error.format() } }, { status: 400 });
  }

  const filters = filterResult.data;
  const offset = (filters.page - 1) * filters.limit;

  let query = (supabase.from('transactions') as any)
    .select(`
      *,
      category:categories!category_id(id, name, slug, icon, color),
      subcategory:categories!subcategory_id(id, name, slug, icon, color)
    `, { count: 'exact' })
    .eq('user_id', user.id)
    .is('deleted_at', null);

  if (filters.from) {
    query = query.gte('occurred_on', filters.from);
  }
  if (filters.to) {
    query = query.lte('occurred_on', filters.to);
  }
  if (filters.type) {
    query = query.eq('type', filters.type);
  }
  if (filters.payment) {
    query = query.eq('payment_method', filters.payment);
  }
  if (filters.category) {
    query = query.or(`category_id.eq.${filters.category},subcategory_id.eq.${filters.category}`);
  }
  if (filters.q) {
    query = query.ilike('description', `%${filters.q}%`);
  }

  query = query.order('occurred_on', { ascending: false }).order('created_at', { ascending: false });
  query = query.range(offset, offset + filters.limit - 1);

  const { data, count, error } = await query;

  if (error) {
    console.error('[Transactions GET Error]:', error);
    if (error.message?.includes('schema cache') || error.message?.includes('does not exist')) {
      return NextResponse.json({
        error: {
          code: 'MIGRATION_REQUIRED',
          message: 'Supabase database tables are missing. Please run the SQL script in `supabase/migrations/20261003000000_init_schema.sql` inside your Supabase Dashboard -> SQL Editor.',
        },
      }, { status: 500 });
    }
    return NextResponse.json({ error: { code: 'DB_ERROR', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({
    data: data || [],
    pagination: {
      page: filters.page,
      limit: filters.limit,
      total: count || 0,
      totalPages: Math.ceil((count || 0) / filters.limit),
    },
  });
}

export async function POST(request: NextRequest) {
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

  const isArray = Array.isArray(body);
  let itemsToInsert: any[];

  if (isArray) {
    const parseResult = BatchCreateTransactionSchema.safeParse(body);
    if (!parseResult.success) {
      console.error('[Transactions POST Validation Error]:', JSON.stringify(parseResult.error.format(), null, 2));
      return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid transaction input', details: parseResult.error.format() } }, { status: 400 });
    }
    itemsToInsert = parseResult.data;
  } else {
    const parseResult = CreateTransactionSchema.safeParse(body);
    if (!parseResult.success) {
      console.error('[Transactions POST Validation Error]:', JSON.stringify(parseResult.error.format(), null, 2));
      return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid transaction input', details: parseResult.error.format() } }, { status: 400 });
    }
    itemsToInsert = [parseResult.data];
  }

  const payload = itemsToInsert.map((item: any) => ({
    ...item,
    user_id: user.id,
  }));

  const { data, error } = await (supabase.from('transactions') as any)
    .insert(payload)
    .select(`
      *,
      category:categories!category_id(id, name, slug, icon, color),
      subcategory:categories!subcategory_id(id, name, slug, icon, color)
    `);

  if (error) {
    console.error('[Transactions POST Error]:', error);
    return NextResponse.json({ error: { code: 'DB_ERROR', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ data: isArray ? data : data[0] }, { status: 201 });
}
