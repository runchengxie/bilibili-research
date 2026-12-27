// A ledger covers one target, unit and measurement convention.
type Point = { metric: string; date: string; value: number; source: string }
type Forecast = Point & { speaker: string; at_ms?: number }
export type Ledger = { metric: string; forecasts: Forecast[]; outcomes: Point[] }

const metric = 'US.realGDP.2024Q4_over_2023Q4.percent'
export const example: Ledger = {
  metric,
  forecasts: ['2023-12-13', '2024-09-18', '2024-12-18'].map((date, i) => ({
    metric,
    date,
    value: [1.4, 2, 2.5][i],
    speaker: 'FOMC SEP median',
    source:
      'https://www.federalreserve.gov/monetarypolicy/fomcprojtabl' +
      date.replaceAll('-', '') +
      '.htm',
  })),
  outcomes: [
    {
      metric,
      date: '2025-01-30',
      value: 2.5,
      source: 'https://www.bea.gov/sites/default/files/2025-01/gdp4q24-adv.pdf#page=13',
    },
  ],
}

function checkDate(d: string) {
  if (
    typeof d !== 'string' ||
    !/^\d{4}-\d\d-\d\d$/.test(d) ||
    new Date(d).toISOString().slice(0, 10) !== d
  )
    throw Error('invalid_date')
}
function nonempty(s: string) {
  return typeof s === 'string' && !!s.trim()
}
const byDate = (a: Point, b: Point) => a.date.localeCompare(b.date)
const difference = (a: number, b: number) => Number((a - b).toFixed(8))

export function evaluate(data: Ledger, asOf: string) {
  checkDate(asOf)
  if (!nonempty(data.metric) || !Array.isArray(data.forecasts) || !Array.isArray(data.outcomes))
    throw Error('invalid_ledger')
  function validate({ metric, date, value, source }: Point) {
    checkDate(date)
    if (metric !== data.metric || !Number.isFinite(value) || !nonempty(source))
      throw Error('invalid_point')
    return { metric, date, value, source }
  }
  const releases = data.outcomes.map(validate).sort(byDate)
  if (releases.some((v, i) => v.date === releases[i - 1]?.date)) throw Error('ambiguous_release')
  const outcome = releases.find((p) => p.date <= asOf) ?? null
  const last = new Map<string, Point>()
  const forecasts = data.forecasts
    .map((f) => {
      const { speaker, at_ms } = f
      if (
        !nonempty(speaker) ||
        (at_ms !== undefined && (!Number.isSafeInteger(at_ms) || at_ms < 0))
      )
        throw Error('invalid_forecast')
      return { ...validate(f), speaker, at_ms }
    })
    .filter((f) => f.date <= asOf)
    .sort(byDate)
    .map((f) => {
      const prior = last.get(f.speaker)
      if (prior?.date === f.date) throw Error('ambiguous_forecast')
      if (outcome && f.date >= outcome.date) throw Error('forecast_not_before_release')
      last.set(f.speaker, f)
      return {
        ...f,
        revision: prior ? difference(f.value, prior.value) : null,
        error: outcome ? difference(f.value, outcome.value) : null,
      }
    })
  return { schema: 'forecast-ledger/v1', metric: data.metric, asOf, forecasts, outcome }
}

export function compareLines(a: string[], b: string[]) {
  const unique = (xs: string[]) =>
    new Set(xs.map((s) => s.trim().toLowerCase().replace(/\s+/g, ' ')).filter(Boolean))
  const before = unique(a),
    after = unique(b)
  const shared = [...after].filter((line) => before.has(line)).length
  return { shared, added: after.size - shared }
}
