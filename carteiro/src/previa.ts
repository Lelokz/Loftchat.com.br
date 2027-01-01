/*
 * PRÉVIA DE LINK (1.0, Configurações → Mensagens → Links). O navegador não
 * pode ler outro site (CORS), então o carteiro busca a página e devolve só o
 * título, a descrição, a imagem e o nome do site (as marcas og: que os sites
 * põem justamente para isso). Fica 1 dia no cache. Só quem está logado pede.
 *
 * GET /previa?url=https://...
 */
import { json, quemChamou } from './index';
import type { Env } from './index';

const MAX_BYTES = 512 * 1024;

function decodificar(t: string): string {
  return t
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .trim();
}

function marca(html: string, nomes: string[]): string {
  for (const nome of nomes) {
    const re = new RegExp(`<meta[^>]+(?:property|name)=["']${nome}["'][^>]*>`, 'i');
    const tag = re.exec(html)?.[0];
    const valor = tag === undefined ? undefined : /content=["']([^"']*)["']/i.exec(tag)?.[1];
    if (valor !== undefined && valor.trim() !== '') return decodificar(valor);
  }
  return '';
}

export async function rotaPrevia(req: Request, env: Env): Promise<Response> {
  if ((await quemChamou(req, env)) === null) return json({ erro: 'Entre na conta.' }, 401);
  let alvo: URL;
  try {
    alvo = new URL(new URL(req.url).searchParams.get('url') ?? '');
  } catch {
    return json({ erro: 'Link inválido.' }, 400);
  }
  if (!['http:', 'https:'].includes(alvo.protocol) || alvo.username !== '' || alvo.password !== '') return json({ erro: 'Link inválido.' }, 400);

  const cache = (caches as unknown as { default: Cache }).default;
  const chave = new Request(`https://cache.loftchat/previa1/${encodeURIComponent(alvo.toString())}`);
  const guardada = await cache.match(chave).catch(() => undefined);
  if (guardada !== undefined) return json(await guardada.json());

  let previa: { titulo: string; descricao: string; imagem: string; site: string } | null = null;
  try {
    const r = await fetch(alvo.toString(), {
      redirect: 'follow',
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; LoftchatPrevia/1.0)', accept: 'text/html' },
      signal: AbortSignal.timeout(6000),
    });
    if (r.ok && (r.headers.get('content-type') ?? '').includes('text/html') && r.body !== null) {
      // Lê só o começo (as marcas ficam no <head>).
      const leitor = r.body.getReader();
      const partes: Uint8Array[] = [];
      let total = 0;
      while (total < MAX_BYTES) {
        const { done, value } = await leitor.read();
        if (done) break;
        partes.push(value);
        total += value.byteLength;
        if (new TextDecoder().decode(value).includes('</head>')) break;
      }
      await leitor.cancel().catch(() => {});
      const tudo = new Uint8Array(total);
      let pos = 0;
      for (const p of partes) {
        tudo.set(p, pos);
        pos += p.byteLength;
      }
      const html = new TextDecoder().decode(tudo);
      const titulo = marca(html, ['og:title', 'twitter:title']) || decodificar(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? '');
      let imagem = marca(html, ['og:image', 'og:image:url', 'twitter:image']);
      try {
        imagem = imagem === '' ? '' : new URL(imagem, r.url).toString();
      } catch {
        imagem = '';
      }
      if (!imagem.startsWith('https://')) imagem = '';
      const final = new URL(r.url);
      previa = {
        titulo: titulo.slice(0, 200),
        descricao: marca(html, ['og:description', 'description', 'twitter:description']).slice(0, 300),
        imagem,
        site: (marca(html, ['og:site_name']) || final.hostname.replace(/^www\./, '')).slice(0, 80),
      };
      if (previa.titulo === '' && previa.descricao === '') previa = null;
    }
  } catch {
    previa = null;
  }
  const corpo = { previa };
  await cache.put(chave, new Response(JSON.stringify(corpo), { headers: { 'cache-control': `max-age=${previa === null ? 3600 : 86400}` } })).catch(() => {});
  return json(corpo);
}
