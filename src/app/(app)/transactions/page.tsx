import { TransactionsClient } from './TransactionsClient';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';

const INITIAL_LIMIT = 20;

function groupCategories(categories: Database['public']['Tables']['categories']['Row'][]) {
  const childrenByParent = new Map<string, Database['public']['Tables']['categories']['Row'][]>();
  for (const category of categories) {
    if (!category.parent_id) continue;
    const children = childrenByParent.get(category.parent_id) || [];
    children.push(category);
    childrenByParent.set(category.parent_id, children);
  }

  return categories
    .filter((category) => !category.parent_id)
    .map((parent) => ({
      ...parent,
      subcategories: childrenByParent.get(parent.id) || [],
    }));
}

async function getInitialTransactionsData() {
  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();
  const user = session?.user;

  if (!user) {
    return {
      transactions: [],
      categories: [],
      rawCategories: [],
      pagination: { page: 1, limit: INITIAL_LIMIT, total: 0, totalPages: 1 },
    };
  }

  const transactionsQuery = (supabase.from('transactions') as any)
    .select(`
      *,
      category:categories!category_id(id, name, slug, icon, color),
      subcategory:categories!subcategory_id(id, name, slug, icon, color)
    `, { count: 'exact' })
    .eq('user_id', user.id)
    .is('deleted_at', null)
    .order('occurred_on', { ascending: false })
    .order('created_at', { ascending: false })
    .range(0, INITIAL_LIMIT - 1);

  const categoriesQuery = (supabase.from('categories') as any)
    .select('*')
    .eq('user_id', user.id)
    .order('name', { ascending: true });

  const [transactionsResult, categoriesResult] = await Promise.all([transactionsQuery, categoriesQuery]);
  const total = transactionsResult.count || 0;
  const rawCategories = categoriesResult.data || [];

  return {
    transactions: transactionsResult.data || [],
    categories: groupCategories(rawCategories),
    rawCategories,
    pagination: {
      page: 1,
      limit: INITIAL_LIMIT,
      total,
      totalPages: Math.max(1, Math.ceil(total / INITIAL_LIMIT)),
    },
  };
}

export default async function TransactionsPage() {
  const { transactions, categories, rawCategories, pagination } = await getInitialTransactionsData();

  return (
    <TransactionsClient
      initialTransactions={transactions}
      initialCategories={categories}
      initialRawCategories={rawCategories}
      initialPagination={pagination}
    />
  );
}
