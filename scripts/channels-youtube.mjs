// 쉐하 유튜브 채널들의 최신 영상을 공개 RSS에서 모아 out/yt-latest.json 으로 씁니다. 키 없음.
// sharehows.com 첫 화면의 '방금 올라온 영상' 띠(sharehows-theme partials/sh/portal-videos.hbs)가 읽습니다.
// 채널을 더하거나 빼려면 아래 CH에 한 줄. 채널마다 최신 15편까지 담고, 섞는 일(최신순·채널당 최대 4편)은 테마가 합니다.
import { writeFileSync, mkdirSync } from 'node:fs';
const CH = [
  { key: 'sh', name: '쉐어하우스', id: 'UCXXBlFfsU0KpJQFdiZygqXA', url: 'https://www.youtube.com/@ShareHows' },
  { key: 'en', name: 'ShareHows', id: 'UCEsvoW0Ec95lmxPhSF0vWyg', url: 'https://www.youtube.com/@ShareHowsTV', lang: 'en' },
  { key: 'hts', name: 'How To Seoul', id: 'UCcy7MdZMFuoZJrbn7mKih7Q', url: 'https://www.youtube.com/channel/UCcy7MdZMFuoZJrbn7mKih7Q', lang: 'en' },
  { key: 'gy', name: '사람 별빛', id: 'UCyJgCrpZ42kHBehwiY5xYbA', url: 'https://www.youtube.com/@saramstarlight' },
  { key: 'tn', name: '틈나행', id: 'UCMiW86RX-1p3mi7AApzkrSw', url: 'https://www.youtube.com/@tumna.travel' },
  { key: 'dc', name: '대처법', id: 'UCBb9HTiHgieWmcX6GHp64dg', url: 'https://www.youtube.com/@%EB%8C%80%EC%B2%98%EB%B2%95' },
];
const PER = 15; // RSS가 주는 최대. 띠는 칩을 고르면 8편까지 보여 주고, 나머지는 레이어 플레이어의 '쉐하 영상 더 보기'가 씀
const PREV = 'https://raw.githubusercontent.com/sociallog/sharehows-data/data/yt-latest.json';
const dec = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
mkdirSync('out', { recursive: true });
let prev = [];
try { const r = await fetch(PREV + '?t=' + Date.now()); if (r.ok) prev = (await r.json()).videos || []; } catch {}
const out = { updated: new Date().toISOString(), channels: CH.map(({ key, name, url, lang }) => ({ key, name, url, ...(lang ? { lang } : {}) })), videos: [] };
const errs = [];
for (const c of CH) {
  // 읽기에 실패하면 그 채널은 지난번 결과를 그대로 씀
  const old = prev.filter(v => v.ch === c.key);
  try {
    const r = await fetch('https://www.youtube.com/feeds/videos.xml?channel_id=' + c.id, { headers: { 'User-Agent': 'sharehows-data' } });
    if (!r.ok) throw new Error(c.key + ' HTTP ' + r.status);
    const x = await r.text();
    const got = [];
    for (const e of x.split('<entry>').slice(1)) {
      const id = (e.match(/<yt:videoId>([^<]+)/) || [])[1];
      if (!id) continue;
      const link = (e.match(/<link rel="alternate" href="([^"]+)"/) || [])[1] || '';
      const desc = dec((e.match(/<media:description>([\s\S]*?)<\/media:description>/) || [])[1] || '');
      // 설명란의 첫 sharehows.com 글 링크(소미 허브·첫 화면 자체는 제외) → 카드 밑 '글 보기'/'MIC 보기'
      const post = ((desc.match(/https?:\/\/(?:www\.)?sharehows\.com\/(?!somi\/?(?:[\s)#?]|$))[a-z0-9][^\s)]*/i) || [])[0] || '').replace(/^http:/, 'https:');
      got.push({
        id, ch: c.key,
        kind: /\/shorts\//.test(link) ? 'short' : 'long',
        title: dec((e.match(/<title>([^<]*)/) || [])[1] || ''),
        published: (e.match(/<published>([^<]+)/) || [])[1] || '',
        ...(post ? { post } : {}),
        // 영상 설명글: 첫 화면 레이어 플레이어(sharehows-theme sh/portal-player.hbs)가 보여 줌
        ...(desc.trim() ? { desc: desc.trim().slice(0, 1200) } : {}),
        views: +((e.match(/<media:statistics views="(\d+)"/) || [])[1] || 0),
      });
      if (got.length >= PER) break;
    }
    if (!got.length) throw new Error(c.key + ' empty');
    out.videos.push(...got);
  } catch (e) { errs.push(String(e.message)); out.videos.push(...old); }
}
out.videos.sort((a, b) => (b.published || '').localeCompare(a.published || ''));
if (errs.length) out.error = errs.join('; ');
writeFileSync('out/yt-latest.json', JSON.stringify(out, null, 1));
console.log('yt latest', out.videos.length, out.error || '');
