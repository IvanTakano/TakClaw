import { MemoryManager } from './MemoryManager';
import { ToolCall } from '../providers/ILlmProvider';

export interface Message {
  conversation_id: string;
  role: string;
  content: string | null;
  thought?: string;
  name?: string;
  tool_call_id?: string;
  tool_calls?: ToolCall[];
}

export class MessageRepository {
  private db = MemoryManager.getInstance().getDb();

  public add(message: Message) {
    const stmt = this.db.prepare(
      'INSERT INTO messages (conversation_id, role, content, thought, name, tool_call_id, tool_calls) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    stmt.run(
      message.conversation_id, 
      message.role, 
      message.content, 
      message.thought || null,
      message.name || null, 
      message.tool_call_id || null, 
      message.tool_calls ? JSON.stringify(message.tool_calls) : null
    );
  }

  public getByConversationId(conversationId: string, limit: number = 20): Message[] {
    const stmt = this.db.prepare(
      'SELECT conversation_id, role, content, thought, name, tool_call_id, tool_calls FROM messages WHERE conversation_id = ? ORDER BY created_at ASC LIMIT ?'
    );
    const rows = stmt.all(conversationId, limit) as any[];
    return rows.map(r => ({
      ...r,
      tool_calls: r.tool_calls ? JSON.parse(r.tool_calls) : undefined
    }));
  }

  public getLatestMessages(conversationId: string, limit: number = 10): Message[] {
    const stmt = this.db.prepare(
      'SELECT conversation_id, role, content, thought, name, tool_call_id, tool_calls FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT ?'
    );
    const rows = stmt.all(conversationId, limit) as any[];
    return rows.map(r => ({
      ...r,
      tool_calls: r.tool_calls ? JSON.parse(r.tool_calls) : undefined
    })).reverse();
  }
}
