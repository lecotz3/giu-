// Lista de restaurantes compartilhada entre os dois celulares (mesmo Upstash Redis do placar).
// Guarda os restaurantes acrescentados pelo site e quais a gente já foi.
// Sem o banco ligado, responde 503 e o site continua salvando só no celular.

function acharEnv(fins) {
  for (const fim of fins) {
    const nome = Object.keys(process.env).find(k => k === fim || k.endsWith('_' + fim));
    if (nome && process.env[nome]) return process.env[nome];
  }
}
const URL_REDIS = acharEnv(['UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL']);
const TOKEN = acharEnv(['UPSTASH_REDIS_REST_TOKEN', 'KV_REST_API_TOKEN']);
const K_EXTRAS = 'rest:extras'; // hash: nome em minúsculas -> {nome, cat, nota}
const K_FOMOS = 'rest:fomos';   // set: nomes onde a gente já foi
const LIMITE = 300;

async function redis(cmds) {
  const r = await fetch(URL_REDIS.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds)
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  const out = await r.json();
  return out.map(o => { if (o.error) throw new Error(o.error); return o.result; });
}

async function estado() {
  const [crus, fomos] = await redis([['HVALS', K_EXTRAS], ['SMEMBERS', K_FOMOS]]);
  const extras = (crus || []).map(s => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(Boolean);
  return { configured: true, extras, fomos: fomos || [] };
}

const limpo = (v, n) => typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, n) : '';

function limparRest(r) {
  if (!r) return null;
  const nome = limpo(r.nome, 40), cat = limpo(r.cat, 24);
  if (!nome || !cat) return null;
  return { nome, cat, nota: limpo(r.nota, 40) };
}

async function lerCorpo(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  let raw = '';
  for await (const c of req) { raw += c; if (raw.length > 50000) throw new Error('grande demais'); }
  return JSON.parse(raw || '{}');
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_REDIS || !TOKEN) return res.status(503).json({ configured: false });

  try {
    if (req.method === 'GET') return res.status(200).json(await estado());
    if (req.method !== 'POST') return res.status(405).json({ erro: 'método' });

    const b = await lerCorpo(req);
    const cmds = [];

    if (b.op === 'add') {
      const r = limparRest(b.rest);
      if (r) {
        const total = (await redis([['HLEN', K_EXTRAS]]))[0];
        if (total < LIMITE) cmds.push(['HSETNX', K_EXTRAS, r.nome.toLowerCase(), JSON.stringify(r)]);
      }
    } else if (b.op === 'del') {
      const nome = limpo(b.nome, 40);
      if (nome) cmds.push(['HDEL', K_EXTRAS, nome.toLowerCase()], ['SREM', K_FOMOS, nome]);
    } else if (b.op === 'fomos') {
      const nome = limpo(b.nome, 40);
      if (nome) cmds.push([b.on ? 'SADD' : 'SREM', K_FOMOS, nome]);
    } else if (b.op === 'juntar') {
      // primeira vez que um celular sincroniza: soma o que ele tinha guardado com o que já está no banco
      const extras = (Array.isArray(b.extras) ? b.extras : []).slice(0, LIMITE).map(limparRest).filter(Boolean);
      const fomos = (Array.isArray(b.fomos) ? b.fomos : []).slice(0, LIMITE).map(n => limpo(n, 40)).filter(Boolean);
      extras.forEach(r => cmds.push(['HSETNX', K_EXTRAS, r.nome.toLowerCase(), JSON.stringify(r)]));
      if (fomos.length) cmds.push(['SADD', K_FOMOS, ...fomos]);
    } else {
      return res.status(400).json({ erro: 'op' });
    }

    if (cmds.length) await redis(cmds);
    return res.status(200).json(await estado());
  } catch (e) {
    return res.status(500).json({ erro: String(e.message || e) });
  }
};
