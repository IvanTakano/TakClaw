import fs from 'fs';
import path from 'path';
import { BaseTool } from './ToolRegistry';

export class ReadFileTool extends BaseTool {
  name = 'read_file';
  description = 'Reads the content of a file on the local filesystem.';
  parameters = {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'The relative path to the file from the project root.'
      }
    },
    required: ['path']
  };

  async execute(args: { path: string }): Promise<string> {
    const fullPath = path.join(process.cwd(), args.path);
    if (!fs.existsSync(fullPath)) {
      return `Error: File not found at ${args.path}`;
    }
    try {
      return fs.readFileSync(fullPath, 'utf8');
    } catch (error: any) {
      return `Error reading file: ${error.message}`;
    }
  }
}

export class CreateFileTool extends BaseTool {
  name = 'create_file';
  description = 'Creates a new file with the specified content.';
  parameters = {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'The relative path where the file should be created.'
      },
      content: {
        type: 'string',
        description: 'The content to write to the file.'
      }
    },
    required: ['path', 'content']
  };

  async execute(args: { path: string, content: string }): Promise<string> {
    const fullPath = path.join(process.cwd(), args.path);
    const dir = path.dirname(fullPath);
    
    try {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(fullPath, args.content, 'utf8');
      return `File created successfully at ${args.path}`;
    } catch (error: any) {
      return `Error creating file: ${error.message}`;
    }
  }
}

export class ListDirTool extends BaseTool {
  name = 'list_dir';
  description = 'Lists contents of a directory on the local filesystem.';
  parameters = {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'The relative path to the directory.'
      }
    },
    required: ['path']
  };

  async execute(args: { path: string }): Promise<string> {
    const fullPath = path.join(process.cwd(), args.path);
    if (!fs.existsSync(fullPath)) {
      return `Error: Directory not found at ${args.path}`;
    }
    if (!fs.statSync(fullPath).isDirectory()) {
      return `Error: ${args.path} is not a directory.`;
    }
    try {
      const items = fs.readdirSync(fullPath).map(item => {
        const isDir = fs.statSync(path.join(fullPath, item)).isDirectory();
        return `${item}${isDir ? '/' : ''}`;
      });
      return items.join('\n') || '(Directory is empty)';
    } catch (error: any) {
      return `Error listing directory: ${error.message}`;
    }
  }
}

export class DeleteFileTool extends BaseTool {
  name = 'delete_file';
  description = 'Deletes a file from the local filesystem.';
  parameters = {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'The relative path to the file to delete.'
      }
    },
    required: ['path']
  };

  async execute(args: { path: string }): Promise<string> {
    const fullPath = path.join(process.cwd(), args.path);
    if (!fs.existsSync(fullPath)) {
      return `Error: File not found at ${args.path}`;
    }
    if (fs.statSync(fullPath).isDirectory()) {
      return `Error: Cannot delete directory via delete_file. Refusing to delete ${args.path}.`;
    }
    try {
      fs.unlinkSync(fullPath);
      return `File deleted successfully: ${args.path}`;
    } catch (error: any) {
      return `Error deleting file: ${error.message}`;
    }
  }
}

export class EditFileTool extends BaseTool {
  name = 'edit_file';
  description = 'Replaces a specific block of text in a file with new content.';
  parameters = {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'The relative path to the file.'
      },
      oldText: {
        type: 'string',
        description: 'The exact block of text to search for and replace.'
      },
      newText: {
        type: 'string',
        description: 'The new text to insert instead.'
      }
    },
    required: ['path', 'oldText', 'newText']
  };

  async execute(args: { path: string, oldText: string, newText: string }): Promise<string> {
    const fullPath = path.join(process.cwd(), args.path);
    if (!fs.existsSync(fullPath)) {
      return `Error: File not found at ${args.path}`;
    }
    try {
      const content = fs.readFileSync(fullPath, 'utf8');
      if (!content.includes(args.oldText)) {
        return `Error: Could not find exact text match in ${args.path}. Please ensure the oldText is provided exactly as it is in the file.`;
      }
      const newContent = content.replace(args.oldText, args.newText);
      fs.writeFileSync(fullPath, newContent, 'utf8');
      return `File ${args.path} updated successfully.`;
    } catch (error: any) {
      return `Error editing file: ${error.message}`;
    }
  }
}
