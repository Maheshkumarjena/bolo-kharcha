export const dynamic = 'force-dynamic';

import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { parseReceiptWithVision } from '@/lib/ai/receipt-ocr';
import { DEFAULT_CATEGORIES } from '@/lib/categories-default';
import type { Database } from '@/types/database';

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Authentication required' } }, { status: 401 });
    }

    let imageBase64 = '';
    let mimeType = 'image/jpeg';

    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') as File | null;
      if (!file) {
        return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'No receipt file provided in form data' } }, { status: 400 });
      }

      mimeType = file.type || 'image/jpeg';
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      imageBase64 = buffer.toString('base64');
    } else {
      const body = await request.json();
      imageBase64 = body.imageBase64 || '';
      mimeType = body.mimeType || 'image/jpeg';
    }

    if (!imageBase64) {
      return NextResponse.json({ error: { code: 'BAD_REQUEST', message: 'Receipt image data is required' } }, { status: 400 });
    }

    // 1. Fetch user categories
    const [{ data: catData }, { data: profileData }] = await Promise.all([
      (supabase.from('categories') as any).select('*').eq('user_id', user.id),
      (supabase.from('profiles') as any).select('default_payment_method').eq('id', user.id).maybeSingle(),
    ]);

    const userCategories = (catData || []) as Database['public']['Tables']['categories']['Row'][];
    const categories = userCategories.length > 0 ? userCategories : (DEFAULT_CATEGORIES as any[]);

    const categoriesByParent = new Map<string, typeof categories>();
    const categoriesBySlug = new Map<string, any>();
    const categoriesById = new Map<string, any>();
    for (const category of categories) {
      categoriesBySlug.set(category.slug, category);
      categoriesById.set(category.id, category);
      if (category.parent_id) {
        const children = categoriesByParent.get(category.parent_id) || [];
        children.push(category);
        categoriesByParent.set(category.parent_id, children);
      }
    }

    const parentCategories = categories.filter((c) => !c.parent_id);
    const formattedCategoryLines = parentCategories.map((parent) => {
      const subs = categoriesByParent.get(parent.id) || [];
      const subStr = subs.length > 0 ? ` [subcategories: ${subs.map((s) => `${s.slug} (${s.name})`).join(', ')}]` : '';
      const kwStr = parent.keywords?.length > 0 ? ` [keywords: ${parent.keywords.join(', ')}]` : '';
      return `- ${parent.slug}: ${parent.name}${subStr}${kwStr}`;
    }).join('\n');

    // 2. Run Vision OCR
    const receipt = await parseReceiptWithVision({
      imageBase64,
      mimeType,
      categoriesFormatted: formattedCategoryLines,
    });

    const defaultPayment = profileData?.default_payment_method || 'upi';
    const finalPayment = receipt.payment_method || defaultPayment;

    // Resolve matching category ID
    let matchedCat = categoriesBySlug.get(receipt.category_slug);
    if (!matchedCat && receipt.subcategory_slug) {
      matchedCat = categoriesBySlug.get(receipt.subcategory_slug);
    }
    if (!matchedCat) {
      matchedCat = parentCategories[0] || DEFAULT_CATEGORIES[0];
    }

    // Create primary expense item
    const primaryItem = {
      type: 'expense' as const,
      amount: receipt.total_amount,
      category_id: matchedCat?.id || null,
      category_slug: matchedCat?.slug || receipt.category_slug || 'food',
      subcategory_id: null,
      subcategory_slug: receipt.subcategory_slug || null,
      description: receipt.description || `${receipt.merchant} (Bill)`,
      date: receipt.date,
      payment_method: finalPayment,
      merchant: receipt.merchant,
      source: 'manual' as const,
      confidence: receipt.confidence,
      items_breakdown: receipt.items,
    };

    return NextResponse.json({
      data: {
        receipt,
        items: [primaryItem],
        summary: `${receipt.merchant} • ₹${receipt.total_amount}`,
      },
    });
  } catch (err: any) {
    console.error('[Receipt OCR Scan Error]:', err);
    return NextResponse.json(
      {
        error: {
          code: 'OCR_ERROR',
          message: err.message || 'Failed to scan and analyze receipt',
        },
      },
      { status: 500 }
    );
  }
}
