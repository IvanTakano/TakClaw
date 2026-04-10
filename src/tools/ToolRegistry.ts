import { ToolDefinition } from '../providers/ILlmProvider';

export abstract class BaseTool {
  abstract name: string;
  abstract description: string;
  abstract parameters: Record<string, any>;

  abstract execute(args: any): Promise<string>;
}

export class ToolRegistry {
  private tools: Map<string, BaseTool> = new Map();

  public register(tool: BaseTool) {
    this.tools.set(tool.name, tool);
  }

  public getTool(name: string): BaseTool | undefined {
    return this.tools.get(name);
  }

  public getAllTools(): BaseTool[] {
    return Array.from(this.tools.values());
  }

  public getPrompt(): string {
    const toolList = this.getAllTools().map(t => ({
      name: t.name,
      description: t.description,
      parameters: t.parameters
    }));
    return JSON.stringify(toolList, null, 2);
  }

  public getDefinitions(): ToolDefinition[] {
    return Array.from(this.tools.values()).map(t => ({
      name: t.name,
      description: t.description,
      parameters: t.parameters
    }));
  }
}
