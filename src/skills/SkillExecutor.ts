import { Skill } from './SkillLoader';

export class SkillExecutor {
  public preparePrompt(basePrompt: string, selectedSkill?: Skill): string {
    if (!selectedSkill) {
      return basePrompt;
    }

    return `${basePrompt}

---
SKILL CONTEXT:
You are currently using the skill: ${selectedSkill.metadata.name}
Description: ${selectedSkill.metadata.description}

SKILL GUIDELINES:
${selectedSkill.content}
---`;
  }
}
