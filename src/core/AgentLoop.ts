import { ILlmProvider, ChatMessage } from '../providers/ILlmProvider';
import { ToolRegistry } from '../tools/ToolRegistry';
import { MessageRepository } from '../memory/MessageRepository';

export type AgentUpdate = {
  type: 'thought' | 'action' | 'observation' | 'error';
  content: string;
};

export class AgentLoop {
  private maxIterations: number;

  constructor(
    private provider: ILlmProvider,
    private toolRegistry: ToolRegistry,
    private messageRepo: MessageRepository
  ) {
    this.maxIterations = parseInt(process.env.MAX_ITERATIONS || '5');
  }

  public async run(
    conversationId: string, 
    userInput: string, 
    systemPrompt: string,
    onUpdate?: (update: AgentUpdate) => Promise<void>
  ): Promise<string> {
    // 1. Persist user message
    this.messageRepo.add({ conversation_id: conversationId, role: 'user', content: userInput });

    // 2. Get history with full metadata (limited window)
    const history = this.messageRepo.getLatestMessages(conversationId, 10);
    const messages: ChatMessage[] = history.map(m => ({
      role: m.role as any,
      content: m.content || null,
      thought: m.thought,
      name: m.name,
      tool_call_id: m.tool_call_id,
      tool_calls: m.tool_calls
    }));

    let currentIteration = 0;
    let finalResponse = "I'm sorry, I couldn't complete the request within the iteration limit.";

    const fullSystemPrompt = `${systemPrompt}

You operate in a loop of Thought, Action, and Observation.
- Thought: Describe your reasoning and what you need to do next.
- Action: If you need information, use one of the tools provided.
- Observation: The result of the tool execution.
- Final Answer: Once you have the answer, provide it to the user.

Example:
Thought: I need to check the project structure to find the main file.
Action: [native tool call to list_dir]
Observation: src/, package.json, ...
Thought: I found the src directory. Now I'll read main.ts.
Action: [native tool call to read_file]
...
Final Answer: The main file is located at src/main.ts.

Always start your response with a "Thought:".`;

    const toolDefinitions = this.toolRegistry.getDefinitions();

    while (currentIteration < this.maxIterations) {
      console.log(`Agent Loop Iteration ${currentIteration + 1}...`);
      
      const response = await this.provider.infer(messages, fullSystemPrompt, toolDefinitions);
      
      if (response.content) {
        // Log Thought (textual part) to console and UI
        const thoughtMatch = response.content.match(/Thought:\s*([^\n]*)/i);
        if (thoughtMatch && onUpdate) {
          await onUpdate({ type: 'thought', content: thoughtMatch[1] });
        }
      }

      // If we have an internal reasoning trace (Gemini 3 Thinking Mode)
      if (response.thought && onUpdate) {
          // You could choose to log this or keep it internal
          console.log(`[Reasoning Trace] ${response.thought.substring(0, 100)}...`);
      }

      if (response.toolCalls && response.toolCalls.length > 0) {
        // 1. Record assistant's turn with all tool calls ONCE
        const assistantMsg: ChatMessage = {
          role: 'assistant',
          content: response.content || null,
          thought: response.thought, // Store the mental trace
          tool_calls: response.toolCalls
        };
        messages.push(assistantMsg);
        this.messageRepo.add({ 
            conversation_id: conversationId, 
            role: 'assistant', 
            content: assistantMsg.content || '', 
            thought: assistantMsg.thought,
            tool_calls: assistantMsg.tool_calls 
        });

        // 2. Execute and record ALL tool observations
        for (const toolCall of response.toolCalls) {
          if (onUpdate) await onUpdate({ type: 'action', content: `Using tool: ${toolCall.function.name}` });

          const tool = this.toolRegistry.getTool(toolCall.function.name);
          let observation: string;
          
          if (tool) {
            console.log(`Executing tool: ${tool.name} with args: ${toolCall.function.arguments}`);
            try {
              const args = JSON.parse(toolCall.function.arguments);
              observation = await tool.execute(args);
            } catch (e: any) {
              observation = `Error executing tool: ${e.message}`;
            }
          } else {
            observation = `Error: Tool ${toolCall.function.name} not found.`;
          }
          
          if (onUpdate) await onUpdate({ 
              type: 'observation', 
              content: observation.length > 200 ? observation.substring(0, 200) + '...' : observation 
          });

          const toolMsg: ChatMessage = {
            role: 'tool',
            content: observation,
            name: toolCall.function.name,
            tool_call_id: toolCall.id
          };
          messages.push(toolMsg);
          this.messageRepo.add({
            conversation_id: conversationId,
            role: 'tool',
            content: toolMsg.content,
            name: toolMsg.name,
            tool_call_id: toolMsg.tool_call_id
          });
        }
      } else if (response.content) {
        // Final Answer
        // Strip the "Thought:" part if it exists for the final answer
        finalResponse = response.content.replace(/Thought:.*(\n|$)/i, '').trim() || response.content;
        
        // If the response is just a thought, we might need another iteration or it's just a conversational response
        if (finalResponse.toLowerCase().startsWith('thought:')) {
            // Keep looping
        } else {
            this.messageRepo.add({ conversation_id: conversationId, role: 'assistant', content: finalResponse });
            break;
        }
      }
      
      currentIteration++;
    }

    return finalResponse;
  }
}
