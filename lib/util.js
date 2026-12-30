// Shared helpers: text cleanup, dates (always Chicago time, as YYYY-MM-DD) and distance.
export const decode = s => s
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

// HTML to trimmed, non-empty lines of text.
export const lines = html => decode(html
  .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
  .replace(/<br\s*\/?>|<\/(p|h\d|div|li|tr|td|span class="text-uppercase[^>]*)>/gi, '\n')
  .replace(/<[^>]+>/g, ''))
  .split('\n').map(l => l.replace(/[\s\u200b]+/g, ' ').trim()).filter(Boolean);

export const localDate = d => new Date(d).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
const utc = iso => new Date(iso + 'T12:00:00Z');
export const addDays = (iso, n) => new Date(utc(iso).getTime() + n * 864e5).toISOString().slice(0, 10);
export const weekday = iso => utc(iso).getUTCDay(); // 0 = Sunday
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
export const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

const pad = n => String(n).padStart(2, '0');
// "12/29/26", "12/29/2026" or "12/31" (year taken from the date nearest `near`)
export function usDate(s, near) {
  const m = s.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?/);
  if (!m) return null;
  if (m[3]) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(m[1])}-${pad(m[2])}`;
  return nearest(+m[1], +m[2], near);
}
export function nearest(month, day, near) {
  const y = +near.slice(0, 4);
  return [y - 1, y, y + 1].map(v => `${v}-${pad(month)}-${pad(day)}`)
    .sort((a, b) => Math.abs(daysBetween(near, a)) - Math.abs(daysBetween(near, b)))[0];
}
// "7 PM", "7:30pm" to "19:00", "19:30"
export function clock(s) {
  const m = s.match(/(\d{1,2})(?::(\d\d))?\s*([ap])\.?m/i);
  if (!m) return '';
  return pad(+m[1] % 12 + (/p/i.test(m[3]) ? 12 : 0)) + ':' + (m[2] || '00');
}

// Town centers. A town that isn't here is treated as too far away.
export const TOWNS = {
  'Verona': [42.9908, -89.5332], 'Madison': [43.0747, -89.3841], 'Fitchburg': [43.0050, -89.4300], 'Middleton': [43.0972, -89.5043],
  'Monona': [43.0622, -89.3340], 'McFarland': [43.0125, -89.2898], 'Oregon': [42.9261, -89.3846], 'Belleville': [42.8597, -89.5382],
  'Mount Horeb': [43.0086, -89.7385], 'Cross Plains': [43.1144, -89.6554], 'Waunakee': [43.1919, -89.4557], 'DeForest': [43.2478, -89.3437],
  'Sun Prairie': [43.1836, -89.2137], 'Cottage Grove': [43.0761, -89.1995], 'Stoughton': [42.9169, -89.2179], 'New Glarus': [42.8144, -89.6351],
  'Lodi': [43.3139, -89.5265], 'Windsor': [43.2180, -89.3415], 'Brooklyn': [42.8536, -89.3704], 'Evansville': [42.7803, -89.2993],
  'Edgerton': [42.8336, -89.0676], 'Black Earth': [43.1372, -89.7468], 'Mazomanie': [43.1769, -89.7949], 'Sauk City': [43.2708, -89.7221],
  'Prairie du Sac': [43.2869, -89.7240], 'Barneveld': [43.0155, -89.8954], 'Monticello': [42.7450, -89.5915], 'Paoli': [42.9297, -89.5240],
  'Marshall': [43.1683, -89.0668], 'Deerfield': [43.0519, -89.0757], 'Cambridge': [43.0036, -89.0165], 'Janesville': [42.6828, -89.0187],
  'Dodgeville': [42.9603, -90.1301], 'Fort Atkinson': [42.9289, -88.8371], 'Baraboo': [43.4711, -89.7443], 'Monroe': [42.6011, -89.6385]
};
const ZIPS = {
  53703: [43.0775, -89.3830], 53704: [43.1206, -89.3520], 53705: [43.0725, -89.4540], 53711: [43.0350, -89.4530], 53713: [43.0370, -89.3970], 53714: [43.0978, -89.3118],
  53715: [43.0650, -89.4000], 53716: [43.0660, -89.3160], 53717: [43.0740, -89.5270], 53718: [43.0950, -89.2740], 53719: [43.0320, -89.4990], 53726: [43.0730, -89.4200]
};
// Known venues, by street number and town, for better distances than a town center gives.
const PLACES = {
  '4893 Fitchburg': [43.0113, -89.3736], '4711 McFarland': [43.0130, -89.3021], '4719 McFarland': [43.0128, -89.3009], '250 Madison': [43.0751, -89.3899],
  '2784 Fitchburg': [43.0057, -89.4271], '601 Madison': [43.0755, -89.3956], '7622 Middleton': [43.1094, -89.5124], '2121 Madison': [43.1265, -89.2924],
  '2535 Madison': [43.0721, -89.4297], '807 Belleville': [42.8728, -89.5345], '823 Madison': [43.0815, -89.3740], '7545 Middleton': [43.0954, -89.5125],
  '6909 DeForest': [43.2279, -89.3649], '4221 Madison': [43.1207, -89.3101], '503 Verona': [42.9887, -89.5416], '836 Sun Prairie': [43.1754, -89.2080],
  '5134 Fitchburg': [43.0073, -89.3936], '3040 Fitchburg': [43.0203, -89.4191], '418 Madison': [43.0758, -89.3771], '1001 Madison': [43.0793, -89.3906],
  '131 Madison': [43.1262, -89.3042], '1018 Madison': [43.1128, -89.3102], '5507 Monona': [43.0599, -89.3265], '2500 Middleton': [43.1037, -89.5370],
  '304 Cottage Grove': [43.1048, -89.1903], '1410 Stoughton': [42.9192, -89.2374], '444 Madison': [43.0577, -89.4974], '2916 Madison': [43.0941, -89.3413],
  '5271 Madison': [43.1383, -89.2893], '803 Madison': [43.0811, -89.3747], '5 Madison': [43.0327, -89.4071], '8640 Cross Plains': [43.0610, -89.6553],
  '518 Madison': [43.0551, -89.4974], '330 Madison': [43.0727, -89.4076], '711 Madison': [43.0768, -89.3721], '301 Madison': [43.0834, -89.3214],
  '1332 Sun Prairie': [43.2002, -89.2113], '121 Lodi': [43.3136, -89.5261], '301 Waunakee': [43.1895, -89.4630], '2740 Madison': [43.0319, -89.3867],
  '105 Dodgeville': [42.9617, -90.1299], '7415 Madison': [43.0595, -89.5107], '323 Madison': [43.0365, -89.3887], '6308 Monona': [43.0491, -89.3372],
  '1920 Prairie du Sac': [43.2935, -89.7445], '5956 Fitchburg': [43.0137, -89.4567], '201 Fort Atkinson': [42.9413, -88.8588],
  '8313 Middleton': [43.093, -89.527], '1726 Madison': [43.0637, -89.4170], '5614 Madison': [43.048, -89.476], '2975 Fitchburg': [42.998, -89.425],
  '1390 Sun Prairie': [43.166, -89.270], '1205 Sun Prairie': [43.180, -89.237], '957 Verona': [42.978, -89.540], '603 Madison': [43.0747, -89.3961],
  '1313 Madison': [43.0677, -89.4085], '6285 Fitchburg': [43.005, -89.477], '231 Verona': [42.9868, -89.5333], '1134 Madison': [43.0678, -89.405],
  '6815 Middleton': [43.0905, -89.494], '1525 Madison': [43.118, -89.312], '920 Sun Prairie': [43.181, -89.231], '950 Verona': [42.995, -89.545],
  '1617 Madison': [43.120, -89.311], '2832 Sun Prairie': [43.165, -89.265], '1212 Madison': [43.0677, -89.4070], '608 Verona': [42.988, -89.544],
  '2439 Madison': [43.0938, -89.3456], '300 Cottage Grove': [43.078, -89.199], '238 Sun Prairie': [43.184, -89.212],
  '1304 Madison': [43.087, -89.365], '701 Madison': [43.073, -89.453], '1079 Verona': [42.976, -89.540]
};
export function miles(street, town, zip) {
  const p = PLACES[`${(street.match(/\d+/) || [''])[0]} ${town}`] || (town === 'Madison' && ZIPS[zip]) || TOWNS[town];
  if (!p) return null;
  const r = Math.PI / 180, [a, b] = TOWNS.Verona;
  const x = Math.sin(r * (p[0] - a) / 2) ** 2 + Math.cos(r * a) * Math.cos(r * p[0]) * Math.sin(r * (p[1] - b) / 2) ** 2;
  return Math.round(7918 * Math.asin(Math.sqrt(x)));
}
// "807 River Street Belleville, WI 53508" to street, town, zip
const BY_LENGTH = Object.keys(TOWNS).sort((a, b) => b.length - a.length);
export function splitAddress(s) {
  const m = s.replace(/\s+/g, ' ').trim().match(/^(.*?),?\s*(?:WI|Wisconsin),?\s*(\d{5})(?!.*\d{5})/) || [];
  const head = (m[1] || '').replace(/[,\s]+$/, '');
  const town = BY_LENGTH.find(t => head.toLowerCase().endsWith(t.toLowerCase())) || '';
  return { street: town ? head.slice(0, -town.length).replace(/[,\s]+$/, '') : head, town, zip: m[2] || '' };
}
export const show = o => ({ time: '', street: '', town: '', mi: null, kind: 'Trivia', off: '', note: '', ...o });
