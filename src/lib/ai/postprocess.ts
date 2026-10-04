import { ParsedResult, ParsedItem } from './schemas';

interface CategoryRef {
  id: string;
  slug: string;
  parent_id: string | null;
  kind: 'expense' | 'income';
}

export function postProcessParsedResult(
  result: ParsedResult,
  allowedCategories: CategoryRef[],
  todayIST: string,
  defaultPaymentMethod: string = 'upi'
): ParsedResult {
  const categoryBySlugMap = new Map<string, CategoryRef>();
  allowedCategories.forEach((c) => categoryBySlugMap.set(c.slug, c));

  const processedItems: ParsedItem[] = result.items.map((item) => {
    let { category_slug, subcategory_slug, date, amount, confidence } = item;

    // 1. Clamp dates to <= today
    if (date > todayIST) {
      date = todayIST;
      confidence = Math.max(0, confidence - 0.1);
    }

    // 2. Validate category slugs against allowed list
    let validCatSlug = category_slug;
    let validSubcatSlug = subcategory_slug || null;

    // Check if subcategory_slug was passed directly into category_slug
    if (!categoryBySlugMap.has(validCatSlug)) {
      const foundDirect = categoryBySlugMap.get(validCatSlug);
      if (!foundDirect) {
        // Fallback default
        validCatSlug = item.type === 'income' ? 'other-income' : 'other-expense';
        validSubcatSlug = null;
      }
    }

    // If subcategory slug was specified, verify it
    if (validSubcatSlug && !categoryBySlugMap.has(validSubcatSlug)) {
      validSubcatSlug = null;
    }

    // Ensure category_slug is parent if subcategory exists
    const subObj = validSubcatSlug ? categoryBySlugMap.get(validSubcatSlug) : null;
    if (subObj && subObj.parent_id) {
      const parentObj = allowedCategories.find((c) => c.id === subObj.parent_id);
      if (parentObj) {
        validCatSlug = parentObj.slug;
      }
    }

    // Assign default payment method if not explicitly spoken
    const validPaymentMethods = ['upi', 'cash', 'card', 'netbanking', 'other'];
    const rawMethod = item.payment_method || defaultPaymentMethod || 'upi';
    const paymentMethod = (validPaymentMethods.includes(rawMethod) ? rawMethod : 'upi') as ParsedItem['payment_method'];

    return {
      ...item,
      amount: Math.abs(amount),
      category_slug: validCatSlug,
      subcategory_slug: validSubcatSlug,
      payment_method: paymentMethod,
      date,
      confidence: Math.round(confidence * 100) / 100,
    };
  });

  return {
    ...result,
    items: processedItems,
  };
}
