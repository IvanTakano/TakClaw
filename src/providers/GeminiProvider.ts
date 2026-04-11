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
  private modelNames: string[];
  private currentModelIndex: number = 0;

  constructor(apiKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    const primaryModel = process.env.GEMINI_MODEL || 'gemini-1.5-flash';
    const fallbackModels = process.env.GEMINI_FALLBACK_MODELS ? process.env.GEMINI_FALLBACK_MODELS.split(',').map(m => m.trim()) : [];
    this.modelNames = [primaryModel, ...fallbackModels];
    this.model = this.genAI.getGenerativeModel({ model: primaryModel });
  }

  private switchModel() {
    this.currentModelIndex = (this.currentModelIndex + 1) % this.modelNames.length;
    const nextModelName = this.modelNames[this.currentModelIndex];
    console.log(`[GeminiProvider] Switching to fallback model: ${nextModelName}`);
    this.model = this.genAI.getGenerativeModel({ model: nextModelName });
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
          // If we exhaust retries and have more models, try switching
          if (this.modelNames.length > 1 && attempt === MAX_RETRIES) {
            this.switchModel();
            // Reset attempt for the new model? Or just let the next infer call handle it?
            // To be safe, we'll let the next call handle it or throw here.
          }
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
    // 1. Map messages to Gemini Content objects
    const contents: Content[] = [];
    for (const msg of messages) {
      const parts: Part[] = [];
      let role: string;

      if (msg.role === 'assistant') {
        role = 'model';
        if (msg.content) {
          parts.push({ text: msg.content });
        }
        if (msg.thought) {
          parts.push({ thought: msg.thought } as any);
        }
        if (msg.tool_calls && msg.tool_calls.length > 0) {
          for (const tc of msg.tool_calls) {
            // thoughtSignature is a SIBLING of functionCall at the Part level,
            // NOT a field inside functionCall. See:
            // https://ai.google.dev/gemini-api/docs/thought-signatures
            const fcPart: any = {
              functionCall: {
                name: tc.function.name,
                args: JSON.parse(tc.function.arguments),
              }
            };
            if (tc.thought_signature) {
              fcPart.thoughtSignature = tc.thought_signature;
            }
            parts.push(fcPart);
          }
        }
      } else if (msg.role === 'tool') {
        role = 'function';
        parts.push({
          functionResponse: {
            name: msg.name || 'unknown',
            response: { content: msg.content }
          }
        });
      } else {
        // user or system (mapped to user for history turns)
        role = 'user';
        if (msg.content) {
          parts.push({ text: msg.content });
        }
      }

      contents.push({ role, parts });
    }

    // 2. Gemini strictly requires alternating user/model turns (with function turns in between).
    // Merge adjacent turns of the same role.
    const mergedContents: Content[] = [];
    for (const content of contents) {
      const last = mergedContents[mergedContents.length - 1];
      if (last && last.role === content.role) {
        last.parts.push(...content.parts);
      } else {
        mergedContents.push(content);
      }
    }

    // 3. Map tools to Gemini format
    const geminiTools = tools ? [{
      functionDeclarations: tools.map(t => ({
        name: t.name,
        description: t.description,
        parameters: t.parameters
      }))
    }] : undefined;

    const currentModelName = this.modelNames[this.currentModelIndex];
    const isThinkingModel = currentModelName.includes('gemini-3') || currentModelName.includes('gemma-4') || currentModelName.includes('thinking');

    console.log("[GeminiProvider] Submitting history turns:", mergedContents.length);
    const result: any = await this.withRetry(() =>
      this.model.generateContent({
        systemInstruction: systemPrompt ? { parts: [{ text: systemPrompt }] } : undefined,
        contents: mergedContents,
        tools: geminiTools,
        generationConfig: isThinkingModel ? {
          // Enable thinking mode if supported by the SDK version and model
          thinkingConfig: { include_thoughts: true }
        } as any : undefined
      })
    );

    const response = await result.response;
    const candidates = response.candidates;
    const firstCandidate = candidates[0];
    const parts = firstCandidate.content.parts;
    
    let text = "";
    let reasoning = "";
    const toolCalls: ToolCall[] = [];

    for (const part of parts) {
      if (part.text) {
        text += part.text;
      }
      const p = part as any;
      if (p.thought) {
        reasoning += p.thought;
      }
      if (part.functionCall) {
        // thoughtSignature comes at the Part level, not inside functionCall
        const partAny = part as any;
        toolCalls.push({
          id: Math.random().toString(36).substring(7),
          type: 'function',
          thought_signature: partAny.thoughtSignature || partAny.thought_signature,
          function: {
            name: part.functionCall.name,
            arguments: JSON.stringify(part.functionCall.args)
          }
        });
      }
    }

    return {
      content: text || null,
      thought: reasoning || undefined,
      toolCalls: toolCalls.length > 0 ? toolCalls : undefined
    };
  }
}
