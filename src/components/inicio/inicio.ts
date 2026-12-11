import listaDeNovidades from '../../../novidades.json';
import { avatarEl, el } from '../../lib/dom';
import { comPresenca, aoMudarPresenca, presencaDe } from '../../lib/presenca';
import { aoMudarJogando, jogandoDe } from '../../lib/jogando';
import { aoMudarFoguinho } from '../../lib/foguinho';
import { chaveDaCaixa, comecoDe, diaDoEvento } from '../../lib/eventos';
import type { Evento } from '../../lib/eventos';
import { agoraDoEvento, esperandoLancar, eventoChegando, eventoNoAr, hojeNoEvento, pedirLembrete } from '../../lib/eventos-app';
import { deJogoDe, diaDeHoje, diariasDe, feitoDe, ondeJoga, pega } from '../../lib/missoes';
import { aoMudarMissoes, progressoDasMissoes } from '../../lib/missoes-app';
import { showToast } from '../toast/toast';
import './loja.css';
import { COSMETICOS } from '../../lib/cosmeticos';
import type { Cosmetico } from '../../lib/cosmeticos';
import { ORDEM_DAS_RARIDADES, RARIDADES } from '../../lib/insignias';
import { amostra, botao, card, cenaDoNatal, linhaDeMissao, linkDoCard, moeda, NOME_DO_TIPO, numero } from './comum';
import { abrirCaixinhaDoDia, peca } from './eventos';
import type { ContextoDoPrivado, TelaMontada } from './contexto';
import { aoMudarPrivado, dadosDoPrivado, mudarLembrete, recordesDosAmigos, recordesJaLidos } from './dados';

/**
 * 0.19.5 O INÍCIO — o Loft abre aqui (antes abria no primeiro grupo). O
 * banner do evento (contagem regressiva antes; "dia 5 de 17" durante),
 * quem está online, continuar conversa, missões de hoje, novidades da
 * versão e "do seu círculo" (aniversários chegando e foguinho apagando).
 */

function haQuanto(iso: string): string {
  const ms = Date.now() - Date.parse(iso);
  if (!Number.isFinite(ms) || ms < 60_000) return 'agora';
  const min = Math.floor(ms / 60_000);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  return `${Math.floor(h / 24)} d`;
}

const NOVIDADES = listaDeNovidades as Array<{ versao: string; itens: string[]; curto?: string[] }>;

export function renderInicio(ctx: ContextoDoPrivado): TelaMontada {
  const rolar = el('div', { class: 'in__rolar' });
  const element = el('section', { class: 'in in--inicio', 'aria-label': 'Início' }, [rolar]);
  const banner = el('div');
  const grade = el('div', { class: 'in-grade' });
  let relogio: number | undefined;
  // A cena do banner é feita uma vez (redesenhar não pisca).
  let cena: HTMLElement | null = null;

  /* ---------------------------------- banner ---------------------------------- */
  function desenharBanner(): void {
    window.clearInterval(relogio);
    const noAr = eventoNoAr();
    const chegando = eventoChegando();
    const e = noAr ?? chegando;
    if (e === null) {
      banner.replaceChildren();
      return;
    }
    cena ??= cenaDoNatal();
    const txt = el('div', { class: 'in-banner__txt' });
    banner.replaceChildren(el('div', { class: `in-banner${noAr === null ? '' : ' in-banner--durante'}` }, [cena, el('div', { class: 'in-banner__veu' }), txt]));
    if (noAr === null) desenharAntes(txt, e);
    else desenharDurante(txt, e);
  }

  function desenharAntes(txt: HTMLElement, e: Evento): void {
    const nums = [el('b'), el('b'), el('b'), el('b')];
    const nomes = ctx.chips() === null ? ['dias', 'horas', 'min', 'seg'] : ['dias', 'h', 'min', 's'];
    // Já passou da data e o criador ainda não lançou: "começa em breve" (sem contagem).
    const emBreve = esperandoLancar(e);
    const tic = (): void => {
      const falta = Math.max(0, comecoDe(e) - agoraDoEvento());
      const partes = [Math.floor(falta / 86_400_000), Math.floor(falta / 3_600_000) % 24, Math.floor(falta / 60_000) % 60, Math.floor(falta / 1000) % 60];
      partes.forEach((n, i) => {
        nums[i]!.textContent = String(n).padStart(2, '0');
      });
      if (falta === 0) {
        // Chegou a hora: redesenha (no ar se foi lançado; senão, "começa em breve").
        window.clearInterval(relogio);
        window.setTimeout(desenharBanner, 1500);
      }
    };
    if (!emBreve) {
      tic();
      relogio = window.setInterval(tic, 1000);
    }
    const pedido = dadosDoPrivado.lembrete();
    const lembrar = botao([pedido === true ? '✓ Vou te avisar' : 'Me avise quando começar'], 'in-btn--sec', () => {
      const quer = dadosDoPrivado.lembrete() !== true;
      lembrar.disabled = true;
      void pedirLembrete(quer)
        .then(() => {
          mudarLembrete(quer);
          showToast(quer ? `Combinado: te aviso quando o ${e.nome} começar.` : 'Tudo bem, não vou avisar.');
        })
        .catch((erro: unknown) => showToast(erro instanceof Error ? erro.message : 'Não deu agora.'))
        .finally(() => {
          lembrar.disabled = false;
        });
    });
    lembrar.setAttribute('aria-pressed', String(pedido === true));
    txt.replaceChildren(
      el('span', { class: 'in-selo' }, [`${e.emoji} Evento de Natal`]),
      el('h2', { class: 'in__px' }, [e.nome.toUpperCase()]),
      el('p', {}, [`Três mini-jogos, caixinhas todo dia, missões e cosméticos que só existem em ${e.ano}.`]),
      emBreve
        ? el('p', { class: 'in-embreve' }, ['Começa em breve!'])
        : el('div', { class: 'in-cont', role: 'timer', 'aria-label': 'Falta para começar' }, nums.map((n, i) => el('div', {}, [n, el('small', {}, [nomes[i]!])]))),
      el('div', { class: 'in-banner__botoes' }, [botao(['Ver o evento'], 'in-btn--natal', () => ctx.abrirTela('eventos')), lembrar]),
    );
  }

  function desenharDurante(txt: HTMLElement, e: Evento): void {
    const meu = dadosDoPrivado.meuEvento();
    const hoje = hojeNoEvento(e);
    const { n, total } = diaDoEvento(e, Date.parse(`${hoje}T15:00:00Z`));
    const caixaDeHoje = e.caixas[hoje] !== undefined && !meu.caixas.has(chaveDaCaixa(hoje));
    const recordes = recordesJaLidos();
    let frase = 'Jogue os mini-jogos, faça as missões e abra as caixinhas pra juntar flocos ❄ e liberar a trilha de prêmios.';
    const proximo = e.trilha.find((d, i) => !meu.trilha.has(`t${i}`) && d.flocos > meu.flocos);
    if (recordes !== null) {
      const meuPega = meu.recordes.pega;
      const acima = [...recordes.entries()].filter(([u, r]) => u !== ctx.uid && r.pega > meuPega).sort((a, b) => b[1].pega - a[1].pega);
      if (acima.length > 0 && meuPega > 0) frase = `${ctx.perfil(acima[acima.length - 1]![0])?.displayName ?? 'Um amigo'} passou o seu recorde no Pega-presente!`;
    } else {
      void recordesDosAmigos(ctx.amigos(), e);
    }
    if (caixaDeHoje) frase = 'A caixinha de hoje está fechada esperando você.';
    txt.replaceChildren(
      el('span', { class: 'in-selo' }, [`${e.emoji} Dia ${n} de ${total}`]),
      el('h2', { class: 'in__px' }, [e.nome.toUpperCase()]),
      el('p', {}, [frase]),
      el('div', { class: 'in-cont' }, [
        el('div', {}, [el('b', {}, [`❄${meu.flocos}`]), el('small', {}, ['flocos'])]),
        proximo === undefined ? false : el('div', {}, [el('b', {}, [String(proximo.flocos - meu.flocos)]), el('small', {}, ['pro prêmio'])]),
      ]),
      el('div', { class: 'in-banner__botoes' }, [
        caixaDeHoje ? botao(['Abrir a caixinha'], 'in-btn--natal', () => abrirCaixinhaDoDia(ctx, e, hoje)) : false,
        botao(['Ver o evento'], caixaDeHoje ? 'in-btn--sec' : 'in-btn--natal', () => ctx.abrirTela('eventos')),
      ]),
    );
  }

  /* --------------------------------- os cartões --------------------------------- */
  function online(): HTMLElement {
    const ordem = { online: 0, ocupado: 1, naoPerturbe: 2, offline: 3 } as const;
    const quem = ctx
      .amigos()
      .map((uid) => ({ uid, p: presencaDe(uid) }))
      .filter((x) => x.p.estado !== 'offline')
      .sort((a, b) => ordem[a.p.estado] - ordem[b.p.estado] || (jogandoDe(b.uid) === null ? 0 : 1) - (jogandoDe(a.uid) === null ? 0 : 1));
    const linhas = quem.slice(0, 8).map(({ uid, p }) => {
      const perfil = ctx.perfil(uid);
      const jogo = jogandoDe(uid);
      const sub = jogo !== null ? `🎮 Jogando ${jogo.nome}` : p.estado === 'naoPerturbe' ? 'Não perturbe' : p.estado === 'ocupado' ? 'Só importantes' : p.onde === 'celular' ? '📱 No celular' : '💻 No PC';
      const podeLigar = p.estado === 'online';
      const acao = el('button', { type: 'button' }, [podeLigar ? '📞 Chamar' : '💬 Mandar']);
      acao.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (podeLigar) ctx.ligar(uid);
        else ctx.abrirDm(uid);
      });
      const cartao = el('div', { class: 'in-online__p', 'data-amigo': uid }, [
        comPresenca(avatarEl(perfil?.initials ?? '?', 'lg', '', perfil?.photo, uid), uid, 'md'),
        el('b', {}, [perfil?.displayName ?? 'Amigo']),
        el('small', { class: jogo !== null ? 'is-jogando' : '' }, [sub]),
        acao,
      ]);
      return cartao;
    });
    return card(
      ['🟢 Online agora', quem.length > 0 ? ` · ${quem.length}` : '', linkDoCard('Ver todos os amigos', () => ctx.abrirTela('amigos'))],
      [linhas.length === 0 ? el('p', { class: 'in-vazio' }, ['Ninguém online agora. Quando seus amigos abrirem o Loft, eles aparecem aqui.']) : el('div', { class: 'in-online' }, linhas)],
    );
  }

  function missoes(): HTMLElement {
    const p = progressoDasMissoes();
    const lista = [...diariasDe(ctx.uid, diaDeHoje()).slice(0, 2), deJogoDe(ctx.uid, diaDeHoje())[0]!];
    return card(['🎯 Missões de hoje', linkDoCard('Ver todas', () => ctx.abrirTela('missoes'))], [el('div', { class: 'in-mis' }, lista.map((m) => linhaDeMissao(m, p, ondeJoga(m) !== null ? { nota: ondeJoga(m)! } : {})))]);
  }

  /* Patch 9: "Na Loja agora" — os itens do evento (ou os mais raros), levando pra Loja. */
  function itensDaVitrine(n: number): Cosmetico[] {
    const ev = eventoNoAr() ?? eventoChegando();
    const peso = (c: Cosmetico): number => ORDEM_DAS_RARIDADES.indexOf(c.raridade);
    const lista = ev !== null ? COSMETICOS.filter((c) => c.colecao === ev.id && c.como.tipo === 'flocos') : COSMETICOS.filter((c) => c.colecao === undefined && c.como.tipo === 'loja');
    return [...lista].sort((a, b) => peso(b) - peso(a)).slice(0, n);
  }

  function miniItem(c: Cosmetico): HTMLElement {
    const r = RARIDADES[c.raridade];
    const preco =
      c.como.tipo === 'flocos' ? el('span', { class: 'in-preco' }, [peca('floco', 15), numero(c.como.preco)]) : c.como.tipo === 'loja' ? el('span', { class: 'in-preco' }, [moeda(), numero(c.como.preco)]) : false;
    const b = el('button', { class: 'lj-it lj-it--mini', type: 'button', style: `--rar:${r.b}`, 'aria-label': `${c.nome}, ${NOME_DO_TIPO[c.tipo]}` }, [
      el('div', { class: 'lj-it__palco' }, [el('div', { class: 'lj-it__amostra' }, [amostra(c, ctx.eu(), 'md')])]),
      el('div', { class: 'lj-it__txt' }, [el('b', {}, [c.nome]), el('small', {}, [NOME_DO_TIPO[c.tipo]])]),
      el('div', { class: 'lj-it__pe' }, [preco]),
    ]);
    b.addEventListener('click', () => ctx.abrirTela('loja'));
    return b;
  }

  function naLoja(): HTMLElement {
    const ev = eventoNoAr() ?? eventoChegando();
    return card(
      [ev === null ? '🛍️ Na Loja agora' : `${ev.emoji} Na Loja: Natal ${ev.ano}`, linkDoCard('Abrir a Loja', () => ctx.abrirTela('loja'))],
      [el('div', { class: 'in-vitrine' }, itensDaVitrine(4).map(miniItem))],
      'in-card--loja',
    );
  }

  function novidadesLinha(): HTMLElement | false {
    const ultima = NOVIDADES[0];
    if (ultima === undefined) return false;
    const b = el('button', { class: 'in-cel-linha in-novidades-linha', type: 'button' }, [el('b', {}, [`✨ Novidades da ${ultima.versao}`]), el('span', { 'aria-hidden': 'true' }, ['›'])]);
    b.addEventListener('click', () => ctx.abrirNovidades());
    return b;
  }

  /* ------------------------------- o celular ------------------------------- */
  // 29/11: o Início do celular NÃO é o do PC espremido. Como os apps de
  // conversa fazem no celular: as pessoas numa fileira que rola de lado (só a
  // foto, o nome e o que está fazendo), depois as conversas, as missões num
  // resumo só e o resto só quando tem algo para mostrar.

  function onlineCelular(): HTMLElement | false {
    const ordem = { online: 0, ocupado: 1, naoPerturbe: 2, offline: 3 } as const;
    const quem = ctx
      .amigos()
      .map((uid) => ({ uid, p: presencaDe(uid) }))
      .filter((x) => x.p.estado !== 'offline')
      .sort((a, b) => ordem[a.p.estado] - ordem[b.p.estado] || (jogandoDe(b.uid) === null ? 0 : 1) - (jogandoDe(a.uid) === null ? 0 : 1));
    const pessoas = quem.map(({ uid, p }) => {
      const perfil = ctx.perfil(uid);
      const jogo = jogandoDe(uid);
      const sub = jogo !== null ? jogo.nome : p.estado === 'naoPerturbe' ? 'não perturbe' : p.onde === 'celular' ? 'celular' : 'no PC';
      const b = el('button', { class: 'in-cel-pessoa', type: 'button', 'data-amigo': uid, 'aria-label': `${perfil?.displayName ?? 'Amigo'}: ${sub}` }, [
        comPresenca(avatarEl(perfil?.initials ?? '?', 'lg', '', perfil?.photo, uid), uid, 'md'),
        el('b', {}, [perfil?.displayName ?? 'Amigo']),
        el('small', { class: jogo !== null ? 'is-jogando' : '' }, [sub]),
      ]);
      b.addEventListener('click', () => ctx.abrirDm(uid));
      return b;
    });
    return el('section', { class: 'in-cel-sec', 'aria-label': 'Online agora' }, [
      el('div', { class: 'in-cel-sec__topo' }, [el('h3', {}, ['Online agora']), quem.length > 0 ? el('span', { class: 'in-cel-sec__n' }, [String(quem.length)]) : false, linkDoCard('Amigos', () => ctx.abrirTela('amigos'))]),
      pessoas.length === 0 ? el('p', { class: 'in-vazio' }, ['Ninguém online agora.']) : el('div', { class: 'in-cel-pessoas' }, pessoas),
    ]);
  }

  function conversasCelular(): HTMLElement {
    const threads = ctx.conversas().slice(0, 4);
    return el('section', { class: 'in-cel-sec', 'aria-label': 'Conversas' }, [
      el('div', { class: 'in-cel-sec__topo' }, [el('h3', {}, ['Conversas'])]),
      threads.length === 0
        ? el('p', { class: 'in-vazio' }, ['Suas conversas privadas aparecem aqui.'])
        : el(
            'div',
            { class: 'in-lista in-cel-lista' },
            threads.map((t) => {
              const outro = t.members.find((m) => m !== ctx.uid) ?? '';
              const p = ctx.perfil(outro);
              const linha = el('button', { class: 'in-lin', type: 'button' }, [
                comPresenca(avatarEl(p?.initials ?? '?', 'md', '', p?.photo, outro), outro),
                el('span', { class: 'in-lin__t' }, [el('b', {}, [p?.displayName ?? 'Amigo']), el('small', {}, [t.lastMessage.body === '' ? '—' : t.lastMessage.body])]),
                el('span', { class: 'in-lin__q' }, [haQuanto(t.lastMessageAt)]),
              ]);
              linha.addEventListener('click', () => ctx.abrirDm(outro));
              return linha;
            }),
          ),
    ]);
  }

  /** As missões num cartão só: quantas feitas e a barrinha de cada uma (o detalhe fica na tela Missões). */
  function missoesCelular(): HTMLElement {
    const p = progressoDasMissoes();
    const lista = [...diariasDe(ctx.uid, diaDeHoje()), deJogoDe(ctx.uid, diaDeHoje())[0]!];
    const feitas = lista.filter((m) => pega(m, p)).length;
    const b = el('button', { class: 'in-cel-missoes', type: 'button', 'aria-label': `Missões de hoje: ${feitas} de ${lista.length} feitas` }, [
      el('div', { class: 'in-cel-missoes__topo' }, [el('b', {}, ['Missões de hoje']), el('span', {}, [`${feitas} de ${lista.length}`])]),
      el(
        'div',
        { class: 'in-cel-missoes__barras' },
        lista.map((m) => el('span', { class: pega(m, p) ? 'is-feita' : '' }, [el('i', { style: `width:${Math.round(Math.min(1, feitoDe(m, p) / m.alvo) * 100)}%` })])),
      ),
      el('small', {}, [lista.find((m) => !pega(m, p))?.nome ?? 'Todas feitas hoje!']),
    ]);
    b.addEventListener('click', () => ctx.abrirTela('missoes'));
    return el('section', { class: 'in-cel-sec', 'aria-label': 'Missões de hoje' }, [b]);
  }

  function novidadesCelular(): HTMLElement | false {
    const ultima = NOVIDADES[0];
    if (ultima === undefined) return false;
    const b = el('button', { class: 'in-cel-linha', type: 'button' }, [el('b', {}, [`Novidades da ${ultima.versao}`]), el('span', { 'aria-hidden': 'true' }, ['›'])]);
    b.addEventListener('click', () => ctx.abrirNovidades());
    return b;
  }

  function desenhar(): void {
    const topo = rolar.scrollTop;
    // No celular, uma coluna só (a ordem da maquete: online, missões, conversas…).
    if (ctx.chips() !== null) {
      grade.replaceChildren(
        el('div', { class: 'in-coluna in-coluna--celular' }, [onlineCelular(), banner, conversasCelular(), missoesCelular(), naLoja(), novidadesCelular()]),
      );
    }
    // Patch 9: no PC as conversas já estão na coluna da esquerda (sem repetir) e o "círculo" saiu.
    else grade.replaceChildren(el('div', { class: 'in-linha-cheia' }, [online()]), el('div', { class: 'in-coluna' }, [missoes()]), el('div', { class: 'in-coluna' }, [naLoja()]), el('div', { class: 'in-linha-cheia' }, [novidadesLinha()]));
    // Conta nova, sem grupo: o convite de começar vem antes de tudo.
    const boasVindas = ctx.boasVindas();
    rolar.replaceChildren(
      ...(ctx.chips() === null ? [] : [ctx.chips()!]),
      ...(boasVindas === null ? [] : [el('section', { class: 'in-card in-boas-vindas', 'aria-label': 'Comece por aqui' }, [el('h3', {}, ['👋 Comece por aqui']), boasVindas])]),
      ...(ctx.chips() === null ? [banner] : []),
      grade,
    );
    rolar.scrollTop = topo;
  }

  desenharBanner();
  desenhar();
  const paradas = [
    aoMudarPresenca(desenhar),
    aoMudarJogando(desenhar),
    aoMudarFoguinho(desenhar),
    aoMudarMissoes(desenhar),
    aoMudarPrivado(() => {
      desenharBanner();
      desenhar();
    }),
  ];

  return {
    element,
    atualizar: desenhar,
    parar: () => {
      window.clearInterval(relogio);
      for (const p of paradas) p();
    },
  };
}
