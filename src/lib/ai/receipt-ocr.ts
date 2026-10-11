import { buildReceiptSystemPrompt } from './receipt-prompt';
import { getTodayIST } from '../dates';

export interface ScannedReceiptItem {
  name: string;
  quantity: number;
  price: number;
}

export interface ScannedReceiptResult {
  merchant: string;
  total_amount: number;
  date: string;
  category_slug: string;
  subcategory_slug: string | null;
  payment_method: 'upi' | 'card' | 'cash' | 'netbanking' | 'other' | null;
  description: string;
  items: ScannedReceiptItem[];
  tax_amount: number | null;
  confidence: number;
  provider: 'gemini' | 'openai';
  ms: number;
}

export async function parseReceiptWithVision(opts: {
  imageBase64: string;
  mimeType: string;
  categoriesFormatted: string;
}): Promise<ScannedReceiptResult> {
  const startTime = Date.now();
  const todayIST = getTodayIST();
  const systemPrompt = buildReceiptSystemPrompt({
    todayIST,
    categoryListFormatted: opts.categoriesFormatted,
  });

  let cleanBase64 = opts.imageBase64;
  if (cleanBase64.includes(';base64,')) {
    cleanBase64 = cleanBase64.split(';base64,')[1];
  }
  cleanBase64 = cleanBase64.replace(/\s+/g, '');

  let mimeType = opts.mimeType || 'image/jpeg';
  if (!mimeType.startsWith('image/')) {
    mimeType = 'image/jpeg';
  }

  // 1. Try Gemini Vision first if key exists
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    const candidateModels = [
      process.env.GEMINI_LLM_MODEL || 'gemini-1.5-flash',
      'gemini-2.0-flash',
      'gemini-2.0-flash-exp',
      'gemini-1.5-flash',
      'gemini-1.5-pro',
    ];

    for (const modelName of Array.from(new Set(candidateModels))) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey.trim()}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: {
              parts: [{ text: systemPrompt }],
            },
            contents: [
              {
                parts: [
                  {
                    inline_data: {
                      mime_type: mimeType,
                      data: cleanBase64,
                    },
                  },
                  {
                    text: 'Extract the full expense, store name, total amount, date, and line items from this receipt image. Return strictly raw JSON.',
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
              response_mime_type: 'application/json',
            },
          }),
        });

        if (res.ok) {
          const json = await res.json();
          const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const parsed = parseReceiptJson(rawText, todayIST);
            return {
              ...parsed,
              provider: 'gemini',
              ms: Date.now() - startTime,
            };
          }
        }
      } catch (err) {
        console.warn(`[Receipt OCR] Gemini model ${modelName} failed, trying next...`, err);
      }
    }
  }

  // 2. Fallback to OpenAI Vision (gpt-4o-mini)
  const openAiKey = process.env.OPENAI_API_KEY;
  if (openAiKey) {
    try {
      const model = process.env.OPENAI_LLM_MODEL || 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openAiKey.trim()}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Extract the full expense, store name, total amount, date, and line items from this receipt image. Return strictly raw JSON.',
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:${mimeType};base64,${cleanBase64}`,
                  },
                },
              ],
            },
          ],
          temperature: 0.1,
          response_format: { type: 'json_object' },
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const content = json.choices?.[0]?.message?.content;
        if (content) {
          const parsed = parseReceiptJson(content, todayIST);
          return {
            ...parsed,
            provider: 'openai',
            ms: Date.now() - startTime,
          };
        }
      }
    } catch (err) {
      console.warn('[Receipt OCR] OpenAI Vision failed', err);
    }
  }

  throw new Error('All Vision AI providers failed to process the receipt. Please check image clarity and try again.');
}

function parseReceiptJson(rawText: string, fallbackDate: string): Omit<ScannedReceiptResult, 'provider' | 'ms'> {
  let cleaned = rawText.trim();
  // Strip code fences if present
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
  }

  const data = JSON.parse(cleaned);

  const totalAmount = Math.max(0, Number(data.total_amount || 0));
  const merchant = (data.merchant || 'Store Receipt').trim();

  let formattedDate = data.date;
  if (!formattedDate || !/^\d{4}-\d{2}-\d{2}$/.test(formattedDate)) {
    formattedDate = fallbackDate;
  }

  const items: ScannedReceiptItem[] = Array.isArray(data.items)
    ? data.items.map((it: any) => ({
        name: String(it.name || 'Item').trim(),
        quantity: Math.max(1, Number(it.quantity || 1)),
        price: Math.max(0, Number(it.price || 0)),
      }))
    : [];

  return {
    merchant,
    total_amount: totalAmount,
    date: formattedDate,
    category_slug: data.category_slug || 'food',
    subcategory_slug: data.subcategory_slug || null,
    payment_method: data.payment_method || null,
    description: data.description || `${merchant} (Scanned Receipt)`,
    items,
    tax_amount: data.tax_amount ? Number(data.tax_amount) : null,
    confidence: typeof data.confidence === 'number' ? Math.min(1, Math.max(0, data.confidence)) : 0.85,
  };
}
