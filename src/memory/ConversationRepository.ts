import { MemoryManager } from './MemoryManager';

export interface Conversation {
  id: string;
  user_id: string;
  provider: string;
}

export class ConversationRepository {
  private db = MemoryManager.getInstance().getDb();

  public create(conversation: Conversation) {
    const stmt = this.db.prepare(
      'INSERT INTO conversations (id, user_id, provider) VALUES (?, ?, ?)'
    );
    stmt.run(conversation.id, conversation.user_id, conversation.provider);
  }

  public getById(id: string): Conversation | undefined {
    const stmt = this.db.prepare('SELECT * FROM conversations WHERE id = ?');
    return stmt.get(id) as Conversation | undefined;
  }

  public updateProvider(id: string, provider: string) {
    const stmt = this.db.prepare('UPDATE conversations SET provider = ? WHERE id = ?');
    stmt.run(provider, id);
  }
}
