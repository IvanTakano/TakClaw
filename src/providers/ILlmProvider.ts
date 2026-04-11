export interface ChatMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string | null;
  thought?: string;
  name?: string;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
}

export interface ToolCall {
  id: string;
  type: 'function';
  thought_signature?: string;
  function: {
    name: string;
    arguments: string;
  };
}

export interface ProviderResponse {
  content: string | null;
  thought?: string;
  toolCalls?: ToolCall[];
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: any;
}

export interface ILlmProvider {
  infer(messages: ChatMessage[], systemPrompt?: string, tools?: ToolDefinition[]): Promise<ProviderResponse>;
}
