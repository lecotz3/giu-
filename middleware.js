// Cadeado do site: só entra quem sabe a nossa data (o dia em que começamos a namorar).
// Roda na Vercel antes de tudo (página, fotos e /api), então sem a data não chega nada.
//
// Como funciona: quem acerta a data ganha um cookie que dura 1 ano. O cookie é derivado da
// data, e aqui só fica guardado o hash dele, nunca a data em si.
//
// EDITAR: pra trocar a senha, rode no terminal (troque DDMMAAAA pela nova data):
//   node -e "const c=require('crypto');const h=s=>c.createHash('sha256').update(s).digest('hex');console.log(h(h('giu-cadeado:v1:DDMMAAAA')))"
// e cole o resultado em HASH_DA_CHAVE. Todo mundo vai precisar digitar a data de novo.
const HASH_DA_CHAVE = '01af61f478b205f99863b66a511c51560f6a77f5e032b95c8b9dd13bd6bb8b8f';
const COOKIE = 'giu_chave';
const UM_ANO = 60 * 60 * 24 * 365;

export const config = {
  // ícones e manifest ficam abertos para o celular conseguir instalar o app
  matcher: '/((?!manifest\\.webmanifest|icons/).*)',
};

async function sha256(texto) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function lerCookie(req, nome) {
  const todos = req.headers.get('cookie') || '';
  for (const parte of todos.split(';')) {
    const i = parte.indexOf('=');
    if (i > -1 && parte.slice(0, i).trim() === nome) return parte.slice(i + 1).trim();
  }
  return '';
}

const semCache = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };

export default async function middleware(req) {
  const url = new URL(req.url);

  // tentativa de entrar
  if (url.pathname === '/__entrar' && req.method === 'POST') {
    let digitos = '';
    try { digitos = String((await req.json()).data || '').replace(/\D/g, ''); } catch (e) {}
    const chave = await sha256('giu-cadeado:v1:' + digitos);
    if (digitos.length === 8 && await sha256(chave) === HASH_DA_CHAVE) {
      return new Response('{"ok":true}', {
        headers: {
          ...semCache,
          'Content-Type': 'application/json',
          'Set-Cookie': `${COOKIE}=${chave}; Path=/; Max-Age=${UM_ANO}; HttpOnly; Secure; SameSite=Lax`,
        },
      });
    }
    await new Promise(r => setTimeout(r, 700)); // deixa o chute em massa mais lento
    return new Response('{"ok":false}', { status: 401, headers: { ...semCache, 'Content-Type': 'application/json' } });
  }

  // trancar de novo neste aparelho
  if (url.pathname === '/sair') {
    return new Response(null, {
      status: 303,
      headers: { ...semCache, Location: '/', 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` },
    });
  }

  const chave = lerCookie(req, COOKIE);
  if (chave && await sha256(chave) === HASH_DA_CHAVE) return; // liberado: segue normal

  const querPagina = req.method === 'GET' &&
    (req.headers.get('sec-fetch-mode') === 'navigate' || (req.headers.get('accept') || '').includes('text/html'));
  if (querPagina) {
    // 401 também faz o service worker não guardar esta tela no lugar do site
    return new Response(TELA, { status: 401, headers: { ...semCache, 'Content-Type': 'text/html; charset=utf-8' } });
  }
  return new Response('trancado', { status: 401, headers: { ...semCache, 'Content-Type': 'text/plain; charset=utf-8' } });
}

const TELA = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>Chave</title>
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#120A0B">
<meta property="og:title" content="Para a Giuliana ❤, de Leo">
<meta property="og:description" content="Só nós dois sabemos a data.">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Giu">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='15' fill='%23120A0B'/%3E%3Ccircle cx='16' cy='16' r='13.5' fill='none' stroke='%23F0876C' stroke-width='3'/%3E%3Ccircle cx='16' cy='16' r='9' fill='none' stroke='%23C9A35E' stroke-width='1'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Shippori+Mincho:wght@500;600;700&family=Zen+Kaku+Gothic+New:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{
  --laca:#120A0B; --laca-2:#1A1012; --laca-3:#22161A; --laca-4:#2C1D21;
  --ouro:#C9A35E; --ouro-claro:#E6CC97; --fio:rgba(201,163,94,.24); --fio-forte:rgba(201,163,94,.5);
  --salmao:#F0876C; --sakura:#F3B4C3; --vermelhao:#C33339;
  --texto:#F4E9E6; --texto-2:#C2ADAA;
  --mincho:"Shippori Mincho", serif; --gothic:"Zen Kaku Gothic New", system-ui, sans-serif;
}
*{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%}
body{
  background:var(--laca);
  background-image:radial-gradient(120% 70% at 50% 0%, rgba(240,135,108,.13), transparent 60%),
                   radial-gradient(90% 50% at 50% 100%, rgba(243,180,195,.07), transparent 70%);
  color:var(--texto); font-family:var(--gothic); font-size:16px; line-height:1.6;
  display:flex; align-items:center; justify-content:center;
  min-height:100dvh;
  padding:max(1.4rem, env(safe-area-inset-top)) 1.35rem max(1.4rem, env(safe-area-inset-bottom));
  -webkit-tap-highlight-color:transparent; user-select:none; -webkit-user-select:none;
}
main{width:100%; max-width:340px; display:flex; flex-direction:column; align-items:center; text-align:center}

.prato{width:84px; height:84px; border-radius:50%; position:relative; margin-bottom:1.5rem;
  background:var(--laca-3); box-shadow:0 0 0 3px var(--salmao), 0 0 0 7px var(--laca), 0 0 0 8px var(--fio-forte), 0 18px 40px rgba(0,0,0,.45);
  display:grid; place-items:center; transition:box-shadow .5s, transform .5s}
.prato::after{content:""; position:absolute; inset:14px; border-radius:50%; border:1px solid var(--fio-forte)}
.prato svg{width:28px; height:28px; fill:var(--sakura); position:relative; z-index:1; transition:transform .5s}
.aberto .prato{box-shadow:0 0 0 3px var(--sakura), 0 0 0 7px var(--laca), 0 0 0 8px var(--ouro), 0 0 60px rgba(243,180,195,.45)}
.aberto .prato svg{transform:scale(1.25)}

.rotulo{font-size:.72rem; letter-spacing:.22em; text-transform:uppercase; color:var(--ouro)}
h1{font-family:var(--mincho); font-weight:600; font-size:clamp(1.85rem, 8vw, 2.3rem); line-height:1.14; letter-spacing:-.01em; margin:.45rem 0 .5rem}
.sub{color:var(--texto-2); font-size:.98rem; max-width:28ch}

.data{display:flex; align-items:center; gap:.35rem; margin:1.9rem 0 .7rem}
.data .barra{font-family:var(--mincho); color:var(--fio-forte); font-size:1.4rem; padding:0 .1rem}
.casa{width:30px; height:44px; border-bottom:1.5px solid var(--fio-forte);
  font-family:var(--mincho); font-weight:700; font-size:1.55rem; line-height:44px; font-feature-settings:"tnum";
  color:var(--texto); transition:border-color .2s, color .2s}
.casa.cheia{border-color:var(--ouro)}
.casa.atual{border-color:var(--sakura)}
.casa:empty::before{content:attr(data-p); color:rgba(194,173,170,.28); font-weight:500; font-size:1.05rem}
.erro .casa{border-color:var(--vermelhao); color:var(--salmao)}
.aberto .casa{border-color:var(--sakura); color:var(--sakura)}

.status{min-height:1.6em; font-size:.92rem; color:var(--texto-2); margin-bottom:1.3rem}
.erro .status{color:var(--salmao)}
.aberto .status{color:var(--sakura)}

.teclado{display:grid; grid-template-columns:repeat(3, 72px); gap:.85rem 1.35rem; justify-content:center}
.teclado button{width:72px; height:72px; border-radius:50%; border:1px solid var(--fio); background:var(--laca-2);
  color:var(--texto); font-family:var(--mincho); font-weight:600; font-size:1.6rem; cursor:pointer;
  display:grid; place-items:center; touch-action:manipulation; transition:background .15s, border-color .15s, transform .1s}
.teclado button:active, .teclado button.apertado{background:var(--laca-4); border-color:var(--fio-forte); transform:scale(.95)}
.teclado button:focus-visible{outline:2px solid var(--ouro); outline-offset:3px}
.teclado .apagar{background:transparent; border-color:transparent}
.teclado .apagar svg{width:26px; height:26px; stroke:var(--texto-2); fill:none; stroke-width:1.6; stroke-linecap:round; stroke-linejoin:round}
.teclado .vazio{visibility:hidden}
.teclado button:disabled{opacity:.5}

.tremer .data{animation:tremer .42s}
@keyframes tremer{0%,100%{transform:translateX(0)}20%{transform:translateX(-9px)}40%{transform:translateX(8px)}60%{transform:translateX(-5px)}80%{transform:translateX(3px)}}
@media (prefers-reduced-motion:reduce){*{transition:none!important; animation:none!important}}
@media (max-height:620px){.prato{width:64px;height:64px;margin-bottom:1rem}.prato::after{inset:10px}.data{margin:1.2rem 0 .4rem}
  .teclado{grid-template-columns:repeat(3,62px); gap:.6rem 1.2rem}.teclado button{width:62px;height:62px;font-size:1.4rem}}
</style>
</head>
<body>
<main id="tela">
  <div class="prato" aria-hidden="true"><svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M2 12a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zM5 12a2 2 0 1 0 4 0a2 2 0 1 0 -4 0z"/><path d="M11.6 10.8H22.5v2.4H11.6z"/><path d="M19.6 13h2.3v3.6h-2.3zM15.8 13h2.1v2.6h-2.1z"/></svg></div>
  <span class="rotulo">só nós dois</span>
  <h1>Chave</h1>
  <p class="sub">O dia em que a gente começou a namorar.</p>

  <div class="data" id="data" aria-hidden="true">
    <span class="casa" data-p="d"></span><span class="casa" data-p="d"></span><span class="barra">/</span>
    <span class="casa" data-p="m"></span><span class="casa" data-p="m"></span><span class="barra">/</span>
    <span class="casa" data-p="a"></span><span class="casa" data-p="a"></span><span class="casa" data-p="a"></span><span class="casa" data-p="a"></span>
  </div>
  <p class="status" id="status" role="status" aria-live="polite"></p>

  <div class="teclado" id="teclado">
    <button type="button" data-d="1">1</button><button type="button" data-d="2">2</button><button type="button" data-d="3">3</button>
    <button type="button" data-d="4">4</button><button type="button" data-d="5">5</button><button type="button" data-d="6">6</button>
    <button type="button" data-d="7">7</button><button type="button" data-d="8">8</button><button type="button" data-d="9">9</button>
    <button type="button" class="vazio" tabindex="-1" aria-hidden="true"></button>
    <button type="button" data-d="0">0</button>
    <button type="button" class="apagar" id="apagar" aria-label="Apagar"><svg viewBox="0 0 24 24"><path d="M9 5h11v14H9l-6-7z"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5"/></svg></button>
  </div>
</main>
<script>
(function(){
  var tela = document.getElementById('tela');
  var casas = [].slice.call(document.querySelectorAll('.casa'));
  var status = document.getElementById('status');
  var botoes = [].slice.call(document.querySelectorAll('#teclado button'));
  var digitos = '', ocupado = false;

  function desenhar(){
    casas.forEach(function(c, i){
      c.textContent = digitos[i] || '';
      c.classList.toggle('cheia', i < digitos.length);
      c.classList.toggle('atual', i === digitos.length);
    });
    status.textContent = '';
  }
  function limparErro(){ tela.classList.remove('erro', 'tremer'); }
  function travar(v){ ocupado = v; botoes.forEach(function(b){ b.disabled = v; }); }

  function digitar(d){
    if (ocupado || digitos.length >= 8) return;
    limparErro();
    digitos += d; desenhar();
    if (digitos.length === 8) entrar();
  }
  function apagar(){
    if (ocupado) return;
    limparErro();
    digitos = digitos.slice(0, -1); desenhar();
  }

  function entrar(){
    travar(true);
    status.textContent = 'conferindo...';
    fetch('/__entrar', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ data: digitos }), credentials:'same-origin' })
      .then(function(r){
        if (r.ok) {
          tela.classList.add('aberto');
          status.textContent = 'Oi, amor. Pode entrar ❤';
          setTimeout(function(){ location.reload(); }, 900);
          return;
        }
        digitos = ''; desenhar();
        tela.classList.add('erro', 'tremer');
        status.textContent = 'Essa não é a nossa data.';
        travar(false);
      })
      .catch(function(){
        status.textContent = 'Sem internet agora. Tenta de novo daqui a pouco.';
        travar(false);
      });
  }

  botoes.forEach(function(b){
    b.addEventListener('click', function(){
      if (b.dataset.d) digitar(b.dataset.d);
      else if (b.id === 'apagar') apagar();
    });
  });
  document.addEventListener('keydown', function(e){
    if (/^[0-9]$/.test(e.key)) { digitar(e.key); piscar(e.key); }
    else if (e.key === 'Backspace') apagar();
  });
  function piscar(d){
    var b = document.querySelector('[data-d="' + d + '"]');
    if (!b) return;
    b.classList.add('apertado'); setTimeout(function(){ b.classList.remove('apertado'); }, 120);
  }
  desenhar();
})();
</script>
</body>
</html>`;
