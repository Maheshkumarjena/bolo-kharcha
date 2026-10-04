import { ParsedResult, ParsedItem } from './schemas';
import { DEFAULT_CATEGORIES, DefaultCategory } from '../categories-default';

export interface CategoryRef {
  id?: string;
  slug: string;
  parent_id?: string | null;
  kind?: 'expense' | 'income';
  name?: string;
  keywords?: string[];
}

export function postProcessParsedResult(
  result: ParsedResult,
  allowedCategories: CategoryRef[],
  todayIST: string,
  defaultPaymentMethod: string = 'upi'
): ParsedResult {
  // Merge user categories with DEFAULT_CATEGORIES so we never have empty category context
  const categoriesList: CategoryRef[] = allowedCategories && allowedCategories.length > 0
    ? [...allowedCategories]
    : [...DEFAULT_CATEGORIES];

  // Also ensure any default category missing from user's allowed list is available as fallback reference
  const existingSlugs = new Set(categoriesList.map((c) => c.slug));
  DEFAULT_CATEGORIES.forEach((defCat) => {
    if (!existingSlugs.has(defCat.slug)) {
      categoriesList.push(defCat);
    }
  });

  const categoryBySlugMap = new Map<string, CategoryRef>();
  const categoryByIdMap = new Map<string, CategoryRef>();

  categoriesList.forEach((c) => {
    categoryBySlugMap.set(c.slug.toLowerCase(), c);
    if (c.id) categoryByIdMap.set(c.id, c);
  });

  const processedItems: ParsedItem[] = result.items.map((item) => {
    let { category_slug, subcategory_slug, date, amount, confidence, description, type } = item;

    // 1. Clamp dates to <= today
    if (date > todayIST) {
      date = todayIST;
      confidence = Math.max(0, confidence - 0.1);
    }

    // Normalize raw slugs
    let validCatSlug = (category_slug || '').toLowerCase().trim();
    let validSubcatSlug = subcategory_slug ? subcategory_slug.toLowerCase().trim() : null;

    // A. Check if validCatSlug is a subcategory directly (e.g. LLM returned category_slug: "lunch")
    const directCatObj = categoryBySlugMap.get(validCatSlug);
    if (directCatObj && directCatObj.parent_id) {
      // It's a subcategory! Promote category_slug to parent, set subcategory_slug to this slug
      validSubcatSlug = directCatObj.slug;
      const parentObj = categoryByIdMap.get(directCatObj.parent_id) || categoriesList.find((c) => c.id === directCatObj!.parent_id);
      if (parentObj) {
        validCatSlug = parentObj.slug;
      }
    }

    // B. Check if subcategory_slug was passed separately
    if (validSubcatSlug && categoryBySlugMap.has(validSubcatSlug)) {
      const subObj = categoryBySlugMap.get(validSubcatSlug);
      if (subObj && subObj.parent_id) {
        const parentObj = categoryByIdMap.get(subObj.parent_id) || categoriesList.find((c) => c.id === subObj.parent_id);
        if (parentObj) {
          validCatSlug = parentObj.slug;
        }
      }
    }

    // C. Dynamic ML/Keyword Classifier Fallback:
    // If category is still 'other-expense', 'other-income', or invalid, OR if validCatSlug is a parent but subcategory is missing, run text matching on description
    const isOther = !validCatSlug || validCatSlug === 'other-expense' || validCatSlug === 'other-income' || !categoryBySlugMap.has(validCatSlug);
    const textToMatch = (description || '').toLowerCase();

    if (textToMatch.length > 0 && (isOther || !validSubcatSlug)) {
      let matchedCategory: CategoryRef | null = null;
      let highestScore = 0;

      for (const cat of categoriesList) {
        // Filter by transaction kind if specified
        if (cat.kind && cat.kind !== type) continue;

        let score = 0;
        const catSlug = cat.slug.toLowerCase();
        const catName = (cat.name || '').toLowerCase();
        const keywords = cat.keywords || [];

        // Exact slug or name match in text
        if (textToMatch === catSlug || textToMatch === catName) {
          score += 100;
        } else if (textToMatch.includes(catSlug) || textToMatch.includes(catName)) {
          score += 50;
        } else if (catSlug.includes(textToMatch) || catName.includes(textToMatch)) {
          score += 30;
        }

        // Keyword matches
        for (const kw of keywords) {
          const kwLower = kw.toLowerCase();
          if (textToMatch === kwLower) {
            score += 90;
          } else if (textToMatch.includes(kwLower) || kwLower.includes(textToMatch)) {
            score += 40;
          }
        }

        if (score > highestScore) {
          highestScore = score;
          matchedCategory = cat;
        }
      }

      if (matchedCategory && highestScore >= 30) {
        if (matchedCategory.parent_id) {
          // Matched a subcategory
          validSubcatSlug = matchedCategory.slug;
          const parentObj = categoryByIdMap.get(matchedCategory.parent_id) || categoriesList.find((c) => c.id === matchedCategory!.parent_id);
          if (parentObj) validCatSlug = parentObj.slug;
        } else if (isOther) {
          // Matched a parent category when original was other
          validCatSlug = matchedCategory.slug;
        }
      }
    }

    // D. Final fallback validation
    if (!categoryBySlugMap.has(validCatSlug)) {
      validCatSlug = type === 'income' ? 'other-income' : 'other-expense';
      validSubcatSlug = null;
    }

    if (validSubcatSlug && !categoryBySlugMap.has(validSubcatSlug)) {
      validSubcatSlug = null;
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
