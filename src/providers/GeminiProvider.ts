import { GoogleGenerativeAI, Content, Part } from '@google/generative-ai';
import { ILlmProvider, ChatMessage, ProviderResponse, ToolCall, ToolDefinition } from './ILlmProvider';
import dotenv from 'dotenv';

dotenv.config();

const MAX_RETRIES = 5;
const BASE_DELAY_MS = 1000;
const RETRYABLE_STATUS_CODES = [429, 503];

export class GeminiProvider implements ILlmProvider {
  private genAI: GoogleGenerativeAI;
  private model: any;

  constructor(apiKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
    this.model = this.genAI.getGenerativeModel({ model: modelName });
  }

  /**
   * Extracts the retry delay from the Google AI error details if present.
   * Format is typically "46s" or "46.5s".
   */
  private parseRetryDelay(error: any): number | null {
    const details = error?.errorDetails;
    if (!Array.isArray(details)) return null;

    const retryInfo = details.find(d => d['@type'] === 'type.googleapis.com/google.rpc.RetryInfo');
    const delayStr = retryInfo?.retryDelay;
    
    if (typeof delayStr === 'string' && delayStr.endsWith('s')) {
      const seconds = parseFloat(delayStr.replace('s', ''));
      if (!isNaN(seconds)) {
        return Math.ceil(seconds * 1000);
      }
    }
    return null;
  }

  /**
   * Retries an async operation with exponential backoff for transient errors (429, 503).
   * Respects "retryDelay" from the API if provided (common in 429 errors).
   */
  private async withRetry<T>(operation: () => Promise<T>): Promise<T> {
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      try {
        return await operation();
      } catch (error: any) {
        const status = error?.status ?? error?.httpErrorCode ?? error?.code;
        const isRetryable = RETRYABLE_STATUS_CODES.includes(status);

        if (!isRetryable || attempt === MAX_RETRIES) {
          throw error;
        }

        const apiDelay = this.parseRetryDelay(error);
        const delayMs = apiDelay ? apiDelay + 500 : BASE_DELAY_MS * Math.pow(2, attempt);
        
        console.warn(
          `[GeminiProvider] Request failed with status ${status}. ` +
          (apiDelay ? `API requested wait of ${apiDelay}ms. ` : '') +
          `Retrying in ${delayMs}ms (attempt ${attempt + 1}/${MAX_RETRIES})...`
        );
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }

    // Should never reach here, but TypeScript needs it
    throw new Error('[GeminiProvider] Retry logic exhausted unexpectedly.');
  }

  async infer(messages: ChatMessage[], systemPrompt?: string, tools?: ToolDefinition[]): Promise<ProviderResponse> {
    const contents: Content[] = [];
    
    for (const msg of messages) {
      const parts: Part[] = [];

      if (msg.role === 'assistant') {
        const role = 'model';
        if (msg.content) {
          parts.push({ text: msg.content });
        }
        if (msg.tool_calls && msg.tool_calls.length > 0) {
          for (const tc of msg.tool_calls) {
            parts.push({
              functionCall: {
                name: tc.function.name,
                args: JSON.parse(tc.function.arguments)
              }
            });
          }
        }
        contents.push({ role, parts });
      } else if (msg.role === 'tool') {
        const role = 'function';
        parts.push({
          functionResponse: {
            name: msg.name || 'unknown',
            response: { content: msg.content }
          }
        });
        contents.push({ role, parts });
      } else {
        // user or system (mapped to user)
        const role = 'user';
        parts.push({ text: msg.content });
        contents.push({ role, parts });
      }
    }

    // Gemini strictly requires alternating user/model turns. 
    // However, function turns must follow model turns.
    // We should merge adjacent user messages, and adjacent function responses if they belong to the same model turn.
    const mergedContents: Content[] = [];
    for (const content of contents) {
      const last = mergedContents[mergedContents.length - 1];
      if (last && last.role === content.role && (content.role === 'user' || content.role === 'function')) {
        last.parts.push(...content.parts);
      } else {
        mergedContents.push(content);
      }
    }

    // Map tools to Gemini format
    const geminiTools = tools ? [{
      functionDeclarations: tools.map(t => ({
        name: t.name,
        description: t.description,
        parameters: t.parameters
      }))
    }] : undefined;

    console.log("[GeminiProvider] Submitting contents:", JSON.stringify(mergedContents, null, 2));
    const result: any = await this.withRetry(() =>
      this.model.generateContent({
        systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
        contents: mergedContents,
        tools: geminiTools
      })
    );

    const response = await result.response;
    const candidates = response.candidates;
    const firstCandidate = candidates[0];
    const parts = firstCandidate.content.parts;
    
    let text = "";
    const toolCalls: ToolCall[] = [];

    for (const part of parts) {
      if (part.text) {
        text += part.text;
      }
      if (part.functionCall) {
        toolCalls.push({
          id: Math.random().toString(36).substring(7),
          type: 'function',
          function: {
            name: part.functionCall.name,
            arguments: JSON.stringify(part.functionCall.args)
          }
        });
      }
    }

    return {
      content: text || null,
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined
    };
  }
}
