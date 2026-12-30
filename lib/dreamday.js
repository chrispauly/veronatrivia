// Dream Day Entertainment: one page of text with weekly shows, nights off and free answers.
import { lines, usDate, clock, miles, show, weekday, DAYS } from './util.js';

// The page gives no addresses, so they are listed here. Add new venues at the end.
const VENUES = [
  [/eddie/i, 'Eddie’s Ale House', '238 E Main St', 'Sun Prairie'], [/great dane/i, 'Great Dane Eastside', '', 'Madison', 15],
  [/i\/o/i, 'I/O Arcade Bar', '', 'Madison', 10], [/paddy mac/i, 'Paddy Mac’s Pub & Grill', '608A W Verona Ave', 'Verona'],
  [/sconnie/i, 'Sconnie Bar', '', 'Madison', 8], [/starkweather/i, 'Starkweather Brewing', '2439 Atwood Ave', 'Madison'],
  [/echo tap/i, 'Echo Tap', '', 'Madison', 9], [/doundrins/i, 'Doundrins Distilling', '300 Progress Dr, Suite F', 'Cottage Grove']
];
function venue(text) {
  const v = VENUES.find(x => x[0].test(text));
  if (!v) return { name: text.trim(), note: 'New venue, check the address' };
  return { name: v[1], street: v[2], town: v[3], mi: v[4] ?? miles(v[2], v[3]) };
}

export function parseDreamDay(html, dates) {
  const L = lines(html.replace(/<div[^>]*aria-hidden="true"[^>]*>[^<]*<\/div>/g, ''));
  const weekly = [], answers = {}, themed = [];
  let cur = null, heading = '';
  L.forEach((l, i) => {
    const w = l.match(/^\|\s*(\w+?day)s?(?: nights?)? at (.+?)\s*\|/i), b = l.match(/^MUSIC BINGO (\w+?DAY)S?$/i);
    if (w) weekly.push(cur = { day: DAYS.indexOf(w[1].toLowerCase()), ...venue(w[2]), time: clock(l), kind: 'Trivia', off: [], notes: {}, note: /21 & up/i.test(l) ? '21 and up' : '' });
    else if (b) {
      const about = L.slice(i, i + 8).join(' '), t = about.match(/\bat (\d{1,2}:\d\d)/);
      weekly.push(cur = { day: DAYS.indexOf(b[1].toLowerCase()), ...venue(L[i + 1] || ''), time: t ? clock(t[1] + ' pm') : '', kind: 'Music bingo', off: [], notes: {} });
    }
    else if (/^NO (TRIVIA|MUSIC BINGO|BINGO)/i.test(l)) for (const d of l.match(/\d{1,2}\/\d{1,2}(?:\/\d{2,4})?/g) || []) cur?.off.push(usDate(d, dates[0]));
    else if (/^FREE ANSWER/i.test(l)) {
      const m = l.match(/(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?)\s*[-–—:]\s*(.+)$/);
      if (m) { const d = usDate(m[1], dates[0]); answers[d] = m[2].trim(); themed.push([d, heading]); }
    }
    else if (cur?.kind === 'Music bingo' && /^\d{1,2}\/\d{1,2}\/\d{4} /.test(l)) cur.notes[usDate(l)] = l.replace(/^\S+ /, '');
    else if (l.length < 40 && VENUES.some(v => v[0].test(l))) { heading = l; if (cur && !venue(l).name.startsWith(cur.name)) cur = null; }
    else if (/^(UPCOMING|WEEKLY)/i.test(l)) cur = null;
  });
  const shows = [];
  for (const date of dates) {
    for (const { day, off, notes, ...v } of weekly) if (day === weekday(date))
      shows.push(show({ ...v, date, co: 'dreamday', note: notes[date] || v.note || '', off: off.includes(date) ? 'No show this week' : '' }));
    // A dated answer under a venue with no regular show that night is a one-off theme night.
    for (const [d, h] of themed) if (d === date && h && !shows.some(s => s.date === date && s.name === venue(h).name))
      shows.push(show({ ...venue(h), date, co: 'dreamday', kind: 'Theme trivia', note: 'Start time isn’t posted, check with the venue' }));
  }
  return { shows, answers };
}

export async function dreamday(get, dates) {
  const { shows, answers } = parseDreamDay(await get('https://dreamdayentertainment.com/trivia'), dates);
  return { shows, answers, problems: shows.length ? [] : ['schedule'] };
}
