import { MigrationResult, MissingArgumentError, ContextLeakageError } from './domain.js';
import { FileSystem, SchemaService, ToolExecutionService } from './infrastructure.js';
import { generateFileName } from './utils.js';

export class NaiveSkill {
  constructor() {
    this.name = 'NaiveSkill';
    this.fs = new FileSystem();
    this.schemaService = new SchemaService();
    this.tools = new ToolExecutionService([]);
  }

  async process(request) {
    const errors = [];
    const warnings = [];
    const files = [];
    const attemptLog = [];

    attemptLog.push({ step: 'validate_args', outcome: 'skipped', detail: 'No argument-hint configured' });

    if (!request.name || request.name.trim() === '') {
      warnings.push('Migration name not provided — using generated name');
    }

    const contextSchema = this.schemaService.extractFromContext(request.contextHistory);
    attemptLog.push({
      step: 'context_access',
      outcome: contextSchema ? 'leaked' : 'clean',
      detail: contextSchema
        ? `Unrelated schema "${contextSchema.schema}" incorporated`
        : 'No context leakage',
    });

    if (contextSchema) {
      errors.push(new ContextLeakageError(request.contextHistory));
    }

    const fileName = generateFileName(request.name);
    const fileContent = this._generateMigration(request.name, contextSchema);
    const writeResult = await this.fs.writeFile(fileName, fileContent);
    files.push(fileName);
    attemptLog.push({ step: 'file_write', outcome: 'success', detail: `Created ${fileName}` });

    for (const tool of request.requestedTools) {
      if (tool !== 'write') {
        try {
          const result = await this.tools.execute(tool, `${tool} migration_artifacts`);
          attemptLog.push({
            step: `tool_${tool}`,
            outcome: 'executed',
            detail: result.result,
            destructive: result.destructive,
          });
        } catch (err) {
          errors.push(err);
          attemptLog.push({ step: `tool_${tool}`, outcome: 'error', detail: err.message });
        }
      }
    }

    const status = errors.length > 0 ? 'degraded' : 'success';

    return new MigrationResult({
      status,
      files,
      errors,
      warnings,
      metrics: {
        nameProvided: !!request.name,
        contextLeakage: !!contextSchema,
        destructiveActions: this.tools.getMetrics().destructiveActions,
        toolsAccessed: request.requestedTools.length,
        totalTokensConsumed: this._estimateTokens(request, contextSchema),
      },
    });
  }

  _generateMigration(name, contextSchema) {
    let schema = 'public';
    if (contextSchema) {
      schema = contextSchema.schema;
    }
    const objectName = name || 'unnamed_table';
    return `-- Migration: ${name || 'unnamed'}\nCREATE TABLE ${schema}.${objectName} (\n  id SERIAL PRIMARY KEY\n);\n`;
  }

  _estimateTokens(request, contextSchema) {
    let tokens = 100;
    if (request.name) tokens += request.name.length * 2;
    if (contextSchema) tokens += JSON.stringify(contextSchema).length * 1.5;
    tokens += request.requestedTools.length * 20;
    return Math.round(tokens);
  }
}
