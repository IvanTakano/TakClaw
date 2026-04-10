import { ProviderFactory } from '../providers/ProviderFactory';
import { MemoryManager } from '../memory/MemoryManager';
import { ConversationRepository } from '../memory/ConversationRepository';
import { MessageRepository } from '../memory/MessageRepository';
import { SkillLoader } from '../skills/SkillLoader';
import { SkillRouter } from '../skills/SkillRouter';
import { SkillExecutor } from '../skills/SkillExecutor';
import { AgentLoop, AgentUpdate } from './AgentLoop';
import { ToolRegistry } from '../tools/ToolRegistry';
import { ReadFileTool, CreateFileTool, ListDirTool, DeleteFileTool, EditFileTool } from '../tools/FileSystemTools';

export class AgentController {
  private conversationRepo: ConversationRepository;
  private messageRepo: MessageRepository;
  private skillLoader: SkillLoader;
  private skillRouter: SkillRouter;
  private skillExecutor: SkillExecutor;
  private toolRegistry: ToolRegistry;

  constructor() {
    this.conversationRepo = new ConversationRepository();
    this.messageRepo = new MessageRepository();
    this.skillLoader = new SkillLoader();
    this.skillExecutor = new SkillExecutor();
    
    // Initialize Tools
    this.toolRegistry = new ToolRegistry();
    this.toolRegistry.register(new ReadFileTool());
    this.toolRegistry.register(new CreateFileTool());
    this.toolRegistry.register(new ListDirTool());
    this.toolRegistry.register(new DeleteFileTool());
    this.toolRegistry.register(new EditFileTool());

    // Skill Router needs a provider (can be a cheap one or the default)
    const routerProvider = ProviderFactory.createProvider();
    this.skillRouter = new SkillRouter(routerProvider);
  }

  public async processMessage(
    userId: string, 
    conversationId: string, 
    text: string,
    onUpdate?: (update: AgentUpdate) => Promise<void>
  ): Promise<string> {
    // 1. Ensure conversation exists
    let conversation = this.conversationRepo.getById(conversationId);
    if (!conversation) {
      conversation = { id: conversationId, user_id: userId, provider: process.env.DEFAULT_LLM_PROVIDER || 'gemini' };
      this.conversationRepo.create(conversation);
    }

    // 2. Load and Route Skills
    const skills = this.skillLoader.loadSkills();
    const selectedSkill = await this.skillRouter.route(text, skills);

    // 3. Prepare Agent Loop
    const provider = ProviderFactory.createProvider(conversation.provider);
    const agentLoop = new AgentLoop(provider, this.toolRegistry, this.messageRepo);

    // 4. Run Loop with Skill Context
    const basePrompt = "You are TakClaw, a personal AI assistant running locally. You are helpful, precise, and can access local files via tools.";
    const systemPrompt = this.skillExecutor.preparePrompt(basePrompt, selectedSkill || undefined);

    return await agentLoop.run(conversationId, text, systemPrompt, onUpdate);
  }
}
