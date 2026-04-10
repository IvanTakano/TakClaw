import { ILlmProvider } from '../providers/ILlmProvider';
import { Skill } from './SkillLoader';

export class SkillRouter {
  constructor(private provider: ILlmProvider) {}

  public async route(userInput: string, skills: Skill[]): Promise<Skill | null> {
    if (skills.length === 0) return null;

    const skillDescriptions = skills.map(s => `- ${s.metadata.name}: ${s.metadata.description}`).join('\n');
    
    const systemPrompt = `You are a skill router. Given the user input and a list of available skills, identify if the user is requesting a specific capability described in a skill.
    
Available Skills:
${skillDescriptions}

Respond ONLY with the name of the skill that matches the user's intent. If no skill matches, respond with "null".
Example response: "prd-manager" or "null".`;

    const response = await this.provider.infer([{ role: 'user', content: userInput }], systemPrompt);
    const selectedSkillName = response.content?.trim().toLowerCase().replace(/['"]/g, '');

    if (!selectedSkillName || selectedSkillName === 'null') {
      return null;
    }

    return skills.find(s => s.metadata.name.toLowerCase() === selectedSkillName) || null;
  }
}
