import { MemoryManager } from './MemoryManager';

export interface Message {
  conversation_id: string;
  role: string;
  content: string;
}

export class MessageRepository {
  private db = MemoryManager.getInstance().getDb();

  public add(message: Message) {
    const stmt = this.db.prepare(
      'INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)'
    );
    stmt.run(message.conversation_id, message.role, message.content);
  }

  public getByConversationId(conversationId: string, limit: number = 20): Message[] {
    const stmt = this.db.prepare(
      'SELECT conversation_id, role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT ?'
    );
    return stmt.all(conversationId, limit) as Message[];
  }

  public getLatestMessages(conversationId: string, limit: number = 10): Message[] {
    const stmt = this.db.prepare(
      'SELECT conversation_id, role, content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT ?'
    );
    const messages = stmt.all(conversationId, limit) as Message[];
    return messages.reverse();
  }
}
