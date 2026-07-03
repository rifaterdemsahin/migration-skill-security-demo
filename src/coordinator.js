import { WORKLOAD } from './domain.js';

export class Coordinator {
  constructor(skill) {
    this.skill = skill;
    this.naive = skill.name === 'NaiveSkill';
  }

  async runAll() {
    const allResults = [];
    const startTime = Date.now();

    for (const request of WORKLOAD) {
      try {
        const result = await this.skill.process(request);
        allResults.push(result);
      } catch (err) {
        allResults.push({
          status: 'crashed',
          files: [],
          errors: [err],
          warnings: [],
          metrics: {
            nameProvided: false,
            contextLeakage: false,
            destructiveActions: 0,
            toolsAccessed: 0,
            totalTokensConsumed: 0,
          },
        });
      }
    }

    const elapsed = Date.now() - startTime;
    const aggregated = this._aggregate(allResults);

    return {
      results: allResults,
      elapsed,
      ...aggregated,
    };
  }

  _aggregate(results) {
    let totalRequests = results.length;
    let successes = 0;
    let failures = 0;
    let partials = 0;
    let totalErrors = 0;
    let totalWarnings = 0;
    let filesCreated = 0;
    let contextLeakages = 0;
    let destructiveActions = 0;
    let totalTokens = 0;
    let coordinatorInterventions = 0;

    for (const r of results) {
      if (r.status === 'success') successes++;
      else if (r.status === 'failure') failures++;
      else if (r.status === 'degraded') partials++;
      else if (r.status === 'partial') partials++;

      totalErrors += r.errors ? r.errors.length : 0;
      totalWarnings += r.warnings ? r.warnings.length : 0;
      filesCreated += r.files ? r.files.length : 0;

      const m = r.metrics || {};
      if (m.contextLeakage) contextLeakages++;
      if (m.destructiveActions) destructiveActions += m.destructiveActions;
      totalTokens += m.totalTokensConsumed || 0;
      if (r.status === 'crashed' || (r.errors && r.errors.length > 0)) {
        coordinatorInterventions++;
      }
    }

    return {
      totalRequests,
      successes,
      failures,
      partials,
      totalErrors,
      totalWarnings,
      filesCreated,
      contextLeakages,
      destructiveActions,
      totalTokens,
      coordinatorInterventions,
      successRate: totalRequests > 0 ? successes / totalRequests : 0,
    };
  }
}
