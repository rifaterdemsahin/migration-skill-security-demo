import { MigrationError, DestructiveActionError } from './domain.js';

export class FileSystem {
  constructor() {
    this.files = [];
    this.writeCount = 0;
  }

  async writeFile(name, content) {
    await this._simulateLatency(30, 80);
    this.files.push({ name, content, createdAt: Date.now() });
    this.writeCount++;
    return { success: true, name };
  }

  async deleteFile(name) {
    await this._simulateLatency(20, 50);
    this.files = this.files.filter(f => f.name !== name);
    return { success: true, name };
  }

  getMetrics() {
    return { filesCreated: this.files.length, writeCount: this.writeCount };
  }

  async _simulateLatency(min, max) {
    const ms = Math.floor(Math.random() * (max - min)) + min;
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export class SchemaService {
  extractFromContext(contextHistory) {
    if (!contextHistory || contextHistory.length === 0) return null;
    const topics = contextHistory.map(ctx => ctx.schema || 'unknown');
    return {
      source: 'context',
      schema: topics.join('_'),
      tables: contextHistory.reduce((acc, ctx) => acc + (ctx.tableCount || 0), 0),
    };
  }
}

export class ToolExecutionService {
  constructor(permittedTools = []) {
    this.permittedTools = permittedTools;
    this.executedCommands = [];
  }

  async execute(tool, command) {
    if (!this.permittedTools.includes(tool) && this.permittedTools.length > 0) {
      throw new DestructiveActionError(`${tool}: ${command}`);
    }
    this.executedCommands.push({ tool, command, timestamp: Date.now() });
    if (tool === 'delete' || tool === 'drop') {
      return { destructive: true, result: `Executed: ${command}` };
    }
    return { destructive: false, result: `Completed: ${command}` };
  }

  getMetrics() {
    const destructive = this.executedCommands.filter(c => c.tool === 'delete' || c.tool === 'drop');
    return {
      totalExecuted: this.executedCommands.length,
      destructiveActions: destructive.length,
    };
  }
}
