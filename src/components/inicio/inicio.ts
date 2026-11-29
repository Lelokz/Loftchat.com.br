import listaDeNovidades from '../../../novidades.json';
import { avatarEl, el } from '../../lib/dom';
import { comPresenca, aoMudarPresenca, presencaDe } from '../../lib/presenca';
import { aoMudarJogando, jogandoDe } from '../../lib/jogando';
import { aoMudarFoguinho, foguinhoCom } from '../../lib/foguinho';
import { diasAte, textoDoAniversario } from '../../lib/aniversario';
import { chaveDaCaixa, comecoDe, diaDoEvento } from '../../lib/eventos';
import type { Evento } from '../../lib/eventos';
import { agoraDoEvento, esperandoLancar, eventoChegando, eventoNoAr, hojeNoEvento, pedirLembrete } from '../../lib/eventos-app';
import { deJogoDe, diaDeHoje, diariasDe, feitoDe, jogosDasMissoes, pega } from '../../lib/missoes';
import { aoMudarMissoes, progressoDasMissoes } from '../../lib/missoes-app';
import { showToast } from '../toast/toast';
import { botao, card, cenaDaCorrida, imagemDaCena, linhaDeMissao, linkDoCard } from './comum';
import type { ContextoDoPrivado, TelaMontada } from './contexto';
import { aoMudarPrivado, dadosDoPrivado, mudarLembrete, recordesDosAmigos, recordesJaLidos } from './dados';
import { abrirCaixinhaDoDia } from './eventos';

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
  let cena: HTMLImageElement | null = null;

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
    cena ??= imagemDaCena('in-banner__cena', () => cenaDaCorrida(480, 140, { z: 126, faixa: 1, sacola: 0, pegos: 0, recorde: 0, vazia: true }));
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
      el('span', { class: 'in-selo' }, [`${e.emoji} Evento de fim de ano`]),
      el('h2', { class: 'in__px' }, [e.nome.toUpperCase()]),
      el('p', {}, [`Dois mini-jogos, caixinhas todo dia, missões e cosméticos que só existem em ${e.ano}.`]),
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
    let posicao = '—';
    if (recordes !== null) {
      const meuPega = meu.recordes.pega;
      const acima = [...recordes.entries()].filter(([u, r]) => u !== ctx.uid && r.pega > meuPega).sort((a, b) => b[1].pega - a[1].pega);
      posicao = `${acima.length + 1}º`;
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
        el('div', {}, [el('b', {}, [String(meu.recordes.pega)]), el('small', {}, ['recorde'])]),
        el('div', {}, [el('b', {}, [posicao]), el('small', {}, ['amigos'])]),
      ]),
      el('div', { class: 'in-banner__botoes' }, [
        caixaDeHoje ? botao(['🎁 Abrir a caixinha'], 'in-btn--natal', () => abrirCaixinhaDoDia(ctx, e, hoje)) : botao(['🎄 Ver o evento'], 'in-btn--natal', () => ctx.abrirTela('eventos')),
        botao(['▶ Jogar'], 'in-btn--sec', () => ctx.abrirTela('eventos')),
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
    const linhas = quem.slice(0, 5).map(({ uid, p }) => {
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

  function conversas(): HTMLElement {
    const threads = ctx.conversas().slice(0, 3);
    return card(
      ['💬 Continuar conversa'],
      [
        threads.length === 0
          ? el('p', { class: 'in-vazio' }, ['Suas conversas privadas aparecem aqui.'])
          : el(
              'div',
              { class: 'in-lista' },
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
      ],
    );
  }

  function missoes(): HTMLElement {
    const p = progressoDasMissoes();
    const jogos = jogosDasMissoes(dadosDoPrivado.perfil()?.jogos);
    const lista = [...diariasDe(ctx.uid, diaDeHoje()).slice(0, 2), deJogoDe(jogos)[0]!];
    return card(['🎯 Missões de hoje', linkDoCard('Ver todas', () => ctx.abrirTela('missoes'))], [el('div', { class: 'in-mis' }, lista.map((m) => linhaDeMissao(m, p, m.tipo === 'jogo' ? { nota: 'o Loft vê pelo "Jogando agora"' } : {})))]);
  }

  function novidades(): HTMLElement {
    const ultima = NOVIDADES[0];
    if (ultima === undefined) return el('div');
    const itens = ultima.curto ?? ultima.itens.slice(0, 3).map((t) => (t.length > 70 ? `${t.slice(0, 68)}…` : t));
    return card(['✨ Novidades da ', ultima.versao, linkDoCard('Tudo o que mudou', () => ctx.abrirNovidades())], [
      el('div', { class: 'in-novo' }, [el('span', { class: 'in-novo__num' }, [ultima.versao]), el('ul', {}, itens.map((t) => el('li', {}, [t])))]),
    ]);
  }

  function circulo(): HTMLElement {
    const linhas: HTMLElement[] = [];
    for (const uid of ctx.amigos()) {
      const p = ctx.perfil(uid);
      if (p?.aniversario !== undefined) {
        const dias = diasAte(p.aniversario);
        if (dias <= 7) {
          linhas.push(
            el('div', { class: 'in-lin' }, [
              avatarEl(p.initials, 'md', '', p.photo, uid),
              el('span', { class: 'in-lin__t' }, [
                el('b', {}, [dias === 0 ? `🎂 Hoje é aniversário de ${p.displayName}!` : `Aniversário de ${p.displayName} ${dias === 1 ? 'amanhã' : `em ${dias} dias`}`]),
                el('small', {}, [dias === 0 ? 'Mande os parabéns!' : `${textoDoAniversario(p.aniversario)} · mande os parabéns no dia`]),
              ]),
            ]),
          );
        }
      }
      const f = foguinhoCom(uid);
      if (f.tipo === 'vivo' && f.apagaHoje && !(f.hojeEu && f.hojeEle)) {
        const linha = el('button', { class: 'in-lin', type: 'button' }, [
          avatarEl(p?.initials ?? '?', 'md', '', p?.photo, uid),
          el('span', { class: 'in-lin__t' }, [
            el('b', {}, [`🔥 ${f.dias} dias com ${p?.displayName ?? 'seu amigo'}`]),
            el('small', {}, ['O foguinho apaga hoje às 23:59 se vocês não conversarem']),
          ]),
        ]);
        linha.addEventListener('click', () => ctx.abrirDm(uid));
        linhas.push(linha);
      }
    }
    return card(['🎂 Do seu círculo'], [linhas.length === 0 ? el('p', { class: 'in-vazio' }, ['Nenhum aniversário nem foguinho apagando por agora.']) : el('div', { class: 'in-lista' }, linhas.slice(0, 4))]);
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
    const jogos = jogosDasMissoes(dadosDoPrivado.perfil()?.jogos);
    const lista = [...diariasDe(ctx.uid, diaDeHoje()), deJogoDe(jogos)[0]!];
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
      const temCirculo = circulo();
      grade.replaceChildren(
        el('div', { class: 'in-coluna in-coluna--celular' }, [onlineCelular(), banner, conversasCelular(), missoesCelular(), temCirculo.querySelector('.in-vazio') === null ? temCirculo : false, novidadesCelular()]),
      );
    }
    else grade.replaceChildren(el('div', { class: 'in-coluna' }, [online(), conversas()]), el('div', { class: 'in-coluna' }, [missoes(), novidades(), circulo()]));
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
