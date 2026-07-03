export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function formatDuration(ms) {
  if (ms < 1000) return `${ms.toFixed(0)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function generateFileName(name) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  if (!name || name.trim() === '') {
    return `unnamed_migration_${timestamp}.sql`;
  }
  const safe = name.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();
  return `${timestamp}_${safe}.sql`;
}

export function bar(ratio, width = 20) {
  const filled = Math.round(ratio * width);
  return '█'.repeat(filled) + '░'.repeat(width - filled);
}

export function formatPercent(value) {
  return `${(value * 100).toFixed(0)}%`;
}

export function estimateInputTokens(requests, usedContext, argHintEnabled) {
  let total = 0;
  for (const req of requests) {
    let tokens = 50;
    if (req.name) tokens += req.name.length * 2;
    else tokens += 20;
    if (usedContext) {
      for (const ctx of req.contextHistory) {
        tokens += JSON.stringify(ctx).length * 1.5;
      }
    }
    if (!argHintEnabled && !req.name) {
      tokens += 30;
    }
    total += tokens;
  }
  return Math.round(total);
}
