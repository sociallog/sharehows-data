// 소미 프로그램(똑똑이 소미, 이름은 바뀔 수 있음) 영상 목록을 쉐어하우스 유튜브 공개 RSS에서 모아 out/somi-episodes.json 으로 씁니다. 키 없음.
// 찾는 기준(프로그램 이름과 무관): ① 똑똑이 소미 재생목록에 든 영상, 또는 ② 영상 설명에 "sharehows.com/somi" 링크가 있는 채널 영상.
// 설명에서 읽는 것: "🙋 ○○님이 맡긴 질문" → by, sharehows.com 다른 글 링크 → post (첫 번째 것).
// RSS는 최근 15편만 주므로 지난번 결과(data 브랜치)와 합쳐서 오래된 편도 남깁니다. /somi/ 허브(sh/somi-request.hbs)가 읽습니다.
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
const CH = 'UCXXBlFfsU0KpJQFdiZygqXA';
// 똑똑이 소미 재생목록(2026-11-26, 이름은 바뀔 수 있음). 이 목록의 영상은 설명 링크 없이도 소미 편으로 칩니다.
const PLAYLIST = process.env.SOMI_PLAYLIST || 'PLY6GlDIPBSFc';
const PREV = 'https://raw.githubusercontent.com/sociallog/sharehows-data/data/somi-episodes.json';
// 실제 올린 날(YouTube Data API 확인, 2026-12-29). 12-28에 지난번 결과를 못 읽어 28편 날짜가 '처음 본 시각'으로 바뀐 것을 바로잡음.
// 새 영상은 채널 RSS(최신 15편)의 published로 매번 바로잡히므로 여기 더 적을 필요 없음.
const DATES = {
  'J_UFnH2Q7U4': '2026-12-28T11:00:14Z',
  'ISWJbWH12mE': '2026-12-27T11:00:18Z',
  '0KOE5gjLYJQ': '2026-12-26T01:21:43Z',
  '2NDrnrnpnyg': '2026-12-26T11:00:31Z',
  'AilOq9YjJ5U': '2026-12-26T09:00:24Z',
  'UB1QYPuK5j8': '2026-12-24T12:42:27Z',
  '3CuzxXvMzck': '2026-12-25T10:00:27Z',
  '2k_-8qemE20': '2026-12-25T08:00:18Z',
  'nXMlwguOJ5Y': '2026-12-24T02:57:31Z',
  'v2Tc0AHY3Ug': '2026-12-23T11:11:21Z',
  '68UDkcuuAh4': '2026-12-23T06:59:50Z',
  'ZlSeckibVXk': '2026-12-22T09:00:14Z',
  'JHObVAzo84A': '2026-12-20T14:41:33Z',
  'w8y-Hq6A5R4': '2026-12-21T07:00:21Z',
  'GtJRmUXViPc': '2026-12-28T02:35:11Z',
  'SVq1PsgyoNM': '2026-12-20T09:41:43Z',
  'JKX77zNyeww': '2026-12-20T06:22:21Z',
  'pWZN9ahEEOM': '2026-12-19T13:07:01Z',
  'vT7DKPxGjl4': '2026-12-19T09:45:34Z',
  't7BqZPHKtnU': '2026-12-16T12:12:39Z',
  '9zx8rNPJMGM': '2026-12-17T07:00:05Z',
  'emcVwOUt9vk': '2026-12-13T10:11:31Z',
  's6bcs2zxOXA': '2026-12-13T12:00:00Z',
  'G8wPeXF8I2U': '2026-12-12T06:21:46Z',
  'WKqEkq642p0': '2026-12-12T02:58:13Z',
  '1YgJq03-_KE': '2026-12-11T11:55:55Z',
  'Vn0K46UjcKU': '2026-12-09T09:40:09Z',
  'yfnqJBue6p8': '2026-12-09T08:34:32Z',
};
const dec = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
mkdirSync('out', { recursive: true });
let prev = [];
for (let i = 0; i < 3 && !prev.length; i++) {
  if (i) await new Promise(r => setTimeout(r, 3000));
  try { const r = await fetch(PREV + '?t=' + Date.now()); if (r.ok) prev = (await r.json()).episodes || []; } catch {}
}
// 그래도 못 읽으면 같은 실행의 앞 회차 결과를 씀(빈 목록으로 시작하면 옛 편 날짜가 사라짐)
if (!prev.length) { try { prev = JSON.parse(readFileSync('out/somi-episodes.json', 'utf8')).episodes || []; } catch {} }
const out = { updated: new Date().toISOString(), episodes: prev };
try {
  const seen = new Map(prev.map(e => [e.id, e]));
  const feed = async (q) => { const r = await fetch('https://www.youtube.com/feeds/videos.xml?' + q, { headers: { 'User-Agent': 'sharehows-data' } }); if (!r.ok) throw new Error(q + ' HTTP ' + r.status); return r.text(); };
  const add = (x, all) => {
    for (const e of x.split('<entry>').slice(1)) {
      const desc = dec((e.match(/<media:description>([\s\S]*?)<\/media:description>/) || [])[1] || '');
      if (!all && !/sharehows\.com\/somi\b/i.test(desc)) continue;
      const id = (e.match(/<yt:videoId>([^<]+)/) || [])[1];
      if (!id) continue;
      const by = ((desc.match(/🙋\s*([^\n]{1,20}?)\s*님이\s*맡긴/) || [])[1] || '').trim();
      const post = (desc.match(/https?:\/\/(?:www\.)?sharehows\.com\/(?!somi\b)[^\s)]+/i) || [])[0] || '';
      const was = seen.get(id) || {};
      seen.set(id, {
        id,
        ...(was.kind ? { kind: was.kind } : {}),
        title: dec((e.match(/<title>([^<]*)/) || [])[1] || ''),
        published: (e.match(/<published>([^<]+)/) || [])[1] || '',
        by, post,
        views: +((e.match(/<media:statistics views="(\d+)"/) || [])[1] || 0),
      });
    }
  };
  const errs = [];
  let n = 0;
  if (PLAYLIST) { try { const x = await feed('playlist_id=' + PLAYLIST); n += (x.match(/<entry>/g) || []).length; add(x, true); } catch (e) { errs.push(String(e.message)); } }
  const real = new Map(Object.entries(DATES)); // 영상 id → 실제 올린 날
  let oldest = ''; // 채널 RSS 15편 중 가장 오래된 날. 여기 없는 영상은 이보다 먼저 올라온 것
  try {
    const x = await feed('channel_id=' + CH);
    for (const e of x.split('<entry>').slice(1)) {
      const id = (e.match(/<yt:videoId>([^<]+)/) || [])[1], p = (e.match(/<published>([^<]+)/) || [])[1];
      if (id && p) { real.set(id, p); if (!oldest || p < oldest) oldest = p; }
    }
    add(x, false);
  } catch (e) { errs.push(String(e.message)); }
  // 재생목록 RSS는 목록 앞쪽(오래된 것부터) 15편만 줘서, 16번째부터 새로 넣은 영상이 빠짐(12-11 쇼츠 3개 누락).
  // 재생목록 웹 페이지에서 영상 ID를 모두 읽고, 빠진 영상은 영상 페이지에서 제목·올린 날을 읽어 채움.
  if (PLAYLIST) {
    try {
      const UA = { 'User-Agent': 'Mozilla/5.0 (sharehows-data)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
      const html = await (await fetch('https://www.youtube.com/playlist?list=' + PLAYLIST + '&hl=ko', { headers: UA })).text();
      // 2026-12 화면: lockupViewModel의 "contentId", 옛 화면: playlistVideoRenderer의 "videoId" (재생목록 페이지에는 목록 영상만 있음)
      let ids = [...new Set([...html.matchAll(/"contentId":"([\w-]{11})"/g)].map(m => m[1]))];
      if (!ids.length) ids = [...new Set([...html.matchAll(/"playlistVideoRenderer":\{"videoId":"([\w-]{11})"/g)].map(m => m[1]))];
      out.playlist_page = ids.length;
      for (const id of ids.filter(i => !seen.has(i)).slice(0, 20)) {
        try {
          const t = await (await fetch('https://www.youtube.com/watch?v=' + id + '&hl=ko', { headers: UA })).text();
          const title = JSON.parse('"' + ((t.match(/"videoDetails":\{[^}]*?"title":"((?:[^"\\]|\\.)*)"/) || [])[1] || '') + '"');
          const desc = JSON.parse('"' + ((t.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/) || [])[1] || '') + '"');
          const published = (t.match(/"uploadDate":"([^"]+)"/) || t.match(/itemprop="uploadDate" content="([^"]+)"/) || [])[1] || '';
          let ttl = title;
          // 영상 페이지가 봇 확인 화면 등으로 막히면(Actions에서 생김) 제목은 oEmbed로, 날짜는 채널 RSS로(RSS에 없으면 옛 영상이므로 RSS의 가장 오래된 날)
          if (!ttl) { try { ttl = (await (await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/shorts/' + id))).json()).title || ''; } catch {} }
          const when = real.get(id) || published || oldest;
          if (!ttl || !when) continue; // 날짜를 모르면 다음 회차에 다시
          const by = ((desc.match(/🙋\s*([^\n]{1,20}?)\s*님이\s*맡긴/) || [])[1] || '').trim();
          const post = (desc.match(/https?:\/\/(?:www\.)?sharehows\.com\/(?!somi\b)[^\s)]+/i) || [])[0] || '';
          seen.set(id, { id, title: ttl, published: when, by, post, views: 0 });
        } catch {}
      }
    } catch (e) { errs.push('playlist page ' + String(e.message)); }
  }
  for (const [id, p] of real) if (seen.has(id)) seen.get(id).published = p;
  // 쇼츠/롱폼 구분: youtube.com/shorts/ID 가 그대로 열리면(200) 쇼츠, /watch 로 넘기면(3xx) 롱폼.
  // 한 번 정해지면 다음에도 그대로 씀. 확인 못 하면 kind 없이 두고 다음 회차에 다시 봄(허브는 kind 없으면 쇼츠로 보여 줌).
  for (const e of seen.values()) {
    if (e.kind) continue;
    try {
      const r = await fetch('https://www.youtube.com/shorts/' + e.id, { method: 'HEAD', redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (sharehows-data)' } });
      if (r.status === 200) e.kind = 'short';
      else if (r.status >= 300 && r.status < 400 && /\/watch\?v=/.test(r.headers.get('location') || '')) e.kind = 'long';
    } catch {}
  }
  out.playlist_entries = n;
  if (errs.length) out.error = errs.join('; ');
  out.episodes = [...seen.values()].sort((a, b) => (b.published || '').localeCompare(a.published || ''));
} catch (e) { out.error = String(e.message); }
writeFileSync('out/somi-episodes.json', JSON.stringify(out, null, 1));
console.log('somi episodes', out.episodes.length, out.error || '');
