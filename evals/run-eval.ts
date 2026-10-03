import fs from 'fs';
import path from 'path';
import { getLlm } from '../src/lib/ai/providers';
import { postProcessParsedResult } from '../src/lib/ai/postprocess';
import { format, subDays } from 'date-fns';

interface UtteranceCase {
  transcript: string;
  today: string;
  expected_items: Array<{
    type: 'expense' | 'income';
    amount: number;
    category_slug: string;
    subcategory_slug?: string;
    merchant?: string;
    payment_method?: string;
    date: string;
  }>;
}

const mockCategories = [
  { id: 'cat-1', slug: 'food', parent_id: null, kind: 'expense' as const },
  { id: 'subcat-1', slug: 'breakfast', parent_id: 'cat-1', kind: 'expense' as const },
  { id: 'subcat-2', slug: 'lunch', parent_id: 'cat-1', kind: 'expense' as const },
  { id: 'subcat-3', slug: 'dinner', parent_id: 'cat-1', kind: 'expense' as const },
  { id: 'subcat-4', slug: 'snacks', parent_id: 'cat-1', kind: 'expense' as const },
  { id: 'subcat-5', slug: 'tea-coffee', parent_id: 'cat-1', kind: 'expense' as const },
  { id: 'subcat-6', slug: 'street-food', parent_id: 'cat-1', kind: 'expense' as const },
  { id: 'subcat-7', slug: 'eating-out', parent_id: 'cat-1', kind: 'expense' as const },
  { id: 'subcat-8', slug: 'groceries', parent_id: 'cat-1', kind: 'expense' as const },

  { id: 'cat-2', slug: 'transport', parent_id: null, kind: 'expense' as const },
  { id: 'subcat-9', slug: 'auto-rickshaw', parent_id: 'cat-2', kind: 'expense' as const },
  { id: 'subcat-10', slug: 'bus-metro-train', parent_id: 'cat-2', kind: 'expense' as const },
  { id: 'subcat-11', slug: 'cab', parent_id: 'cat-2', kind: 'expense' as const },
  { id: 'subcat-12', slug: 'fuel', parent_id: 'cat-2', kind: 'expense' as const },
  { id: 'subcat-13', slug: 'parking', parent_id: 'cat-2', kind: 'expense' as const },

  { id: 'cat-3', slug: 'shopping', parent_id: null, kind: 'expense' as const },
  { id: 'subcat-14', slug: 'clothes', parent_id: 'cat-3', kind: 'expense' as const },
  { id: 'subcat-15', slug: 'electronics', parent_id: 'cat-3', kind: 'expense' as const },
  { id: 'subcat-16', slug: 'personal-care', parent_id: 'cat-3', kind: 'expense' as const },
  { id: 'subcat-17', slug: 'household', parent_id: 'cat-3', kind: 'expense' as const },

  { id: 'cat-4', slug: 'bills-utilities', parent_id: null, kind: 'expense' as const },
  { id: 'subcat-18', slug: 'rent', parent_id: 'cat-4', kind: 'expense' as const },
  { id: 'subcat-19', slug: 'electricity', parent_id: 'cat-4', kind: 'expense' as const },
  { id: 'subcat-20', slug: 'mobile-recharge', parent_id: 'cat-4', kind: 'expense' as const },
  { id: 'subcat-21', slug: 'internet', parent_id: 'cat-4', kind: 'expense' as const },
  { id: 'subcat-22', slug: 'gas-lpg', parent_id: 'cat-4', kind: 'expense' as const },
  { id: 'subcat-23', slug: 'water', parent_id: 'cat-4', kind: 'expense' as const },

  { id: 'cat-5', slug: 'entertainment', parent_id: null, kind: 'expense' as const },
  { id: 'subcat-24', slug: 'movies', parent_id: 'cat-5', kind: 'expense' as const },
  { id: 'subcat-25', slug: 'ott-subscriptions', parent_id: 'cat-5', kind: 'expense' as const },
  { id: 'subcat-26', slug: 'outings-gaming', parent_id: 'cat-5', kind: 'expense' as const },

  { id: 'cat-6', slug: 'health-medical', parent_id: null, kind: 'expense' as const },
  { id: 'subcat-27', slug: 'medicine', parent_id: 'cat-6', kind: 'expense' as const },
  { id: 'subcat-28', slug: 'doctor-lab', parent_id: 'cat-6', kind: 'expense' as const },
  { id: 'subcat-29', slug: 'gym-fitness', parent_id: 'cat-6', kind: 'expense' as const },

  { id: 'cat-7', slug: 'education', parent_id: null, kind: 'expense' as const },
  { id: 'subcat-30', slug: 'fees', parent_id: 'cat-7', kind: 'expense' as const },
  { id: 'subcat-31', slug: 'books-courses', parent_id: 'cat-7', kind: 'expense' as const },
  { id: 'subcat-32', slug: 'stationery', parent_id: 'cat-7', kind: 'expense' as const },

  { id: 'cat-8', slug: 'gifts-donations', parent_id: null, kind: 'expense' as const },
  { id: 'cat-9', slug: 'family', parent_id: null, kind: 'expense' as const },
  { id: 'cat-10', slug: 'emi-loans', parent_id: null, kind: 'expense' as const },
  { id: 'cat-11', slug: 'investments', parent_id: null, kind: 'expense' as const },
  { id: 'cat-12', slug: 'other-expense', parent_id: null, kind: 'expense' as const },

  { id: 'inc-1', slug: 'salary', parent_id: null, kind: 'income' as const },
  { id: 'inc-2', slug: 'freelance', parent_id: null, kind: 'income' as const },
  { id: 'inc-3', slug: 'pocket-money', parent_id: null, kind: 'income' as const },
  { id: 'inc-4', slug: 'refund', parent_id: null, kind: 'income' as const },
  { id: 'inc-5', slug: 'other-income', parent_id: null, kind: 'income' as const },
];

export async function runEvaluation() {
  const filePath = path.join(process.cwd(), 'evals', 'utterances.jsonl');
  const lines = fs.readFileSync(filePath, 'utf-8').split('\n').filter(Boolean);
  const cases: UtteranceCase[] = lines.map((line) => JSON.parse(line));

  const llm = getLlm();

  console.log(`\n📊 Running Evaluation Engine on ${cases.length} Golden Utterances using Provider: [${llm.name.toUpperCase()}]`);
  console.log('='.repeat(75));

  let totalCases = cases.length;
  let correctAmounts = 0;
  let correctDates = 0;
  let correctCategories = 0;
  let correctTypes = 0;
  let totalItemsExpected = 0;
  let totalItemsActual = 0;

  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    const todayIST = c.today;
    const weekdayIST = format(new Date(todayIST + 'T00:00:00'), 'EEEE');

    totalItemsExpected += c.expected_items.length;

    try {
      const res = await llm.parseExpenses({
        transcript: c.transcript,
        categoriesFormatted: 'Standard Category Tree',
        allowedCategories: mockCategories,
        todayIST,
        weekdayIST,
      });

      const processed = postProcessParsedResult(res.parsed, mockCategories, todayIST);
      totalItemsActual += processed.items.length;

      // Evaluate item matching
      if (c.expected_items.length === 0) {
        if (processed.items.length === 0) {
          correctAmounts++;
          correctDates++;
          correctCategories++;
          correctTypes++;
        }
        continue;
      }

      c.expected_items.forEach((expected, idx) => {
        const actual = processed.items[idx];
        if (actual) {
          if (Math.abs(actual.amount - expected.amount) < 0.01) correctAmounts++;
          if (actual.date === expected.date) correctDates++;
          if (
            actual.category_slug === expected.category_slug ||
            actual.subcategory_slug === expected.subcategory_slug
          ) {
            correctCategories++;
          }
          if (actual.type === expected.type) correctTypes++;
        }
      });
    } catch (err) {
      console.error(`Error processing case #${i + 1}: ${c.transcript}`, err);
    }
  }

  const denominator = Math.max(1, totalItemsExpected);
  const amountAcc = Math.round((correctAmounts / denominator) * 100);
  const dateAcc = Math.round((correctDates / denominator) * 100);
  const catAcc = Math.round((correctCategories / denominator) * 100);
  const typeAcc = Math.round((correctTypes / denominator) * 100);

  console.log(`\n🎯 BENCHMARK SUMMARY FOR PROVIDER: ${llm.name.toUpperCase()}`);
  console.log('-'.repeat(55));
  console.log(`• Total Utterances Evaluated: ${totalCases}`);
  console.log(`• Expected Items: ${totalItemsExpected} | Parsed Items: ${totalItemsActual}`);
  console.log(`• Amount Accuracy:       ${amountAcc}%  ${amountAcc >= 95 ? '✅ PASSED (Target ≥95%)' : '⚠️ BELOW TARGET'}`);
  console.log(`• Date Resolution Acc:   ${dateAcc}%  ${dateAcc >= 95 ? '✅ PASSED (Target ≥95%)' : '⚠️ BELOW TARGET'}`);
  console.log(`• Category Accuracy:     ${catAcc}%  ${catAcc >= 90 ? '✅ PASSED (Target ≥90%)' : '⚠️ BELOW TARGET'}`);
  console.log(`• Transaction Type Acc:  ${typeAcc}%  ${typeAcc >= 95 ? '✅ PASSED (Target ≥95%)' : '⚠️ BELOW TARGET'}`);
  console.log('='.repeat(75) + '\n');

  return { amountAcc, dateAcc, catAcc, typeAcc };
}

// Execute if run via CLI
if (require.main === module) {
  runEvaluation().catch(console.error);
}
