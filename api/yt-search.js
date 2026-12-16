// YouTube 검색 대리 요청 (키는 Vercel 환경 변수 YT_API_KEYS 에만 있어요)
module.exports = async function handler(req, res) {
  const q = String((req.query && req.query.q) || '').trim();
  if (!q || q.length > 200) {
    res.status(400).json({ error: { message: '검색어가 없어요.' } });
    return;
  }
  const keys = String(process.env.YT_API_KEYS || '').split(',').map(function (k) { return k.trim(); }).filter(Boolean);
  if (!keys.length) {
    res.status(500).json({ error: { message: 'Vercel 환경 변수 YT_API_KEYS 가 비어 있어요.' } });
    return;
  }
  const first = Math.floor(Math.random() * keys.length);
  let last = null;
  for (let n = 0; n < keys.length; n++) {
    const key = keys[(first + n) % keys.length];
    const params = new URLSearchParams({ part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: '8', q: q, key: key });
    let r, j;
    try {
      r = await fetch('https://www.googleapis.com/youtube/v3/search?' + params.toString());
      j = await r.json().catch(function () { return null; });
    } catch (err) {
      last = { status: 502, body: { error: { message: 'YouTube 연결 실패' } } };
      continue;
    }
    if (r.ok) {
      res.setHeader('Cache-Control', 's-maxage=86400, stale-while-revalidate=3600');
      res.status(200).json(j);
      return;
    }
    last = { status: r.status, body: j };
    if (r.status !== 400 && r.status !== 403) break;
  }
  res.status(last ? last.status : 502).json(last && last.body ? last.body : { error: { message: '검색 실패' } });
};
