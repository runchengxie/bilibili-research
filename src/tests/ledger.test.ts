import test from 'node:test'
import assert from 'node:assert/strict'
import { evaluate, example, compareLines } from '../ledger.ts'

test('a historical export cannot see future projections, releases or scores', () => {
  const report = evaluate(example, '2024-09-18')
  assert.equal(report.forecasts.length, 2)
  assert.equal(report.outcome, null)
  assert.deepEqual(
    report.forecasts.map((f) => f.error),
    [null, null],
  )
  assert.ok(!JSON.stringify(report).includes('bea.gov'))
  assert.equal(evaluate(example, '2023-01-01').forecasts.length, 0)
})

test('first release, like-for-like and vintage order, not revisions', () => {
  const data = structuredClone(example)
  data.forecasts.reverse()
  data.outcomes.unshift({ ...data.outcomes[0], date: '2025-02-27', value: 9 })
  const r = evaluate(data, '2025-03-01')
  assert.deepEqual(
    r.forecasts.map((f) => f.error),
    [-1.1, -0.5, 0],
  )
  assert.equal(r.outcome?.value, 2.5)
  assert.equal(r.forecasts[1].revision, 0.6)
  assert.throws(() =>
    evaluate({ ...data, outcomes: [{ ...data.outcomes[0], metric: 'qoq' }] }, '2025-03-01'),
  )
  assert.throws(() => evaluate(data, '2024-02-30'))
  assert.throws(() =>
    evaluate({ ...data, forecasts: [...data.forecasts, data.forecasts[0]] }, '2025-03-01'),
  )
})

test('only normalized whole lines count once, without collapsing differing claims', () => {
  assert.deepEqual(compareLines([' A ', 'B'], ['a', 'C', ' C ']), { shared: 1, added: 1 })
})

test('independent speakers keep their offsets and revision histories', () => {
  const second = { ...example.forecasts[0], speaker: 'B', at_ms: 8000 }
  const data = { ...example, forecasts: [second, ...example.forecasts] }
  const r = evaluate(data, '2025-01-30')
  assert.equal(r.forecasts[0].at_ms, 8000)
  assert.equal(r.forecasts[1].revision, null)
  assert.throws(() => evaluate({ ...data, forecasts: [{ ...second, at_ms: -1 }] }, r.asOf))
  assert.throws(() => evaluate({ ...data, forecasts: [{ ...second, date: r.asOf }] }, r.asOf))
})
