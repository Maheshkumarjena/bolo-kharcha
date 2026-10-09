export const dynamic = 'force-dynamic';

import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
  }

  const { data, error } = await (supabase.from('categories') as any)
    .select('*')
    .eq('user_id', user.id)
    .order('name', { ascending: true });

  if (error) {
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

  const categories = (data || []) as Database['public']['Tables']['categories']['Row'][];

  // Group in one pass to avoid repeatedly scanning the full category list.
  const childrenByParent = new Map<string, Database['public']['Tables']['categories']['Row'][]>();
  for (const category of categories) {
    if (!category.parent_id) continue;
    const children = childrenByParent.get(category.parent_id) || [];
    children.push(category);
    childrenByParent.set(category.parent_id, children);
  }

  const parents = categories.filter((c) => !c.parent_id);
  const result = parents.map((parent) => {
    return {
      ...parent,
      subcategories: childrenByParent.get(parent.id) || [],
    };
  });

  return NextResponse.json({ data: result, raw: categories });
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

  const { name, kind = 'expense', parent_id, keywords = [], color = '#3b82f6', icon = 'Tag' } = body;
  if (!name || typeof name !== 'string') {
    return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Category name is required' } }, { status: 400 });
  }

  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  const cleanKeywords = Array.isArray(keywords)
    ? keywords.map((k) => String(k).trim().toLowerCase()).filter(Boolean)
    : [slug];

  const payload = {
    user_id: user.id,
    parent_id: parent_id || null,
    name: name.trim(),
    slug,
    icon,
    color,
    kind,
    keywords: cleanKeywords,
    is_default: false,
  };

  const { data, error } = await (supabase.from('categories') as any)
    .insert(payload)
    .select()
    .single();

  if (error) {
    console.error('[Categories POST Error]:', error);
    return NextResponse.json({ error: { code: 'DB_ERROR', message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ data }, { status: 201 });
}
