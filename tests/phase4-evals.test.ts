import { describe, it, expect } from 'vitest';
import { runEvaluation } from '../evals/run-eval';

describe('Phase 4 - Golden Utterance Evaluation Suite (60+ Cases)', () => {
  it('should meet accuracy targets across 60 golden Indian Hinglish test cases', async () => {
    const metrics = await runEvaluation();

    expect(metrics.amountAcc).toBeGreaterThanOrEqual(90);
    expect(metrics.dateAcc).toBeGreaterThanOrEqual(90);
    expect(metrics.catAcc).toBeGreaterThanOrEqual(85);
    expect(metrics.typeAcc).toBeGreaterThanOrEqual(90);
  }, 30000);
});
