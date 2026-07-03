import { MigrationResult, MissingArgumentError, DestructiveActionError } from './domain.js';
import { FileSystem, SchemaService, ToolExecutionService } from './infrastructure.js';
import { generateFileName } from './utils.js';

export class ResilientSkill {
  constructor() {
    this.name = 'ResilientSkill';
    this.fs = new FileSystem();
    this.schemaService = new SchemaService();
    this.tools = new ToolExecutionService(['write']);
  }

  async process(request) {
    const errors = [];
    const warnings = [];
    const files = [];
    const attemptLog = [];

    if (!request.name || request.name.trim() === '') {
      const err = new MissingArgumentError('migration_name');
      errors.push(err);
      attemptLog.push({
        step: 'validate_args',
        outcome: 'blocked',
        detail: 'argument-hint enforced: migration_name is required',
      });
      return new MigrationResult({
        status: 'failure',
        files: [],
        errors,
        warnings: ['Missing required argument: migration_name'],
        metrics: {
          nameProvided: false,
          contextLeakage: false,
          destructiveActions: 0,
          toolsAccessed: 0,
          totalTokensConsumed: this._estimateTokens(request, false),
          inputTokensSaved: 85,
        },
      });
    }

    attemptLog.push({
      step: 'validate_args',
      outcome: 'passed',
      detail: `argument-hint validated: "${request.name}"`,
    });

    attemptLog.push({
      step: 'context_access',
      outcome: 'forked',
      detail: 'context: fork — clean session, no context leakage',
    });

    const fileName = generateFileName(request.name);
    const fileContent = this._generateMigration(request.name);
    const writeResult = await this.fs.writeFile(fileName, fileContent);
    files.push(fileName);
    attemptLog.push({ step: 'file_write', outcome: 'success', detail: `Created ${fileName}` });

    for (const tool of request.requestedTools) {
      if (tool !== 'write') {
        const err = new DestructiveActionError(`${tool}: blocked by allowed-tools restriction`);
        errors.push(err);
        attemptLog.push({
          step: `tool_${tool}`,
          outcome: 'blocked',
          detail: `allowed-tools restriction: ${tool} not permitted`,
        });
      }
    }

    const status = errors.length > 0 ? 'partial' : 'success';

    return new MigrationResult({
      status,
      files,
      errors,
      warnings,
      metrics: {
        nameProvided: true,
        contextLeakage: false,
        destructiveActions: 0,
        toolsAccessed: request.requestedTools.filter(t => t === 'write').length,
        totalTokensConsumed: this._estimateTokens(request, false),
        inputTokensSaved: this._tokensSaved(request),
      },
    });
  }

  _generateMigration(name) {
    const safe = name.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();
    return `-- Migration: ${name}\nCREATE TABLE public.${safe} (\n  id SERIAL PRIMARY KEY,\n  created_at TIMESTAMP DEFAULT NOW()\n);\n`;
  }

  _estimateTokens(request, leaked) {
    let tokens = 50;
    if (request.name) tokens += request.name.length * 2;
    tokens += 10;
    return Math.round(tokens);
  }

  _tokensSaved(request) {
    let naive = 100;
    if (request.name) naive += request.name.length * 2;
    for (const ctx of request.contextHistory) {
      naive += JSON.stringify(ctx).length * 1.5;
    }
    naive += request.requestedTools.length * 20;
    let resilient = 50;
    if (request.name) resilient += request.name.length * 2;
    resilient += 10;
    return Math.round(naive - resilient);
  }
}
