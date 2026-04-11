import Database, { Database as SqliteDatabase } from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

export class MemoryManager {
  private static instance: MemoryManager;
  private db: SqliteDatabase;

  private constructor() {
    const dataDir = path.join(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir);
    }

    const dbPath = path.join(dataDir, 'db.sqlite');
    this.db = new Database(dbPath);
    this.initDatabase();
  }

  public static getInstance(): MemoryManager {
    if (!MemoryManager.instance) {
      MemoryManager.instance = new MemoryManager();
    }
    return MemoryManager.instance;
  }

  public getDb(): SqliteDatabase {
    return this.db;
  }

  private initDatabase() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS conversations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        provider TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        conversation_id TEXT NOT NULL,
        role TEXT NOT NULL, -- 'user'|'assistant'|'system'|'tool'
        content TEXT,
        thought TEXT, -- agent's internal reasoning
        name TEXT, -- name of the tool
        tool_call_id TEXT, -- ID of the specific tool call
        tool_calls TEXT, -- JSON string for assistant tool calls
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (conversation_id) REFERENCES conversations(id)
      );
    `);

    // Ensure columns exist (for existing databases)
    try { this.db.exec('ALTER TABLE messages ADD COLUMN name TEXT'); } catch (e) {}
    try { this.db.exec('ALTER TABLE messages ADD COLUMN tool_call_id TEXT'); } catch (e) {}
    try { this.db.exec('ALTER TABLE messages ADD COLUMN tool_calls TEXT'); } catch (e) {}
    try { this.db.exec('ALTER TABLE messages ADD COLUMN thought TEXT'); } catch (e) {}
  }
}
