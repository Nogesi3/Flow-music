import http from 'node:http';
import { Innertube } from 'youtubei.js';
let session;
const cache = new Map();
let busy = false;
const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', 'https://nogesi3.github.io');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const send = (status, data) => { res.statusCode = status; res.end(JSON.stringify(data)); };
  const url = new URL(req.url, 'http://localhost');
  if (req.method !== 'GET') return send(405, {error:'Method not allowed'});
  if (url.pathname === '/') return send(200, {status:'ok'});
  if (url.pathname !== '/search') return send(404, {error:'Not found'});
  const q = (url.searchParams.get('q') || '').trim();
  if (!q || q.length > 150) return send(400, {error:'Enter a query of 1-150 characters'});
  const hit = cache.get(q);
  if (hit && Date.now() - hit.time < 300000) return send(200, hit.data);
  if (busy) return send(429, {error:'Search busy; try again shortly'});
  busy = true;
  try {
    session ??= await Innertube.create({lang:'he',location:'IL'});
    const r = await session.music.search(q, {type:'song'});
    const tracks = Array.from(r.contents ?? []).flatMap(s => Array.from(s.contents ?? [])).filter(s => s.id && s.title).slice(0,20).map(s => ({id:s.id,title:String(s.title),artist:(s.artists ?? []).map(a=>String(a.name ?? '')).join(', '),url:`https://www.youtube.com/watch?v=${encodeURIComponent(s.id)}`}));
    const data = {tracks};
    if (cache.size >= 100) cache.delete(cache.keys().next().value);
    cache.set(q,{time:Date.now(),data});
    send(200,data);
  } catch (e) { console.error(e.message); session = undefined; send(502,{error:'Music search unavailable'}); }
  finally { busy = false; }
});
server.listen(Number(process.env.PORT || 3000),'0.0.0.0');
