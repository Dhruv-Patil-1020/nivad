import assert from 'node:assert/strict';
import test from 'node:test';
import { recommend } from './eval-cascade.mjs';

function stack(falseAcceptRate) {
  return {
    status: 'completed',
    intendedRecall: 1,
    distractorFalseAcceptRate: falseAcceptRate,
    missedVocalizations: 0,
  };
}

test('10% Level, 50% YAMNet, and 30% Personal does not recommend Personal or PASS', () => {
  const verdict = recommend(
    {
      level: stack(0.1),
      yamnet: stack(0.5),
      personal: stack(0.3),
    },
    null,
  );
  assert.notEqual(verdict.empirical, 'PASS');
  assert.equal(verdict.empirical, 'FAIL');
  assert.doesNotMatch(verdict.recommendation, /personal layer cut false accepts/i);
  assert.match(verdict.recommendation, /Level-only/);
});

test('a personal stack is PASS only when it beats both simpler stacks', () => {
  const verdict = recommend(
    {
      level: stack(0.4),
      yamnet: stack(0.2),
      personal: stack(0.05),
    },
    null,
  );
  assert.equal(verdict.empirical, 'PASS');
  assert.match(verdict.recommendation, /personal layer/i);
});

test('zero true positives is INSUFFICIENT_SIGNAL and never PASS', () => {
  const none = {
    status: 'completed',
    intendedRecall: 0,
    distractorFalseAcceptRate: 0.5,
    missedVocalizations: 36,
    tp: 0,
  };
  const verdict = recommend(
    {
      level: none,
      yamnet: none,
      personal: { ...none, distractorFalseAcceptRate: 0 },
    },
    null,
  );
  assert.equal(verdict.empirical, 'INSUFFICIENT_SIGNAL');
  assert.notEqual(verdict.empirical, 'PASS');
  assert.match(verdict.recommendation, /zero true positives/i);
});

test('YAMNet is recommended when it beats Level-only and Personal does not beat YAMNet', () => {
  const verdict = recommend(
    {
      level: stack(0.4),
      yamnet: stack(0.15),
      personal: stack(0.25),
    },
    null,
  );
  assert.equal(verdict.empirical, 'PASS');
  assert.match(verdict.recommendation, /Level\+YAMNet/);
  assert.doesNotMatch(verdict.recommendation, /personal layer cut false accepts/i);
});
