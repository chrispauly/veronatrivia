import test from 'node:test';
import assert from 'node:assert/strict';
import { splitAddress, usDate, clock, addDays, miles } from '../lib/util.js';
import { parseClues, happensOn, parseHome, applyHome, sameVenue, parseCalendar } from '../lib/premier.js';
import { parseEvents, parseAnswer } from '../lib/apq.js';
import { parseDreamDay } from '../lib/dreamday.js';
import { parseItems } from '../lib/quizmaster.js';
import { collect } from '../api/trivia.js';

const dates = Array.from({ length: 14 }, (_, i) => addDays('2026-12-29', i));
const p = a => a.map(l => `<p><span>${l}</span></p>`).join('');

test('helpers', () => {
  assert.equal(usDate('12/29/26'), '2026-12-29');
  assert.equal(usDate('1/2', '2026-12-29'), '2027-01-02');
  assert.equal(clock('| Free | 7 PM |'), '19:00');
  assert.equal(clock('Tuesday January 5 7:30pm'), '19:30');
  assert.deepEqual(splitAddress('807 River Street Belleville, WI 53508 '), { street: '807 River Street', town: 'Belleville', zip: '53508' });
  assert.equal(miles('503 W Verona Ave', 'Verona'), 0);
});

const clues = '<ul data-current-context="{ &quot;userItems&quot;: [ { &quot;title&quot;: &quot;Tuesday 12/29/2026&quot;, &quot;description&quot;: &quot;x&quot;, &quot;button&quot;: { &quot;buttonText&quot;: &quot;Steroids (Megamix)&quot; } }, { &quot;title&quot;: &quot;Sunday 01/03/2027&quot;, &quot;button&quot;: { &quot;buttonText&quot;: &quot;N/A&quot; } } ] }">';
const home = p(['Today’s Shows: ', 'Tuesday', '12/29/2026', 'TRIVIA SHOWS:', '6:30pm ~ The Kickback (Middleton)', '7:00pm ~ Longtable Beer Café (Middleton)', 'BINGO SHOWS:', '6:30pm ~ Spartan Bowl (McFarland) BINGO', 'PRIVATE SHOWS:', 'N/A', 'SHOWS OFF TONIGHT:', '7:00pm ~ Bowl-A-Vard (Madison - East)', 'DAILY CLUE']);
const ev = (name, date, o = {}) => ({ name, start: { date, time: '18:30' }, eventType: ['t'], location: ['l'], repeatPeriod: 'weeklyOn', repeatEnds: 'never', repeatInterval: 1, exceptions: [], ...o });
const settings = { eventTypes: [{ id: 't', name: 'Trivia' }, { id: 'p', name: 'Private Event' }], locations: [{ id: 'l', address: '7622 Lisa Lane, Middleton, WI 53562' }],
  events: [ev('Kickback Bar', '2025-01-07'), ev('Bowl-A-Vard', '2025-01-07'), ev('Longtable Beer Cafe', '2025-01-07'), ev('Moxy Madison', '2025-01-07'), ev('Secret', '2025-01-07', { eventType: ['p'] }), ev('Hidden', '2025-01-07', { visible: false })] };

test('Premier: clues, repeats and tonight’s changes', () => {
  assert.deepEqual(parseClues(clues), { '2026-12-29': 'Steroids (Megamix)' });
  const stale = ev('Boneyard', '2025-01-03', { repeatWeeklyOnDays: ['we'], repeatEnds: 'onDate', repeatEndsDate: { date: '2025-02-01' } });
  assert.ok(happensOn(stale, '2027-01-01') && !happensOn(stale, '2026-12-30'));
  const biweekly = ev('FIVE', '2026-05-26', { repeatPeriod: 'custom', repeatFrequency: 'weekly', repeatInterval: 2, repeatWeeklyOnDays: ['tu'] });
  assert.ok(happensOn(biweekly, '2027-01-05') && !happensOn(biweekly, '2026-12-29') && !happensOn(biweekly, '2027-01-12'));
  assert.ok(happensOn(ev('Camp', '2026-03-31', { repeatPeriod: 'lastDayInMonth' }), '2026-12-29'));
  assert.ok(!happensOn(ev('Skip', '2026-12-05', { exceptions: [{ type: 'skip', originalDate: 1798329600000 }] }), '2026-12-26'));
  assert.ok(sameVenue('VFW Post 1318', 'VFW Post 1318 (Ski Lane)') && !sameVenue('VFW Post 1318', 'VFW Post 7591'));
  const s = applyHome(parseCalendar(settings, dates), parseHome(home)).filter(x => x.date === '2026-12-29');
  const by = n => s.find(x => x.name === n);
  assert.equal(s.length, 5);
  assert.ok(!by('Kickback Bar').off && !by('Kickback Bar').note && !by('Longtable Beer Cafe').note);
  assert.equal(by('Bowl-A-Vard').off, 'Off tonight');
  assert.match(by('Moxy Madison').note, /call first/);
  assert.equal(by('Spartan Bowl').kind, 'Bingo');
});

const card = (slug, name, when, street, town, off = '', type = 'Trivia') => `<div class="card venue-card ${off ? 'canceled' : ''}">${off ? `<div class="card-header canceled-label">Canceled: ${off}</div>` : ''}<img alt="${name} Logo"><h3 class="card-title">${name}</h3><span class="text-uppercase venue-card-show-type alternate">${type}</span><p class="h5">${when}</p><address><p>${street}</p><p>${town}</p></address><a href="https://americaspubquiz.com/event/${slug}" class="btn">Learn More</a></div>`;
const row = '<tr class="data-row "><td>Wednesday January 6th<br> 7:00pm </td><td> Sugar River Pizza (Verona) </td><td> 957 Liberty Dr.<br> Verona, WI </td><td><a href="https://americaspubquiz.com/event/sugar-river-2027-01-06-1017238" class="btn">Learn More</a></td></tr>';
const events = '<div><a href="/x">Menu</a></div>' + card('monks-2026-12-31-1', 'Monk&#039;s Bar &amp; Grill', 'Thursday December 31 6:00pm', '8313 Murphy Dr', 'Middleton, WI', 'Holiday') + card('hop-2026-12-31-2', 'Hop Haus - Verona', 'Thursday December 31 6:30pm', '231 South Main Street', 'Verona, WI') + card('far-2026-12-31-3', 'Far', 'Thursday December 31 6:30pm', '1 A St', 'Milwaukee, WI') + card('rock-2027-01-05-4', 'The Rock', 'Tuesday January 5 7:00pm', '920 W Main St', 'Sun Prairie, WI', '', 'Music Bingo') + row;
const answer = '<div class="card free-answer-card mx-auto"><div class="card-title">Tuesday, December 29th</div><div class="card-text"> <span class="text-white">Kickboxing</span></div></div>';

test('America’s Pub Quiz: cancellations stay with the right bar', () => {
  const s = parseEvents(events);
  assert.deepEqual(s.map(x => [x.date, x.time, x.name, x.town, x.kind, x.off]), [
    ['2026-12-31', '18:00', 'Monk\'s Bar & Grill', 'Middleton', 'Trivia', 'Holiday'], ['2026-12-31', '18:30', 'Hop Haus - Verona', 'Verona', 'Trivia', ''],
    ['2027-01-05', '19:00', 'The Rock', 'Sun Prairie', 'Music Bingo', ''], ['2027-01-06', '19:00', 'Sugar River Pizza (Verona)', 'Verona', 'Trivia', '']]);
  assert.deepEqual(parseAnswer(answer, '2026-12-29'), { '2026-12-29': 'Kickboxing' });
});

const dream = '<h4>doundrins distilling</h4>' + p(['FREE ANSWER - WEDNESDAY  12/30/26 - Little Nero&#x27;s Pizza', 'We host general knowledge trivia every Thursday at Doundrins!  Scroll down further to see more!'])
  + '<h4>music bingo thursdays</h4><h4>starkweather brewing</h4>' + p(['Every Thursday at Starkweather Brewing', 'There will be two separate games, one at 6:30 and one at 7:30, with multiple chances to win.', 'NO MUSIC BINGO ON 12/24 OR 12/31', '1/7/2027 Cheers to the New Year'])
  + '<h3>WEEKLY Trivia Shows</h3><h4>Great Dane Eastside</h4><div role="presentation" aria-hidden="true">sconnie bar</div>' + p(['| Tuesday nights at <a href="#">Great Dane Eastside</a> | Free to play | 7:30 PM | $30/20/10 |&nbsp;', 'FREE ANSWER - TUESDAY 12/29/26 - Panucci\'s Pizza'])
  + '<h4>sconnie bar</h4>' + p(['| Wednesday nights at Sconnie Bar | Free to play | 8 PM |', 'NO TRIVIA -  WEDNESDAY 12/30/26 ']) + '<h4>Doundrins Distilling</h4>' + p([' | Thursday nights at Doundrins | Free to play | 7 PM |', 'NO TRIVIA - THURSDAY 12/24/26 OR 12/31/26']);

test('Dream Day: weekly shows, nights off, theme night, answers', () => {
  const { shows, answers } = parseDreamDay(dream, dates);
  assert.deepEqual(answers, { '2026-12-30': 'Little Nero\'s Pizza', '2026-12-29': 'Panucci\'s Pizza' });
  const on = d => shows.filter(s => s.date === d).map(s => [s.name, s.time, s.kind, !!s.off]);
  assert.deepEqual(on('2026-12-29'), [['Great Dane Eastside', '19:30', 'Trivia', false]]);
  assert.deepEqual(on('2026-12-30'), [['Sconnie Bar', '20:00', 'Trivia', true], ['Doundrins Distilling', '', 'Theme trivia', false]]);
  assert.deepEqual(on('2026-12-31'), [['Starkweather Brewing', '18:30', 'Music bingo', true], ['Doundrins Distilling', '19:00', 'Trivia', true]]);
  assert.equal(shows.find(s => s.date === '2027-01-07').note, 'Cheers to the New Year');
});

const items = [{ summary: 'Baldwin Street Grille (Madison, WI)', location: 'Baldwin Street Grille, 1304 E Washington Ave, Madison, WI 53703, USA', start: { dateTime: '2026-12-29T19:00:00-06:00' } },
  { summary: '🎶 TUNEMASTER: On Tap (Milwaukee, WI)', location: 'On Tap, 1203 N 10th St, Milwaukee, WI 53205, USA', start: { dateTime: '2026-12-29T19:00:00-06:00' } }, { summary: '2026 Trivia Week', start: { date: '2026-12-27' } }];
test('Quizmaster: nearby events only', () => {
  const s = parseItems(items);
  assert.equal(s.length, 1);
  assert.deepEqual([s[0].name, s[0].street, s[0].town, s[0].time], ['Baldwin Street Grille', '1304 E Washington Ave', 'Madison', '19:00']);
});

export const fake = async url => {
  if (url.includes('daily-clues')) return clues;
  if (url.includes('elfsight')) return JSON.stringify({ data: { widgets: { 'af98db44-6399-4335-90d5-1effb3cf40ec': { data: { settings } } } } });
  if (url.includes('wipremier')) return home;
  if (url.includes('events/wisconsin')) return events;
  if (url.includes('free-answer')) return answer;
  if (url.includes('dreamday')) return dream;
  if (url.includes('googleapis')) return JSON.stringify({ items });
  throw new Error('unexpected ' + url);
};
test('one broken site does not take down the rest', async () => {
  process.env.GOOGLE_CALENDAR_API_KEY = 'test';
  const all = await collect(fake, '2026-12-29');
  assert.deepEqual(all.problems, {});
  assert.deepEqual(Object.keys(all.days[0].answers).sort(), ['apq', 'dreamday', 'premier']);
  const some = await collect(u => u.includes('dreamday') ? Promise.reject(new Error('down')) : fake(u), '2026-12-29');
  assert.deepEqual(some.problems, { dreamday: 'schedule' });
  assert.ok(some.days[0].events.length > 3);
});
