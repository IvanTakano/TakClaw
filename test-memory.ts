import { ConversationRepository } from './src/memory/ConversationRepository';
import { MemoryManager } from './src/memory/MemoryManager';
import { MessageRepository } from './src/memory/MessageRepository';

async function testMemory() {
    console.log('--- Testing Memory Subsystem ---');
    
    try {
        // Test MemoryManager Initialization
        console.log('1. Initializing MemoryManager...');
        const db = MemoryManager.getInstance().getDb();
        console.log('   ✅ MemoryManager loaded, DB initialized.');

        // Test ConversationRepository
        console.log('\n2. Testing ConversationRepository...');
        const convRepo = new ConversationRepository();
        const testId = 'test-conv-' + Date.now();
        
        convRepo.create({
            id: testId,
            user_id: 'user-123',
            provider: 'test-provider'
        });
        console.log('   ✅ Created conversation.');

        const conv = convRepo.getById(testId);
        if (!conv || conv.id !== testId) {
            throw new Error(`Failed to retrieve conversation. Got: ${JSON.stringify(conv)}`);
        }
        console.log('   ✅ Retrieved conversation successfully.');

        convRepo.updateProvider(testId, 'new-provider');
        const updatedConv = convRepo.getById(testId);
        if (!updatedConv || updatedConv.provider !== 'new-provider') {
            throw new Error(`Failed to update provider. Got: ${updatedConv?.provider}`);
        }
        console.log('   ✅ Updated provider successfully.');

        // Test MessageRepository
        console.log('\n3. Testing MessageRepository...');
        const msgRepo = new MessageRepository();
        
        msgRepo.add({
            conversation_id: testId,
            role: 'user',
            content: 'Hello memory!',
        });
        
        msgRepo.add({
            conversation_id: testId,
            role: 'assistant',
            content: 'I remember.',
            thought: 'Internal testing thought',
            tool_calls: [{
                id: 'call-1',
                type: 'function',
                thought_signature: 'sig-test',
                function: {
                    name: 'test_tool',
                    arguments: '{"arg": 1}'
                }
            }]
        });

        console.log('   ✅ Added messages.');

        const messages = msgRepo.getByConversationId(testId, 10);
        if (messages.length !== 2) {
             throw new Error(`Failed to retrieve exact message count. Got ${messages.length}`);
        }
        
        const assistantMsg = messages[1];
        if (assistantMsg.thought !== 'Internal testing thought') {
            throw new Error(`Failed to retrieve thought. Got: ${assistantMsg.thought}`);
        }
        
        if (!assistantMsg.tool_calls || assistantMsg.tool_calls[0].id !== 'call-1') {
            throw new Error(`Failed to parse tool_calls JSON properly. Got: ${JSON.stringify(assistantMsg.tool_calls)}`);
        }

        console.log('   ✅ Retrieved messages successfully including thoughts and tool_calls.');

        // Cleanup
        db.exec(`DELETE FROM messages WHERE conversation_id = '${testId}'`);
        db.exec(`DELETE FROM conversations WHERE id = '${testId}'`);
        console.log('\n✅ All tests passed. Memory subsystem is perfectly stable.');
    } catch (error) {
        console.error('❌ Memory subsystem error found:\n', error);
    }
}

testMemory();
