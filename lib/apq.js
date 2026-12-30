// America's Pub Quiz: statewide event list and the free answer page.
import { decode, lines, clock, miles, show, nearest, MONTHS, TOWNS } from './util.js';

export function parseEvents(html) {
  const out = [], seen = new Set();
  let from = 0;
  for (const m of html.matchAll(/href="[^"]*\/event\/[^"]*?(\d{4}-\d\d-\d\d)-\d+"/g)) {
    const chunk = html.slice(from, m.index).replace(/<[^>]*$/, '');
    from = m.index + m[0].length;
    if (seen.has(m[0])) continue;
    seen.add(m[0]);
    const L = lines(chunk.replace(/^[^<]*>/, '')), t = L.findIndex(l => /\d:\d\d\s*[ap]m$/i.test(l));
    const w = L.findIndex((l, i) => i > t && /, WI$/.test(l));
    if (t < 0 || w < 0) continue;
    const town = L[w].replace(/, WI$/, '');
    if (!TOWNS[town]) continue;
    const title = chunk.match(/<h3 class="card-title">([\s\S]*?)<\/h3>/), type = chunk.match(/venue-card-show-type[^"]*">([\s\S]*?)<\/span>/);
    const street = L[w - 1].replace(/,\s*(Dr|St|Ave|Rd)\b/, ' $1');
    const reason = L.map(l => l.match(/\bcancell?ed\b:?\s*(.*)/i)).find(Boolean);
    const kind = type ? decode(type[1]).trim() : 'Trivia';
    out.push(show({
      date: m[1], co: 'apq', time: clock(L[t]), name: title ? decode(title[1]).trim() : L[t + 1], street, town, mi: miles(street, town), kind,
      off: reason ? reason[1] || 'Canceled' : /class="[^"]*\bcancell?ed\b/i.test(chunk) ? 'Canceled' : ''
    }));
  }
  return out;
}

export function parseAnswer(html, today) {
  const i = html.indexOf('free-answer-card');
  if (i < 0) return {};
  const L = lines(html.slice(i, i + 1500).replace(/^[^>]*>/, ''));
  const d = L[0]?.match(/(\w+) (\d{1,2})(?:st|nd|rd|th)?$/), month = d ? MONTHS.indexOf(d[1].toLowerCase()) : -1;
  return month < 0 || !L[1] || /not available|check back|no free/i.test(L[1]) ? {} : { [nearest(month + 1, +d[2], today)]: L[1] };
}

export async function apq(get, dates) {
  const [ev, ans] = await Promise.allSettled([
    get('https://americaspubquiz.com/events/wisconsin').then(parseEvents),
    get('https://americaspubquiz.com/free-answer').then(h => parseAnswer(h, dates[0]))
  ]);
  const problems = [];
  if (!ev.value?.length) problems.push('schedule');
  if (!ans.value || !Object.keys(ans.value).length) problems.push('free answers');
  return { shows: (ev.value || []).filter(s => dates.includes(s.date)), answers: ans.value || {}, problems };
}
