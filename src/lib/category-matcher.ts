export interface MatchableCategory {
  id?: string;
  slug: string;
  parent_id?: string | null;
  kind?: 'expense' | 'income';
  name?: string | null;
  keywords?: string[] | null;
}

export interface CategoryMatch {
  category: MatchableCategory;
  subcategory: MatchableCategory | null;
  score: number;
}

function normalizeText(value: string | null | undefined) {
  return (value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(value: string) {
  return normalizeText(value).split(' ').filter(Boolean);
}

function hasTerm(text: string, term: string) {
  const cleanTerm = normalizeText(term);
  if (!text || !cleanTerm || cleanTerm.length < 2) return false;

  if (cleanTerm.includes(' ')) {
    return text.includes(cleanTerm);
  }

  const textTokens = tokenize(text);
  return textTokens.some((token) => {
    if (token === cleanTerm) return true;
    if (cleanTerm.length >= 4 && token.startsWith(cleanTerm)) return true;
    if (token.length >= 4 && cleanTerm.startsWith(token)) return true;
    return false;
  });
}

function scoreCategory(text: string, category: MatchableCategory) {
  const name = normalizeText(category.name || '');
  const slug = normalizeText(category.slug);
  let score = 0;

  if (text === name || text === slug) {
    score += 100;
  } else {
    if (hasTerm(text, name)) score += 45;
    if (hasTerm(text, slug)) score += 35;
  }

  for (const keyword of category.keywords || []) {
    const cleanKeyword = normalizeText(keyword);
    if (!cleanKeyword) continue;

    if (text === cleanKeyword) {
      score += 90;
    } else if (hasTerm(text, cleanKeyword)) {
      score += cleanKeyword.includes(' ') ? 50 : 40;
    }
  }

  return score;
}

export function findBestCategoryMatch(
  rawText: string | null | undefined,
  categories: MatchableCategory[],
  type: 'expense' | 'income' = 'expense',
  minimumScore = 30
): CategoryMatch | null {
  const text = normalizeText(rawText);
  if (!text) return null;

  const categoryById = new Map<string, MatchableCategory>();
  for (const category of categories) {
    if (category.id) categoryById.set(category.id, category);
  }

  let best: { category: MatchableCategory; score: number } | null = null;

  for (const category of categories) {
    if (category.kind && category.kind !== type) continue;

    const score = scoreCategory(text, category);
    if (!best || score > best.score || (score === best.score && category.parent_id && !best.category.parent_id)) {
      best = { category, score };
    }
  }

  if (!best || best.score < minimumScore) return null;

  if (best.category.parent_id) {
    const parent = best.category.parent_id ? categoryById.get(best.category.parent_id) : null;
    if (!parent) return null;
    return {
      category: parent,
      subcategory: best.category,
      score: best.score,
    };
  }

  return {
    category: best.category,
    subcategory: null,
    score: best.score,
  };
}
