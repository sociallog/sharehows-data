// Live data for the 콘텐츠랩 "생굴, 지금 먹어도 될까?" page. Writes out/oyster.json.
// All sources are public pages that need no key. Each source fails on its own.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';

const OUT = 'out/oyster.json';
const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
const out = { updated: new Date().toISOString(), sources: {} };
const UA = { 'User-Agent': 'Mozilla/5.0 (sharehows-data)' };
const form = (o) => ({ method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' }, body: new URLSearchParams(o) });
const keep = (k, e) => { out[k] = prev[k] ? { ...prev[k], stale: true, error: String(e.message || e) } : { error: String(e.message || e) }; };

// 1) Sea surface temperature, 국립수산과학원 실시간 해양수산환경 관측 (RISA)
const STATIONS = { // oyster areas we show on the map
  bthi5: '통영 한산도', ftup7: '통영 삼덕', gi086: '거제 일운', fgg4c: '거제 가배', btji5: '진해 잠도',
  fydo4: '여수 돌산', km001: '여수 신월', fgym6: '고흥 영남', fsboa: '사천 비토',
  fbsp5: '보령 소도', br001: '태안 고남', btai5: '태안 안면도', sj086: '서산 지곡', fsch6: '서산 창리',
};
try {
  const r = await fetch('https://www.nifs.go.kr/risa/selectTodayObsvtrList.do', form({ pageNo: 1 }));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const list = (await r.json()).todayObsvtrList || [];
  const rows = list.filter((s) => STATIONS[s.obsvtrCd]).map((s) => ({ id: s.obsvtrCd, name: STATIONS[s.obsvtrCd], t: Number(s.wtem), at: s.obsrvnDt }))
    .filter((s) => Number.isFinite(s.t) && s.t > -3 && s.t < 35);
  if (!rows.length) throw new Error('no stations');
  out.sst = { threshold: 18, stations: rows };
  out.sources.sst = '국립수산과학원 실시간 해양수산환경 관측시스템';
} catch (e) { keep('sst', e); }

// 2) Norovirus enteritis patients per week, 질병관리청 장관감염증 표본감시 (about 210 hospitals)
try {
  const now = new Date(Date.now() + 9 * 3600e3);
  const y = now.getUTCFullYear();
  const r = await fetch('https://dportal.kdca.go.kr/pot/is/st/gstrnftnListAjax.do', form({
    startYear: String(y - 1), startWeek: '01', endYear: String(y), endWeek: '53', dayCheck: '1',
    infectiousGubun: '2', subInfectious: 'ND0615', age: '' }));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const txt = await r.text();
  let j; try { j = JSON.parse(txt); } catch { throw new Error('not JSON: ' + txt.slice(0, 80)); }
  // The table has one column per pathogen; 노로바이러스 is COLUMN16 (checked 2026-12-06: 2025-W01 = 369).
  const weeks = ((j.value && j.value.data) || []).map((d) => ({ y: Number(d.TITLE), w: Number(d.SUBTITLE), n: Number(d.COLUMN16) }))
    .filter((d) => Number.isFinite(d.n));
  if (weeks.length < 10) throw new Error('too few weeks');
  out.noro_weekly = { weeks };
  out.sources.noro_weekly = '질병관리청 감염병포털 장관감염증 표본감시';
} catch (e) { keep('noro_weekly', e); }

// 3) Food poisoning by cause and month, 식품안전나라 식중독 통계 (2025 confirmed, this year provisional)
try {
  const months = '1월,2월,3월,4월,5월,6월,7월,8월,9월,10월,11월,12월';
  const years = {};
  const y = new Date(Date.now() + 9 * 3600e3).getUTCFullYear();
  for (let yy = y - 5; yy <= y; yy++) {
    const r = await fetch('https://www.foodsafetykorea.go.kr/portal/healthyfoodlife/foodPoisoningStatList.do', form({
      yearCond: String(yy), ststcDvsY: 'matrer', ststcDvsX: 'month', conditionStr: '노로바이러스,장염비브리오', cols: months,
      divisionName: '원인물질', divisionNameX: '월', statTitle: '원인물질별/월별 통계', gubun: 'all' }));
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const list = (await r.json()).statList || [];
    const pick = (name) => { const s = list.find((x) => x.division === name); if (!s) return null;
      const m = (p) => Array.from({ length: 12 }, (_, i) => Number(s[p + String(i + 1).padStart(2, '0')] || 0));
      return { cases: m('occrnc_'), patients: m('patnt_co_') }; };
    years[yy] = { noro: pick('노로바이러스'), vibrio_para: pick('장염비브리오') };
  }
  out.food_poisoning = { years, note: '당해 연도는 잠정, 이듬해 6월경 확정' };
  out.sources.food_poisoning = '식품의약품안전처 식품안전나라 식중독 통계';
} catch (e) { keep('food_poisoning', e); }

mkdirSync('out', { recursive: true });
writeFileSync(OUT, JSON.stringify(out));
console.log('oyster:', Object.entries(out).filter(([k]) => !['updated', 'sources'].includes(k)).map(([k, v]) => k + (v.error ? ' ERR ' + v.error : ' ok')).join(' | '));
