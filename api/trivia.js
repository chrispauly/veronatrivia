import { localDate, addDays } from '../lib/util.js';
import { premier } from '../lib/premier.js';
import { apq } from '../lib/apq.js';
import { dreamday } from '../lib/dreamday.js';
import { quizmaster } from '../lib/quizmaster.js';

const SOURCES = { premier, apq, dreamday, quizmaster };
const DAYS_AHEAD = 14, MAX_MILES = 30;

async function get(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12000), headers: { 'user-agent': 'trivia-near-verona/1.0 (personal schedule page)' } });
  if (!r.ok) throw new Error(`${new URL(url).hostname} answered ${r.status}`); // never log the URL: it can hold the API key
  return r.text();
}

export async function collect(getter = get, today = localDate(Date.now())) {
  const dates = Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today, i));
  const days = Object.fromEntries(dates.map(d => [d, { date: d, answers: {}, events: [] }])), problems = {};
  await Promise.all(Object.entries(SOURCES).map(async ([co, source]) => {
    try {
      const r = await source(getter, dates);
      for (const [d, a] of Object.entries(r.answers)) if (days[d]) days[d].answers[co] = a;
      for (const { date, ...s } of r.shows) if (days[date] && (s.mi == null || s.mi <= MAX_MILES)) days[date].events.push(s);
      if (r.problems.length) problems[co] = r.problems.join(' and ');
    } catch (e) {
      console.error(co, e.message);
      problems[co] = 'schedule';
    }
  }));
  return { checkedAt: new Date().toISOString(), problems, days: Object.values(days) };
}

export default async function handler(req, res) {
  const data = await collect();
  // Vercel's CDN reuses a good result for 30 minutes and a partial one for 2.
  const partial = Object.values(data.problems).some(p => !p.includes('no Google API key'));
  res.setHeader('Cache-Control', `public, max-age=0, s-maxage=${partial ? 120 : 1800}`);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.statusCode = 200;
  res.end(JSON.stringify(data));
}
