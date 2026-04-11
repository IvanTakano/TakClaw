import { MemoryManager } from './src/memory/MemoryManager';

function wipeMemory() {
    try {
        console.log('Iniciando limpeza da memória...');
        const db = MemoryManager.getInstance().getDb();
        
        // Deleting all memory data
        const deleteMessages = db.prepare('DELETE FROM messages');
        deleteMessages.run();
        
        const deleteConversations = db.prepare('DELETE FROM conversations');
        deleteConversations.run();
        
        console.log('✅ Toda a memória (conversas e mensagens) foi apagada com sucesso!');
    } catch (error) {
        console.error('❌ Falha ao apagar a memória:', error);
    }
}

wipeMemory();
