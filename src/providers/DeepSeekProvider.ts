import OpenAI from 'openai';
import { ILlmProvider, ChatMessage, ProviderResponse, ToolCall, ToolDefinition } from './ILlmProvider';
import dotenv from 'dotenv';

dotenv.config();

export class DeepSeekProvider implements ILlmProvider {
  private client: OpenAI;

  constructor(apiKey: string, baseURL?: string) {
    this.client = new OpenAI({
      apiKey: apiKey,
      baseURL: baseURL || 'https://api.deepseek.com'
    });
  }

  async infer(messages: ChatMessage[], systemPrompt?: string, tools?: ToolDefinition[]): Promise<ProviderResponse> {
    const apiMessages: any[] = [];

    if (systemPrompt) {
      apiMessages.push({ role: 'system', content: systemPrompt });
    }

    apiMessages.push(...messages.map(m => ({
      role: m.role,
      content: m.content
    })));

    try {
      const response = await this.client.chat.completions.create({
        model: 'deepseek-chat',
        messages: apiMessages,
      });

      const choice = response.choices[0].message;

      return {
        content: choice.content,
        toolCalls: choice.tool_calls?.map((tc: any) => ({
          id: tc.id,
          type: 'function',
          function: {
            name: tc.function.name,
            arguments: tc.function.arguments
          }
        }))
      };
    } catch (error: any) {
      if (error.status === 402) {
        throw new Error('DeepSeek: Insufficient Balance. Please add funds to your account.');
      }
      throw error;
    }
  }
}
