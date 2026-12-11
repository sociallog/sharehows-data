// 소미 프로그램(똑똑이 소미, 이름은 바뀔 수 있음) 영상 목록을 쉐어하우스 유튜브 공개 RSS에서 모아 out/somi-episodes.json 으로 씁니다. 키 없음.
// 찾는 기준(프로그램 이름과 무관): ① 똑똑이 소미 재생목록에 든 영상, 또는 ② 영상 설명에 "sharehows.com/somi" 링크가 있는 채널 영상.
// 설명에서 읽는 것: "🙋 ○○님이 맡긴 질문" → by, sharehows.com 다른 글 링크 → post (첫 번째 것).
// RSS는 최근 15편만 주므로 지난번 결과(data 브랜치)와 합쳐서 오래된 편도 남깁니다. /somi/ 허브(sh/somi-request.hbs)가 읽습니다.
import { writeFileSync, mkdirSync } from 'node:fs';
const CH = 'UCXXBlFfsU0KpJQFdiZygqXA';
// 똑똑이 소미 재생목록(2026-11-26, 이름은 바뀔 수 있음). 이 목록의 영상은 설명 링크 없이도 소미 편으로 칩니다.
const PLAYLIST = process.env.SOMI_PLAYLIST || 'PLY6GlDIPBSFc';
const PREV = 'https://raw.githubusercontent.com/sociallog/sharehows-data/data/somi-episodes.json';
const dec = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
mkdirSync('out', { recursive: true });
let prev = [];
try { const r = await fetch(PREV + '?t=' + Date.now()); if (r.ok) prev = (await r.json()).episodes || []; } catch {}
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
  try { add(await feed('channel_id=' + CH), false); } catch (e) { errs.push(String(e.message)); }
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
          // 영상 페이지가 봇 확인 화면 등으로 막히면(Actions에서 생김) 제목은 oEmbed로, 날짜는 처음 본 시각으로
          if (!ttl) { try { ttl = (await (await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/shorts/' + id))).json()).title || ''; } catch {} }
          if (!ttl) continue;
          const by = ((desc.match(/🙋\s*([^\n]{1,20}?)\s*님이\s*맡긴/) || [])[1] || '').trim();
          const post = (desc.match(/https?:\/\/(?:www\.)?sharehows\.com\/(?!somi\b)[^\s)]+/i) || [])[0] || '';
          seen.set(id, { id, title: ttl, published: published || new Date().toISOString(), by, post, views: 0 });
        } catch {}
      }
    } catch (e) { errs.push('playlist page ' + String(e.message)); }
  }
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
