export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { findBestCategoryMatch } from '@/lib/category-matcher';
import type { Database } from '@/types/database';

type CategoryRow = Database['public']['Tables']['categories']['Row'];
type TransactionRow = Database['public']['Tables']['transactions']['Row'];

const BACKFILL_LIMIT = 500;

function transactionMatchText(transaction: Pick<TransactionRow, 'description' | 'merchant' | 'raw_transcript'>) {
  return [transaction.description, transaction.merchant, transaction.raw_transcript]
    .filter(Boolean)
    .join(' ');
}

export async function POST() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  const { data: categoriesData, error: categoriesError } = await (supabase.from('categories') as any)
    .select('id, user_id, parent_id, name, slug, icon, color, kind, keywords, is_default, created_at')
    .eq('user_id', user.id);

  if (categoriesError) {
    return NextResponse.json({ error: { code: 'DB_ERROR', message: categoriesError.message } }, { status: 500 });
  }

  const categories = (categoriesData || []) as CategoryRow[];
  if (categories.length === 0) {
    return NextResponse.json({ data: { scanned: 0, matched: 0, updated: 0, skipped: 0 } });
  }

  const { data: transactionsData, error: transactionsError } = await (supabase.from('transactions') as any)
    .select('id, user_id, type, amount, category_id, subcategory_id, description, merchant, payment_method, occurred_on, source, raw_transcript, confidence, voice_log_id, deleted_at, created_at, updated_at')
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .or('category_id.is.null,subcategory_id.is.null')
    .order('occurred_on', { ascending: false })
    .limit(BACKFILL_LIMIT);

  if (transactionsError) {
    return NextResponse.json({ error: { code: 'DB_ERROR', message: transactionsError.message } }, { status: 500 });
  }

  const transactions = (transactionsData || []) as TransactionRow[];
  let matched = 0;
  let updated = 0;
  let skipped = 0;

  for (const transaction of transactions) {
    const match = findBestCategoryMatch(transactionMatchText(transaction), categories, transaction.type);
    if (!match) {
      skipped += 1;
      continue;
    }

    const nextCategoryId = transaction.category_id || match.category.id || null;
    const nextSubcategoryId = transaction.subcategory_id || match.subcategory?.id || null;

    if (!nextCategoryId || (transaction.category_id === nextCategoryId && transaction.subcategory_id === nextSubcategoryId)) {
      skipped += 1;
      continue;
    }

    matched += 1;

    const { error: updateError } = await (supabase.from('transactions') as any)
      .update({
        category_id: nextCategoryId,
        subcategory_id: nextSubcategoryId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', transaction.id)
      .eq('user_id', user.id);

    if (updateError) {
      return NextResponse.json({ error: { code: 'DB_ERROR', message: updateError.message } }, { status: 500 });
    }

    updated += 1;
  }

  return NextResponse.json({
    data: {
      scanned: transactions.length,
      matched,
      updated,
      skipped,
      limit: BACKFILL_LIMIT,
    },
  });
}
