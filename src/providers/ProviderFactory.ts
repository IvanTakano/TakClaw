import { ILlmProvider } from './ILlmProvider';
import { GeminiProvider } from './GeminiProvider';
import { DeepSeekProvider } from './DeepSeekProvider';
import dotenv from 'dotenv';

dotenv.config();

export class ProviderFactory {
  public static createProvider(name?: string): ILlmProvider {
    const providerName = name || process.env.DEFAULT_LLM_PROVIDER || 'gemini';

    switch (providerName.toLowerCase()) {
      case 'gemini':
        if (!process.env.GEMINI_API_KEY) throw new Error('GEMINI_API_KEY is missing');
        return new GeminiProvider(process.env.GEMINI_API_KEY);
      case 'deepseek':
        if (!process.env.DEEPSEEK_API_KEY) throw new Error('DEEPSEEK_API_KEY is missing');
        return new DeepSeekProvider(process.env.DEEPSEEK_API_KEY);
      default:
        throw new Error(`Provider ${providerName} not supported`);
    }
  }
}
