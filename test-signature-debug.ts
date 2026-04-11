import { GeminiProvider } from './src/providers/GeminiProvider';
import dotenv from 'dotenv';
import { ToolDefinition } from './src/providers/ILlmProvider';

dotenv.config();

async function testThoughtSignature() {
    console.log(`\n--- Diagnostic: Testing Thought Signatures ---`);
    process.env.GEMINI_MODEL = "models/gemini-3.1-pro-preview";
    process.env.GEMINI_FALLBACK_MODELS = "";

    try {
        const apiKey = process.env.GEMINI_API_KEY;
        if (!apiKey) throw new Error("GEMINI_API_KEY not found in .env");

        const provider = new GeminiProvider(apiKey);
        
        const tools: ToolDefinition[] = [{
            name: "test_tool",
            description: "A test tool to trigger a function call.",
            parameters: {
                type: "object",
                properties: {
                    value: { type: "string" }
                }
            }
        }];

        // Send a message that forces the model to use the tool
        console.log("Sending query to invoke tool...");
        const response1 = await provider.infer([
            { role: 'user', content: 'Use the test_tool and pass the value "hello".' }
        ], 'You must use tools when requested.', tools);

        console.log("--- RAW RESPONSE PARTS ---");
        // To intercept the raw response we can log the exact structure of toolCalls returned
        console.dir(response1.toolCalls, { depth: null });
        
        if (!response1.toolCalls || response1.toolCalls.length === 0) {
            console.log("Model didn't call the tool.");
            return;
        }

        const toolCall = response1.toolCalls[0];
        console.log(`Extracted thought_signature: ${toolCall.thought_signature}`);
        
        // Now try the follow up turn
        console.log("\nSending follow-up tool response...");
        const history: any[] = [
            { role: 'user', content: 'Use the test_tool and pass the value "hello".' },
            { role: 'assistant', content: response1.content, tool_calls: response1.toolCalls },
            { role: 'tool', content: "Tool executed successfully", name: toolCall.function.name, tool_call_id: toolCall.id }
        ];

        const response2 = await provider.infer(history, 'You must use tools when requested.', tools);
        console.log("Follow up response:", response2.content);
        console.log("✅ SECOND TURN SUCCESSFUL");

    } catch (error: any) {
        console.error(`❌ TEST FAILED:`);
        console.error(error);
    }
}

testThoughtSignature();
