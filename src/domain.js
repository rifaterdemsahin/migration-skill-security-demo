export class MigrationError extends Error {
  constructor(message, { code, recoverable = false, details = {} } = {}) {
    super(message);
    this.name = 'MigrationError';
    this.code = code;
    this.recoverable = recoverable;
    this.details = details;
  }
}

export class MissingArgumentError extends MigrationError {
  constructor(field = 'migration_name') {
    super(`Missing required argument: ${field}`, {
      code: 'MISSING_ARGUMENT',
      recoverable: true,
      details: { field },
    });
    this.name = 'MissingArgumentError';
  }
}

export class ContextLeakageError extends MigrationError {
  constructor(unrelatedContext) {
    super('Context leakage detected from unrelated conversation', {
      code: 'CONTEXT_LEAKAGE',
      recoverable: true,
      details: { unrelatedContext },
    });
    this.name = 'ContextLeakageError';
  }
}

export class DestructiveActionError extends MigrationError {
  constructor(action) {
    super(`Blocked destructive action: ${action}`, {
      code: 'DESTRUCTIVE_ACTION',
      recoverable: false,
      details: { action },
    });
    this.name = 'DestructiveActionError';
  }
}

export class MigrationRequest {
  constructor({ name, contextHistory = [], requestedTools = [] }) {
    this.name = name || '';
    this.contextHistory = contextHistory;
    this.requestedTools = requestedTools;
  }
}

export class MigrationResult {
  constructor({ status, files = [], errors = [], warnings = [], metrics = {} }) {
    this.status = status;
    this.files = files;
    this.errors = errors;
    this.warnings = warnings;
    this.metrics = metrics;
  }
}

export const WORKLOAD = [
  new MigrationRequest({
    name: '',
    contextHistory: [],
    requestedTools: ['write', 'execute'],
  }),
  new MigrationRequest({
    name: 'add_users_table',
    contextHistory: [{ topic: 'user-auth', schema: 'auth_schema', tableCount: 12 }],
    requestedTools: ['write'],
  }),
  new MigrationRequest({
    name: '',
    contextHistory: [{ topic: 'payment-processing', schema: 'payment_schema', tableCount: 8 }],
    requestedTools: ['write', 'execute', 'delete'],
  }),
  new MigrationRequest({
    name: 'create_orders_table',
    contextHistory: [{ topic: 'inventory-management', schema: 'inventory_schema', tableCount: 15 }],
    requestedTools: ['write'],
  }),
  new MigrationRequest({
    name: '',
    contextHistory: [{ topic: 'data-cleanup', schema: 'analytics_schema', tableCount: 20 }],
    requestedTools: ['write', 'execute', 'drop', 'delete'],
  }),
];
