const MONEY_OR_AMOUNT_RE = /(?:^|\s)(?:rs\.?|inr|rupees?|rupay|rupaye|ru|₹|\d+(?:[,.]\d+)?|sau|hazaar|lakh|k|chalis|pandra|pachas|bees|tees|dedh|dhai)(?:\s|$)/i;

const EXPENSE_ACTION_RE = /\b(?:kharcha|kharch|spent|spend|paid|pay|payment|diya|diye|gaye|liya|liye|kharida|bought|debited|credited|aaya|mila|received|salary|refund|cashback|bill|recharge|rent|emi)\b/i;

const ITEM_OR_MERCHANT_RE = /\b(?:chai|tea|coffee|breakfast|lunch|dinner|biryani|khana|snack|samosa|auto|rickshaw|cab|uber|ola|rapido|bus|metro|train|petrol|diesel|fuel|parking|toll|grocery|sabzi|kirana|milk|doodh|swiggy|zomato|blinkit|zepto|dmart|copy|notebook|pen|book|fees|tuition|medicine|doctor|gym|movie|pvr|netflix|amazon|flipkart|shirt|clothes|kapde|shoes|wifi|internet|electricity|bijli|gas|water)\b/i;

const NON_EXPENSE_CONTEXT_RE = /\b(?:who|what|when|where|why|how|kaun|kya|kab|kahan|kyun|kaise|weather|mausam|joke|news|yaad|baitha|baithi|hu|hun|hoon|kar raha|kar rahi|tell me|explain)\b/i;

export function hasExpenseIntent(transcript: string) {
  const normalized = transcript.toLowerCase().trim();
  if (!normalized) return false;

  const hasMoneyOrAmount = MONEY_OR_AMOUNT_RE.test(normalized);
  const hasExpenseAction = EXPENSE_ACTION_RE.test(normalized);
  const hasItemOrMerchant = ITEM_OR_MERCHANT_RE.test(normalized);

  if (!hasMoneyOrAmount && !hasExpenseAction && NON_EXPENSE_CONTEXT_RE.test(normalized)) {
    return false;
  }

  return hasMoneyOrAmount || hasExpenseAction || hasItemOrMerchant;
}
