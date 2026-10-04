import { SttProvider, LlmProvider } from './types';
import { GeminiSttProvider } from './gemini-stt';
import { GroqSttProvider } from './groq-stt';
import { OpenAiSttProvider } from './openai-stt';
import { GeminiLlmProvider } from './gemini-llm';
import { GroqLlmProvider } from './groq-llm';
import { OpenAiLlmProvider } from './openai-llm';
import { MockLlmProvider } from './mock-llm';

export function getStt(): SttProvider {
  const provider = (process.env.STT_PROVIDER || 'groq').toLowerCase();

  if (provider === 'groq' && process.env.GROQ_API_KEY) {
    return new GroqSttProvider();
  }

  if (provider === 'openai' && process.env.OPENAI_API_KEY) {
    return new OpenAiSttProvider();
  }

  if (provider === 'gemini' && process.env.GEMINI_API_KEY) {
    return new GeminiSttProvider();
  }

  // Fallback priority: Groq -> OpenAI -> Gemini
  if (process.env.GROQ_API_KEY) return new GroqSttProvider();
  if (process.env.OPENAI_API_KEY) return new OpenAiSttProvider();
  if (process.env.GEMINI_API_KEY) return new GeminiSttProvider();

  return {
    name: 'web-speech-mock',
    async transcribe() {
      return { text: 'aaj 40 ka breakfast lia or 15 ka chai', ms: 100 };
    },
  };
}

export function getLlm(): LlmProvider {
  const provider = (process.env.LLM_PROVIDER || 'openai').toLowerCase();

  if (provider === 'openai' && process.env.OPENAI_API_KEY) {
    return new OpenAiLlmProvider();
  }

  if (provider === 'groq' && process.env.GROQ_API_KEY) {
    return new GroqLlmProvider();
  }

  if (provider === 'gemini' && process.env.GEMINI_API_KEY) {
    return new GeminiLlmProvider();
  }

  // Fallback priority: OpenAI -> Groq -> Gemini
  if (process.env.OPENAI_API_KEY) return new OpenAiLlmProvider();
  if (process.env.GROQ_API_KEY) return new GroqLlmProvider();
  if (process.env.GEMINI_API_KEY) return new GeminiLlmProvider();

  return new MockLlmProvider();
}
