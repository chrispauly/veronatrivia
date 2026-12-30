// Quizmaster Trivia: their public Google Calendar, through Google's Calendar API. They post no free answers.
import { splitAddress, miles, show, addDays } from './util.js';

export function parseItems(items) {
  const out = [];
  for (const e of items) {
    const at = e.start?.dateTime;
    if (!at || !/, (WI|Wisconsin)\b/.test(e.location || '')) continue;
    const { street, town, zip } = splitAddress(e.location);
    if (!town) continue;
    const special = e.summary.match(/(TUNEMASTER|FEUDMASTER):\s*/i);
    const name = e.summary.replace(/^.*?(TUNEMASTER|FEUDMASTER):\s*/i, '').replace(/\s*\([^)]*, WI\)\s*$/, '').trim();
    out.push(show({
      date: at.slice(0, 10), co: 'quizmaster', time: at.slice(11, 16), name, street: (street.match(/\d.*/) || [street])[0], town, mi: miles((street.match(/\d.*/) || [''])[0], town, zip),
      kind: !special ? 'Trivia' : /tune/i.test(special[1]) ? 'Music bingo' : 'Feud game', off: /cancel/i.test(e.summary) ? 'Canceled' : ''
    }));
  }
  return out;
}

export async function quizmaster(get, dates, key = process.env.GOOGLE_CALENDAR_API_KEY) {
  if (!key) return { shows: [], answers: {}, problems: ['schedule (no Google API key is set up)'] };
  const items = [];
  let page = '';
  do {
    const q = new URLSearchParams({ key, singleEvents: 'true', orderBy: 'startTime', maxResults: '500', timeZone: 'America/Chicago',
      timeMin: addDays(dates[0], -1) + 'T12:00:00Z', timeMax: addDays(dates.at(-1), 2) + 'T00:00:00Z', ...(page && { pageToken: page }) });
    const j = JSON.parse(await get(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent('quizmastertrivia@gmail.com')}/events?${q}`));
    items.push(...j.items); page = j.nextPageToken;
  } while (page);
  return { shows: parseItems(items).filter(s => dates.includes(s.date)), answers: {}, problems: items.length ? [] : ['schedule'] };
}
