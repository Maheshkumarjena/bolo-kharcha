import { LlmProvider, ParseOptions } from './types';
import { ParsedResult } from '../schemas';
import { format, subDays } from 'date-fns';
import { hasExpenseIntent } from '../expense-intent';

export class MockLlmProvider implements LlmProvider {
  name = 'mock';
  model = 'rule-engine-fallback';

  async parseExpenses(opts: ParseOptions): Promise<{ parsed: ParsedResult; ms: number }> {
    const startTime = Date.now();
    const text = opts.transcript.toLowerCase();
    const today = opts.todayIST;
    const items: any[] = [];

    if (!hasExpenseIntent(text)) {
      return {
        parsed: {
          items: [],
          needs_clarification: null,
        },
        ms: Date.now() - startTime,
      };
    }

    // Date extraction
    let date = today;
    if (text.includes('kal')) {
      const yesterdayObj = subDays(new Date(today + 'T00:00:00'), 1);
      date = format(yesterdayObj, 'yyyy-MM-dd');
    } else if (text.includes('parso')) {
      const dayBeforeObj = subDays(new Date(today + 'T00:00:00'), 2);
      date = format(dayBeforeObj, 'yyyy-MM-dd');
    } else if (text.includes('3 din pehle')) {
      const obj = subDays(new Date(today + 'T00:00:00'), 3);
      date = format(obj, 'yyyy-MM-dd');
    } else if (text.includes('pichle somvar')) {
      const obj = subDays(new Date(today + 'T00:00:00'), 5);
      date = format(obj, 'yyyy-MM-dd');
    }

    // Amount extraction helper
    const parseAmount = (s: string): number => {
      s = s.replace(/,/g, '');
      if (s.includes('dedh hazaar')) return 1500;
      if (s.includes('dhai hazaar') || s.includes('adhai hazaar')) return 2500;
      if (s.includes('dedh sau')) return 150;
      if (s.includes('dhai sau') || s.includes('adhai sau')) return 250;
      if (s.includes('do sau')) return 200;
      if (s.includes('sau')) return 100;
      if (s.includes('25 hazaar')) return 25000;
      if (s.includes('5000')) return 5000;
      if (s.includes('10k')) return 10000;
      if (s.includes('2k')) return 2000;

      const digits = s.match(/\b\d+\b/);
      return digits ? parseInt(digits[0], 10) : 0;
    };

    // Category mapping helper
    const detectCategory = (str: string, type: string) => {
      if (type === 'income') {
        if (str.includes('salary')) return { cat: 'salary', subcat: null };
        if (str.includes('freelance')) return { cat: 'freelance', subcat: null };
        if (str.includes('pocket money')) return { cat: 'pocket-money', subcat: null };
        if (str.includes('refund') || str.includes('wapas') || str.includes('cashback')) return { cat: 'refund', subcat: null };
        return { cat: 'other-income', subcat: null };
      }

      if (str.includes('breakfast')) return { cat: 'food', subcat: 'breakfast' };
      if (str.includes('lunch') || str.includes('dopehar')) return { cat: 'food', subcat: 'lunch' };
      if (str.includes('dinner')) return { cat: 'food', subcat: 'dinner' };
      if (str.includes('chai') || str.includes('tea') || str.includes('coffee')) return { cat: 'food', subcat: 'tea-coffee' };
      if (str.includes('momos') || str.includes('panipuri') || str.includes('golgappe')) return { cat: 'food', subcat: 'street-food' };
      if (str.includes('swiggy') || str.includes('zomato')) return { cat: 'food', subcat: str.includes('lunch') ? 'lunch' : str.includes('dinner') ? 'dinner' : 'eating-out' };
      if (str.includes('grocery') || str.includes('dmart') || str.includes('milk') || str.includes('doodh') || str.includes('sabzi') || str.includes('blinkit')) return { cat: 'food', subcat: 'groceries' };
      if (str.includes('snacks') || str.includes('biscuit') || str.includes('zepto') || str.includes('samosa') || str.includes('drink')) return { cat: 'food', subcat: 'snacks' };

      if (str.includes('auto') || str.includes('rickshaw')) return { cat: 'transport', subcat: 'auto-rickshaw' };
      if (str.includes('bus') || str.includes('metro') || str.includes('train') || str.includes('pass')) return { cat: 'transport', subcat: 'bus-metro-train' };
      if (str.includes('uber') || str.includes('ola') || str.includes('rapido') || str.includes('cab') || str.includes('taxi')) return { cat: 'transport', subcat: 'cab' };
      if (str.includes('petrol') || str.includes('diesel') || str.includes('fuel')) return { cat: 'transport', subcat: 'fuel' };
      if (str.includes('parking') || str.includes('fastag')) return { cat: 'transport', subcat: 'parking' };

      if (str.includes('shoes') || str.includes('shirt') || str.includes('clothes') || str.includes('kapde') || str.includes('jooey')) return { cat: 'shopping', subcat: 'clothes' };
      if (str.includes('headphones') || str.includes('charger') || str.includes('electronics')) return { cat: 'shopping', subcat: 'electronics' };
      if (str.includes('salon') || str.includes('hair cut')) return { cat: 'shopping', subcat: 'personal-care' };
      if (str.includes('bedsheet') || str.includes('household')) return { cat: 'shopping', subcat: 'household' };

      if (str.includes('rent')) return { cat: 'bills-utilities', subcat: 'rent' };
      if (str.includes('electricity') || str.includes('bijli')) return { cat: 'bills-utilities', subcat: 'electricity' };
      if (str.includes('recharge')) return { cat: 'bills-utilities', subcat: 'mobile-recharge' };
      if (str.includes('wifi') || str.includes('internet') || str.includes('broadband')) return { cat: 'bills-utilities', subcat: 'internet' };
      if (str.includes('gas') || str.includes('cylinder')) return { cat: 'bills-utilities', subcat: 'gas-lpg' };
      if (str.includes('water')) return { cat: 'bills-utilities', subcat: 'water' };

      if (str.includes('movie') || str.includes('pvr') || str.includes('ticket')) return { cat: 'entertainment', subcat: 'movies' };
      if (str.includes('netflix') || str.includes('prime') || str.includes('subscription')) return { cat: 'entertainment', subcat: 'ott-subscriptions' };
      if (str.includes('bowling') || str.includes('game')) return { cat: 'entertainment', subcat: 'outings-gaming' };

      if (str.includes('medicine') || str.includes('dawa')) return { cat: 'health-medical', subcat: 'medicine' };
      if (str.includes('doctor') || str.includes('consult')) return { cat: 'health-medical', subcat: 'doctor-lab' };
      if (str.includes('gym') || str.includes('fitness')) return { cat: 'health-medical', subcat: 'gym-fitness' };

      if (str.includes('fees') || str.includes('tuition')) return { cat: 'education', subcat: 'fees' };
      if (str.includes('books') || str.includes('course') || str.includes('udemy')) return { cat: 'education', subcat: 'books-courses' };
      if (str.includes('stationary') || str.includes('pen') || str.includes('copy')) return { cat: 'education', subcat: 'stationery' };

      if (str.includes('gift') || str.includes('shaadi')) return { cat: 'gifts-donations', subcat: null };
      if (str.includes('mummy') || str.includes('family')) return { cat: 'family', subcat: null };
      if (str.includes('emi') || str.includes('loan')) return { cat: 'emi-loans', subcat: null };
      if (str.includes('sip') || str.includes('investment')) return { cat: 'investments', subcat: null };

      return { cat: 'food', subcat: null };
    };

    // Payment method detection
    const detectPayment = (str: string) => {
      if (str.includes('gpay') || str.includes('phonepe') || str.includes('upi')) return 'upi';
      if (str.includes('cash')) return 'cash';
      if (str.includes('card')) return 'card';
      if (str.includes('netbanking')) return 'netbanking';
      return null;
    };

    // Merchant detection
    const detectMerchant = (str: string) => {
      if (str.includes('swiggy')) return 'Swiggy';
      if (str.includes('zomato')) return 'Zomato';
      if (str.includes('uber')) return 'Uber';
      if (str.includes('ola')) return 'Ola';
      if (str.includes('rapido')) return 'Rapido';
      if (str.includes('dmart')) return 'DMart';
      if (str.includes('pvr')) return 'PVR';
      if (str.includes('airtel')) return 'Airtel';
      if (str.includes('amazon')) return 'Amazon';
      if (str.includes('flipkart')) return 'Flipkart';
      if (str.includes('blinkit')) return 'Blinkit';
      if (str.includes('zepto')) return 'Zepto';
      if (str.includes('udemy')) return 'Udemy';
      return null;
    };

    const hasRecognizableExpenseItem = (str: string) => {
      return /(breakfast|lunch|dinner|chai|tea|coffee|momos|panipuri|golgappe|khana|thali|swiggy|zomato|grocery|dmart|milk|doodh|sabzi|blinkit|bread|snacks|biscuit|zepto|samosa|drink|auto|rickshaw|bus|metro|train|local|pass|uber|ola|rapido|bike|ride|cab|taxi|petrol|diesel|fuel|parking|fastag|toll|shoes|shirt|clothes|kapde|jooey|headphones|charger|mobile|electronics|salon|hair cut|bedsheet|household|rent|electricity|bijli|bill|airtel|recharge|wifi|internet|broadband|gas|cylinder|water|tanker|movie|pvr|ticket|netflix|prime|subscription|bowling|game|medicine|dawa|doctor|consult|gym|fitness|fees|tuition|books|course|udemy|stationary|stationery|pen|copy|gift|shaadi|mummy|family|emi|loan|sip|investment)/.test(str);
    };

    // Split multi-transaction utterances ("aur", "or", "and")
    const parts = text.split(/\baur\b|\bor\b|\band\b/);

    parts.forEach((part) => {
      const cleaned = part.trim();
      if (!cleaned) return;

      const isIncome = cleaned.includes('salary') || cleaned.includes('wapas') || cleaned.includes('aaya') || cleaned.includes('mil') || cleaned.includes('pocket money') || cleaned.includes('bonus');

      // Check if there is money mentioned
      const amt = parseAmount(cleaned);
      if (amt <= 0) return;
      if (!isIncome && !hasRecognizableExpenseItem(cleaned)) return;

      const type = isIncome ? 'income' : 'expense';
      const catObj = detectCategory(cleaned, type);
      const merchant = detectMerchant(cleaned);
      const pm = detectPayment(cleaned);

      let desc = 'Expense';
      if (catObj.subcat) {
        desc = catObj.subcat.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      } else if (catObj.cat) {
        desc = catObj.cat.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
      }

      items.push({
        type,
        amount: amt,
        category_slug: catObj.cat,
        subcategory_slug: catObj.subcat,
        description: desc,
        merchant,
        payment_method: pm,
        date,
        confidence: 0.95,
      });
    });

    const needs_clarification = items.length === 0 ? 'Kitna kharcha hua tha? Amount bataiye.' : null;

    return {
      parsed: {
        items,
        needs_clarification,
      },
      ms: Date.now() - startTime,
    };
  }
}
