// Premier Trivia: daily clues page, calendar widget data, and tonight's list on the homepage.
import { decode, lines, usDate, localDate, addDays, weekday, daysBetween, clock, splitAddress, miles, show } from './util.js';

export function parseClues(html) {
  const out = {};
  for (const m of decode(html).matchAll(/"title":\s*"\w+day (\d{1,2}\/\d{1,2}\/\d{4})"[\s\S]*?"buttonText":\s*"((?:[^"\\]|\\.)*)"/g)) {
    const text = decode(JSON.parse(`"${m[2]}"`)).trim();
    if (text && !/^n\/?a$/i.test(text)) out[usDate(m[1])] = text;
  }
  return out;
}

const CODES = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'];
const nth = d => Math.ceil(+d.slice(8) / 7);
const lastOfMonth = d => addDays(d, 7).slice(0, 7) !== d.slice(0, 7);

export function happensOn(e, date) {
  const start = e.start.date;
  if (date < start) return false;
  if ((e.exceptions || []).some(x => x.type === 'skip' && localDate(x.originalDate) === date)) return false;
  const p = e.repeatPeriod, n = e.repeatInterval || 1;
  if (!p || p === 'noRepeat') return date === start;
  // Like the widget itself: only "custom" repeats use the weekday list, the interval and the end setting.
  // The simple presets keep old values in those fields, so they must be ignored.
  const custom = p === 'custom';
  if (custom && e.repeatEnds === 'onDate' && e.repeatEndsDate && date > e.repeatEndsDate.date) return false;
  const listed = e.repeatWeeklyOnDays?.length ? e.repeatWeeklyOnDays : [CODES[weekday(start)]];
  const matches = d => {
    const day = listed.includes(CODES[weekday(d)]);
    const weeks = Math.floor(daysBetween(addDays(start, -weekday(start)), d) / 7);
    const months = (+d.slice(0, 4) - +start.slice(0, 4)) * 12 + (+d.slice(5, 7) - +start.slice(5, 7));
    const sd = weekday(d) === weekday(start);
    if (p === 'daily') return true;
    if (p === 'weeklyOn') return sd;
    if (p === 'nthDayInMonth') return sd && nth(d) === nth(start);
    if (p === 'lastDayInMonth') return sd && lastOfMonth(d);
    if (p !== 'custom') return false;
    if (e.repeatFrequency === 'daily') return daysBetween(start, d) % n === 0;
    if (e.repeatFrequency === 'weekly') return day && weeks % n === 0;
    if (e.repeatFrequency === 'monthly') return months % n === 0 &&
      (/nth/i.test(e.repeatMonthlyOnDay) ? sd && nth(d) === nth(start) : /last/i.test(e.repeatMonthlyOnDay) ? sd && lastOfMonth(d) : d.slice(8) === start.slice(8));
    return false;
  };
  if (!matches(date)) return false;
  if (custom && e.repeatEnds === 'afterOccurrences') {
    let count = 0;
    for (let d = start; d <= date; d = addDays(d, 1)) if (matches(d)) count++;
    return count <= (e.repeatEndsOccurrences || 1);
  }
  return true;
}

export function parseCalendar(settings, dates) {
  const type = Object.fromEntries(settings.eventTypes.map(t => [t.id, t.name]));
  const place = Object.fromEntries(settings.locations.map(l => [l.id, l]));
  const out = [];
  for (const e of settings.events) {
    const kind = type[e.eventType?.[0]] || 'Trivia';
    if (e.visible === false || /private|online/i.test(kind)) continue;
    const { street, town, zip } = splitAddress(place[e.location?.[0]]?.address || '');
    const members = /\s*\((.*only.*)\)/i.exec(e.name);
    for (const date of dates) if (happensOn(e, date)) out.push(show({
      date, co: 'premier', time: e.start.time || '', kind: /no show/i.test(kind) ? 'Trivia' : kind,
      name: e.name.replace(members?.[0] || '', '').replace(/\s+BINGO$/, '').trim(),
      street, town, mi: miles(street, town, zip), off: /no show/i.test(kind) ? 'No show tonight' : '', note: members ? members[1] : ''
    }));
  }
  return out;
}

const words = s => new Set(s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[([].*/, '')
  .split(/[^a-z0-9]+/).filter(w => w && !['the', 'bar', 'and', 'grill', 'bingo', 'a'].includes(w)));
export function sameVenue(a, b) {
  const [x, y] = [words(a), words(b)].sort((p, q) => p.size - q.size);
  if (!x.size) return false;
  const hit = [...x].filter(w => y.has(w)).length;
  return hit === x.size || hit / (x.size + y.size - hit) > 0.5;
}

// Tonight's list on the homepage overrides the calendar for that one day.
export function parseHome(html) {
  const L = lines(html), i = L.findIndex(l => /^Today.s Shows/i.test(l));
  if (i < 0) return null;
  const part = L.slice(i, i + 80), date = part.map(l => /^\d+\/\d+\/\d{4}$/.test(l) && usDate(l)).find(Boolean);
  if (!date) return null;
  const on = [], off = [];
  let section = '';
  for (const l of part) {
    if (/^(DAILY CLUE|LOOKING AHEAD)/i.test(l)) break;
    if (/^[A-Z !]+:$/.test(l)) { section = l; continue; }
    const m = l.match(/^(\d{1,2}(?::\d\d)?\s*[ap]m)\s*[~–-]\s*(.+)$/i);
    if (/OFF/.test(section)) { if (!/^n\/?a$/i.test(l)) off.push({ time: m ? clock(m[1]) : '', name: m ? m[2] : l }); }
    else if (m && !/PRIVATE/.test(section)) on.push({ time: clock(m[1]), name: m[2], bingo: /BINGO/i.test(section + m[2]) });
  }
  return { date, on, off };
}

export function applyHome(shows, home) {
  if (!home || !(home.on.length + home.off.length)) return shows;
  for (const s of shows) if (s.date === home.date) {
    if (home.off.some(h => sameVenue(h.name, s.name))) s.off = s.off || 'Off tonight';
    else if (!home.on.some(h => sameVenue(h.name, s.name))) s.note = 'Not on Premier’s list for tonight, so call first';
  }
  for (const h of home.on) if (!shows.some(s => s.date === home.date && sameVenue(h.name, s.name))) {
    const town = (h.name.match(/\(([^)-]+)/) || [])[1]?.trim() || '';
    shows.push(show({ date: home.date, co: 'premier', time: h.time, name: h.name.replace(/\s*\(.*/, ''), town, mi: miles('', town), kind: h.bingo ? 'Bingo' : 'Trivia' }));
  }
  return shows;
}

const SITE = 'https://www.wipremiertrivia.com', WIDGET = 'af98db44-6399-4335-90d5-1effb3cf40ec';
export async function premier(get, dates) {
  const [clues, home, boot] = await Promise.allSettled([
    get(`${SITE}/daily-clues`).then(parseClues), get(`${SITE}/`).then(parseHome),
    get(`https://core.service.elfsight.com/p/boot/?page=${encodeURIComponent(SITE + '/calendar')}&w=${WIDGET}`)
      .then(t => parseCalendar(JSON.parse(t).data.widgets[WIDGET].data.settings, dates))
  ]);
  const shows = applyHome(boot.value || [], home.value);
  const problems = [];
  if (!boot.value?.length) problems.push('schedule');
  if (!home.value) problems.push('tonight’s cancellations');
  if (!clues.value || !Object.keys(clues.value).length) problems.push('free answers');
  return { shows, answers: clues.value || {}, problems };
}
