import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';

export interface SkillMetadata {
  name: string;
  description: string;
  [key: string]: any;
}

export interface Skill {
  metadata: SkillMetadata;
  content: string;
  path: string;
}

export class SkillLoader {
  private skillsPath: string;

  constructor() {
    this.skillsPath = path.join(process.cwd(), '.agents', 'skills');
    if (!fs.existsSync(this.skillsPath)) {
      fs.mkdirSync(this.skillsPath, { recursive: true });
    }
  }

  public loadSkills(): Skill[] {
    const skills: Skill[] = [];
    if (!fs.existsSync(this.skillsPath)) return skills;

    const folders = fs.readdirSync(this.skillsPath);

    for (const folder of folders) {
      const folderPath = path.join(this.skillsPath, folder);
      if (!fs.statSync(folderPath).isDirectory()) continue;

      const skillMdPath = path.join(folderPath, 'SKILL.md');
      if (!fs.existsSync(skillMdPath)) continue;

      try {
        const fileContent = fs.readFileSync(skillMdPath, 'utf8');
        const { metadata, content } = this.parseSkillMarkdown(fileContent);
        
        if (metadata && metadata.name) {
          skills.push({
            metadata,
            content,
            path: folderPath
          });
        }
      } catch (error) {
        console.error(`Error loading skill from ${folder}:`, error);
      }
    }

    return skills;
  }

  private parseSkillMarkdown(fileContent: string): { metadata: SkillMetadata | null; content: string } {
    const frontmatterRegex = /^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/;
    const match = fileContent.match(frontmatterRegex);

    if (match) {
      try {
        const metadata = yaml.load(match[1]) as SkillMetadata;
        const content = match[2];
        return { metadata, content };
      } catch (e) {
        console.error('Error parsing YAML frontmatter:', e);
        return { metadata: null, content: fileContent };
      }
    }

    return { metadata: null, content: fileContent };
  }
}
