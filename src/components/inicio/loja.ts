import { el } from '../../lib/dom';
import { aVenda, COSMETICOS } from '../../lib/cosmeticos';
import type { Cosmetico, TipoDeCosmetico, Visual } from '../../lib/cosmeticos';
import { comprar } from '../../lib/loja';
import { diaDeHoje } from '../../lib/missoes';
import { eventoNoAr, testeDeEvento } from '../../lib/eventos-app';
import { EVENTO_POR_ID } from '../../lib/eventos';
import { POR_ID, RARIDADES, ORDEM_DAS_RARIDADES } from '../../lib/insignias';
import { loadProfileArt } from '../../lib/profile';
import { renderPersonCard } from '../person-card/person-card';
import { showToast } from '../toast/toast';
import { medalha, ouvirInsignias } from '../insignias/insignias-ui';
import type { DadosDeInsignias } from '../insignias/insignias-ui';
import { abas, abrirJanela, amostra, botao, moeda, NOME_DO_TIPO, numero, raridade } from './comum';
import type { ContextoDoPrivado, TelaMontada } from './contexto';
import { emTeste } from '../../lib/modo-teste';
import { aoMudarPrivado, dadosDoPrivado } from './dados';
import { alternarUso, estaUsando } from './usar';

/**
 * 0.19.5 A LOJA (saiu das Configurações): Destaques (o item da semana e os
 * mais vendidos), Navegar (tudo, por tipo), Natal 2026 (só no evento) e Meus
 * itens (usar e tirar). Comprar abre a janela de confirmação; "Ver no meu
 * perfil" mostra o cartão com o item antes de comprar. Tudo com Loft Coins —
 * nunca com dinheiro.
 */

type Aba = 'destaques' | 'navegar' | 'natal' | 'meus';

const TIPOS: Array<{ id: TipoDeCosmetico; nome: string }> = [
  { id: 'moldura', nome: 'Molduras' },
  { id: 'aura', nome: 'Auras' },
  { id: 'fundo', nome: 'Fundos' },
  { id: 'adesivo', nome: 'Adesivos' },
  { id: 'tema', nome: 'Temas' },
  { id: 'efeito', nome: 'Efeitos' },
  { id: 'som', nome: 'Sons' },
];

/** O número da semana (troca toda segunda): o destaque e a vitrine giram. */
function semana(): number {
  const ms = Date.now() - 3 * 3600_000;
  return Math.floor((ms / 86_400_000 + 3) / 7);
}

let minhasInsignias: DadosDeInsignias | null = null;

/** Item que vem com uma insígnia: o desenho dela, como ganha e quanto falta (sem botão: vem sozinho). */
function quadroDaInsignia(id: string): HTMLElement | false {
  const ins = POR_ID.get(id);
  if (ins === undefined) return false;
  const tem = minhasInsignias?.tem.has(id) === true;
  const feito = Math.min(ins.alvo, minhasInsignias?.n[ins.conta] ?? 0);
  return el('div', { class: 'in-vem-com' }, [
    medalha(ins, 44, tem ? 'tem' : 'falta'),
    el('div', {}, [
      el('b', {}, [`Vem com a insígnia ${ins.nome}`]),
      el('small', {}, [tem ? 'Você já tem a insígnia: o item chega nos seus itens sozinho.' : ins.desc]),
      !tem && ins.alvo > 1
        ? el('div', { class: 'in-vem-com__barra' }, [el('div', { class: 'in-vem-com__trilho' }, [el('span', { style: `width:${Math.round((feito / ins.alvo) * 100)}%` })]), el('small', {}, [`${numero(feito)} de ${numero(ins.alvo)}`])])
        : false,
    ]),
  ]);
}

export function renderLoja(ctx: ContextoDoPrivado): TelaMontada {
  const rolar = el('div', { class: 'in__rolar' });
  const element = el('section', { class: 'in in--loja', 'aria-label': 'Loja' }, [rolar]);
  let aba: Aba = 'destaques';
  let tipoNavegar: TipoDeCosmetico = 'moldura';
  let tipoMeus: TipoDeCosmetico = 'moldura';
  const comprando = new Set<string>();

  const hoje = (): string => diaDeHoje();
  let evento = eventoNoAr();
  const vendaveis = (): Cosmetico[] => COSMETICOS.filter((c) => aVenda(c, hoje(), testeDeEvento()) && (c.colecao === undefined || evento?.id === c.colecao));

  /* ------------------------------- comprar ------------------------------- */
  function janelaDeCompra(c: Cosmetico): void {
    if (c.como.tipo !== 'loja') return;
    const preco = c.como.preco;
    const saldo = dadosDoPrivado.moedas() ?? 0;
    let fechar = (): void => undefined;
    const comprarBtn = botao([moeda(), ` ${numero(preco)}  Comprar`], '', () => {
      comprarBtn.disabled = true;
      comprando.add(c.id);
      void comprar(c.id)
        .then(() => {
          fechar();
          showToast(`${c.nome} é seu! Está em Meus itens.`);
          void alternarUso(ctx.uid, c);
        })
        .catch((e: unknown) => showToast(e instanceof Error ? e.message : 'Não deu para comprar agora.'))
        .finally(() => {
          comprando.delete(c.id);
          comprarBtn.disabled = false;
        });
    });
    comprarBtn.disabled = saldo < preco;
    const conteudo = el('div', { class: 'in-caixa' }, [
      el('div', { class: 'in-caixa__amostra' }, [amostra(c, ctx.eu(), 'xl')]),
      el('h2', {}, [`Comprar ${NOME_DO_TIPO[c.tipo]} ${c.nome}?`]),
      raridade(c),
      el(
        'p',
        {},
        saldo >= preco
          ? [`${c.ano !== undefined ? 'Fica com você pra sempre, com o ano marcado.' : 'Fica com você pra sempre.'} Você tem `, moeda(), ` ${numero(saldo)} e vai ficar com `, moeda(), ` ${numero(saldo - preco)}.`]
          : [`Faltam ${numero(preco - saldo)} Loft Coins. Faça missões pra juntar mais!`],
      ),
      el('div', { class: 'in-caixa__acoes' }, [comprarBtn, botao(['Cancelar'], 'in-btn--sec', () => fechar())]),
    ]);
    fechar = abrirJanela(conteudo, { rotulo: `Comprar ${c.nome}` });
  }

  /** A prévia: o meu cartão com o item, antes de comprar. */
  function previa(c: Cosmetico): void {
    const eu = ctx.eu();
    const perfil = dadosDoPrivado.perfil();
    const visual: Visual = { ...dadosDoPrivado.visual() };
    if (c.tipo === 'adesivo') visual.adesivos = [...(visual.adesivos ?? []).filter((x) => x !== c.id).slice(0, 2), c.id];
    else if (c.tipo !== 'tema') visual[c.tipo] = c.id;
    const cartao = el('div', { class: 'in-previa__cartao' });
    const desenhar = (arte: { banner?: string; cardBg?: string }): void => {
      cartao.replaceChildren(
        renderPersonCard({
          displayName: perfil?.displayName ?? eu.displayName,
          initials: perfil?.initials ?? eu.initials,
          username: perfil?.username,
          accentId: perfil?.accentId,
          fontId: perfil?.fontId,
          brilho: perfil?.brilho,
          photo: perfil?.photo ?? eu.photo,
          bio: perfil?.bio,
          customStatus: perfil?.customStatus,
          banner: arte.banner,
          cardBg: c.tipo === 'fundo' ? undefined : arte.cardBg,
          visual,
        }),
      );
    };
    desenhar({});
    void loadProfileArt(ctx.uid)
      .then((a) => desenhar(a as { banner?: string; cardBg?: string }))
      .catch(() => undefined);
    let fechar = (): void => undefined;
    const tenho = dadosDoPrivado.tem(c.id);
    const conteudo = el('div', { class: 'in-previa' }, [
      cartao,
      el('div', { class: 'in-previa__txt' }, [
        el('span', { class: 'in-rar', style: `--rar:${RARIDADES[c.raridade].b};width:fit-content` }, [tenho ? 'Prévia · já é sua' : 'Prévia · ainda não é sua']),
        el('h2', {}, [`${NOME_DO_TIPO[c.tipo]} ${c.nome} no seu perfil`]),
        el('p', {}, [c.tipo === 'som' ? 'Esse é o som que você vai ouvir quando chegar mensagem (só você ouve).' : 'Assim os seus amigos vão ver você no cartão e no perfil.']),
        c.como.tipo === 'insignia' && !tenho ? quadroDaInsignia(c.como.insignia) : false,
        el('div', { class: 'in-caixa__acoes', style: 'justify-content:flex-start' }, [
          ...(c.como.tipo === 'loja' && !tenho && aVenda(c, hoje(), testeDeEvento())
            ? [
                botao([moeda(), ` ${numero(c.como.preco)}  Comprar`], '', () => {
                  fechar();
                  janelaDeCompra(c);
                }),
              ]
            : []),
          // Modo de teste: qualquer item que só se ganha (evento, insígnia) dá para pegar direto.
          ...(emTeste() && !tenho && c.como.tipo !== 'loja'
            ? [
                botao(['Experimentar no teste'], 'in-btn--teste', () => {
                  void comprar(c.id).then(() => {
                    fechar();
                    showToast(`${c.nome} é seu (só no teste).`);
                    void alternarUso(ctx.uid, c);
                  });
                }),
              ]
            : []),
          ...(tenho
            ? [
                botao([estaUsando(c) ? 'Tirar' : 'Usar'], '', () => {
                  void alternarUso(ctx.uid, c);
                  fechar();
                }),
              ]
            : []),
          botao(['Voltar'], 'in-btn--sec', () => fechar()),
        ]),
      ]),
    ]);
    fechar = abrirJanela(conteudo, { rotulo: `Prévia de ${c.nome}` });
  }

  function comoGanhar(): void {
    let fechar = (): void => undefined;
    const linha = (ic: string, t: string, d: string): HTMLElement =>
      el('div', { class: 'in-lin' }, [el('span', { class: 'in-m__ic', 'aria-hidden': 'true' }, [ic]), el('span', { class: 'in-lin__t' }, [el('b', {}, [t]), el('small', { style: 'white-space:normal' }, [d])])]);
    const conteudo = el('div', { class: 'in-caixa', style: 'text-align:left;justify-items:stretch' }, [
      el('h2', {}, ['Como ganhar Loft Coins']),
      el('p', {}, ['Loft Coins nunca se compram com dinheiro: você ganha usando o Loft.']),
      el('div', { class: 'in-lista' }, [
        linha('🎯', 'Missões', 'Diárias, semanais e de jogo — cada uma paga sozinha quando você completa.'),
        linha('🏅', 'Insígnias', 'Cada insígnia nova dá moedas (quanto mais rara, mais).'),
        linha('🔥', 'Foguinhos', '+2 por dia em cada foguinho aceso.'),
        linha('🎂', 'Aniversário', '100 de presente do Loft no seu dia.'),
        linha('🐛', 'Bugs', '50 por bug confirmado (Configurações → Reportar bug).'),
        linha('🎄', 'Eventos', 'Caixinhas, missões e mini-jogos dos eventos (com teto por dia nos jogos).'),
      ]),
      el('div', { class: 'in-caixa__acoes' }, [
        botao(['Ver as missões'], '', () => {
          fechar();
          ctx.abrirTela('missoes');
        }),
        botao(['Fechar'], 'in-btn--sec', () => fechar()),
      ]),
    ]);
    fechar = abrirJanela(conteudo, { rotulo: 'Como ganhar Loft Coins' });
  }

  /* -------------------------------- os itens -------------------------------- */
  function preco(c: Cosmetico): HTMLElement {
    if (dadosDoPrivado.tem(c.id)) return el('span', { class: 'in-preco', style: 'color:var(--in-verde)' }, ['✓ É seu']);
    if (c.como.tipo === 'loja') return el('span', { class: 'in-preco' }, [moeda(), numero(c.como.preco)]);
    if (c.como.tipo === 'insignia') return el('span', { class: 'in-preco in-preco--evento' }, [`com a insígnia ${POR_ID.get(c.como.insignia)?.nome ?? ''}`]);
    if (emTeste()) return el('span', { class: 'in-preco in-preco--teste' }, ['experimentar no teste']);
    return el('span', { class: 'in-preco in-preco--evento' }, ['ganha no evento']);
  }

  function item(c: Cosmetico): HTMLElement {
    const b = el('button', { class: 'in-it', type: 'button', 'data-item': c.id, 'aria-label': `${c.nome}, ${NOME_DO_TIPO[c.tipo]}` }, [
      el('div', { class: 'in-it__amostra' }, [amostra(c, ctx.eu())]),
      el('b', {}, [c.nome]),
      el('small', {}, [NOME_DO_TIPO[c.tipo]]),
      raridade(c),
      preco(c),
    ]);
    b.addEventListener('click', () => {
      if (c.como.tipo === 'loja' && !dadosDoPrivado.tem(c.id) && aVenda(c, hoje(), testeDeEvento())) janelaDeCompra(c);
      else previa(c);
    });
    return b;
  }

  function grade(lista: Cosmetico[]): HTMLElement {
    return el('div', { class: 'in-gridloja' }, lista.map(item));
  }

  function secao(titulo: string, sub: string, acao?: { texto: string; fazer: () => void }): HTMLElement {
    const b = acao === undefined ? false : el('button', { type: 'button' }, [acao.texto]);
    if (b !== false) b.addEventListener('click', acao!.fazer);
    return el('div', { class: 'in-secao' }, [el('h2', {}, [titulo]), el('span', {}, [sub]), b]);
  }

  /* -------------------------------- as abas -------------------------------- */
  function destaques(): HTMLElement[] {
    const lista = vendaveis().filter((c) => c.colecao === undefined);
    const caros = lista.filter((c) => c.raridade === 'lendaria' || c.raridade === 'mitica' || c.raridade === 'epica');
    const destaque = caros[semana() % Math.max(1, caros.length)] ?? lista[0]!;
    const vendas = dadosDoPrivado.vendas();
    const giro = (c: Cosmetico): number => ((COSMETICOS.indexOf(c) * 7919 + semana() * 104729) % 1000) / 1000;
    const vitrine = lista
      .filter((c) => c.id !== destaque.id)
      .sort((a, b) => (vendas.get(b.id) ?? 0) - (vendas.get(a.id) ?? 0) || giro(a) - giro(b))
      .slice(0, 6);
    const temVenda = vitrine.some((c) => (vendas.get(c.id) ?? 0) > 0);
    const preco0 = destaque.como.tipo === 'loja' ? destaque.como.preco : 0;
    const tenho = dadosDoPrivado.tem(destaque.id);
    const partes: HTMLElement[] = [
      el('div', { class: 'in-hero' }, [
        el('div', { class: 'in-hero__esq' }, [
          el('span', { class: 'in-rar', style: `--rar:${RARIDADES[destaque.raridade].b};width:fit-content` }, [`${RARIDADES[destaque.raridade].nome} · destaque da semana`]),
          el('h2', {}, [`${NOME_DO_TIPO[destaque.tipo]} ${destaque.nome}`]),
          el('p', {}, [destaque.desc ?? 'O item da semana na vitrine da Loja.']),
          el('div', { class: 'in-hero__botoes' }, [
            tenho ? botao(['✓ É seu · Meus itens'], 'in-btn--sec', () => trocarAba('meus')) : botao([moeda(false), ` ${numero(preco0)}  Comprar`], '', () => janelaDeCompra(destaque)),
            botao(['👁️ Ver no meu perfil'], 'in-btn--sec', () => previa(destaque)),
          ]),
        ]),
        el('div', { class: 'in-hero__dir' }, [el('div', { class: 'in-hero__amostra' }, [amostra(destaque, ctx.eu(), 'xl')])]),
      ]),
      secao(temVenda ? 'Mais vendidos' : 'Vitrine da semana', 'trocam toda segunda', { texto: 'Ver tudo', fazer: () => trocarAba('navegar') }),
      grade(vitrine),
    ];
    const ev = evento;
    if (ev !== null) {
      const doNatal = COSMETICOS.filter((c) => c.colecao === ev.id).slice(0, 6);
      partes.push(secao(`${ev.emoji} Do ${ev.nome.replace('no Loft', '').trim()} ${ev.ano}`, 'os da loja dá pra comprar; os do evento só ganhando', { texto: 'Abrir a aba do evento', fazer: () => trocarAba('natal') }), grade(doNatal));
    }
    return partes;
  }

  function navegar(): HTMLElement[] {
    const lista = COSMETICOS.filter((c) => c.tipo === tipoNavegar && (c.como.tipo !== 'evento' || dadosDoPrivado.tem(c.id)) && (c.como.tipo !== 'loja' || aVenda(c, hoje(), testeDeEvento()) || dadosDoPrivado.tem(c.id))).sort(
      (a, b) => ORDEM_DAS_RARIDADES.indexOf(a.raridade) - ORDEM_DAS_RARIDADES.indexOf(b.raridade) || (a.como.tipo === 'loja' ? a.como.preco : 0) - (b.como.tipo === 'loja' ? b.como.preco : 0),
    );
    return [
      el('div', { style: 'margin-bottom:14px' }, [abas(TIPOS, tipoNavegar, (t) => {
        tipoNavegar = t;
        desenhar();
      }, 'Tipos')]),
      lista.length === 0 ? el('p', { class: 'in-vazio' }, ['Nada desse tipo na loja agora.']) : grade(lista),
    ];
  }

  function natal(): HTMLElement[] {
    const ev = evento;
    if (ev === null) return [el('p', { class: 'in-vazio' }, ['A aba do evento só aparece durante o evento.'])];
    const da = COSMETICOS.filter((c) => c.colecao === ev.id);
    return [
      secao('Pra comprar', `só até ${ev.fim.slice(8)}/${ev.fim.slice(5, 7)}`),
      grade(da.filter((c) => c.como.tipo === 'loja')),
      secao('Só ganhando no evento', 'pela trilha, caixinhas e recordes'),
      grade(da.filter((c) => c.como.tipo === 'evento')),
    ];
  }

  function meus(): HTMLElement[] {
    const lista = COSMETICOS.filter((c) => c.tipo === tipoMeus);
    const tenho = lista.filter((c) => dadosDoPrivado.tem(c.id));
    const resto = lista.filter((c) => !dadosDoPrivado.tem(c.id) && (c.como.tipo !== 'loja' || aVenda(c, hoje(), testeDeEvento())) && (c.como.tipo !== 'evento' || EVENTO_POR_ID.get(c.como.evento)?.id === evento?.id));
    const flocos = dadosDoPrivado.meuEvento().flocos;
    const meuItem = (c: Cosmetico): HTMLElement => {
      const usando = estaUsando(c);
      const acao = botao([usando ? 'Tirar' : 'Usar'], usando ? 'in-btn--sec in-btn--peq' : 'in-btn--peq', () => {
        void alternarUso(ctx.uid, c).then(() => desenhar());
      });
      return el('div', { class: `in-it${usando ? ' is-usando' : ''}`, 'data-item': c.id }, [
        el('div', { class: 'in-it__amostra' }, [amostra(c, ctx.eu())]),
        el('b', {}, [c.nome]),
        el('small', {}, [usando ? 'Em uso' : c.colecao !== undefined ? `${EVENTO_POR_ID.get(c.colecao)?.nome ?? ''} ${c.ano ?? ''}`.trim() : c.como.tipo === 'insignia' ? 'da insígnia' : 'da loja']),
        acao,
      ]);
    };
    const trancado = (c: Cosmetico): HTMLElement => {
      const degrau = evento?.trilha.find((d) => d.premio.cosmetico === c.id);
      const b = el('button', { class: 'in-it is-trancado', type: 'button', 'data-item': c.id }, [
        el('div', { class: 'in-it__amostra' }, [amostra(c, ctx.eu())]),
        el('b', {}, [c.nome]),
        el('small', {}, [degrau !== undefined ? `falta ❄ ${Math.max(0, degrau.flocos - flocos)}` : c.como.tipo === 'loja' ? 'na loja' : c.como.tipo === 'insignia' ? 'com a insígnia' : 'no evento']),
        c.como.tipo === 'loja' ? el('span', { class: 'in-preco' }, [moeda(), numero(c.como.preco)]) : el('span', { class: 'in-preco' }, ['🔒']),
      ]);
      b.addEventListener('click', () => (c.como.tipo === 'loja' ? janelaDeCompra(c) : previa(c)));
      return b;
    };
    const partes: HTMLElement[] = [
      el('div', { style: 'margin-bottom:14px' }, [abas(TIPOS, tipoMeus, (t) => {
        tipoMeus = t;
        desenhar();
      }, 'Tipos')]),
    ];
    if (tenho.length === 0) partes.push(el('p', { class: 'in-vazio', style: 'margin-bottom:12px' }, ['Você ainda não tem nada desse tipo.']));
    // Os que faltam: primeiro os de insígnia e de evento (são "seus" de pegar), depois os da loja.
    const ordem = (c: Cosmetico): number => (c.como.tipo === 'insignia' ? 0 : c.como.tipo === 'evento' ? 1 : 2);
    partes.push(el('div', { class: 'in-gridloja' }, [...tenho.map(meuItem), ...[...resto].sort((a, b) => ordem(a) - ordem(b)).slice(0, 12).map(trancado)]));
    return partes;
  }

  function trocarAba(a: Aba): void {
    aba = a;
    rolar.scrollTop = 0;
    desenhar();
  }

  function desenhar(): void {
    evento = eventoNoAr();
    const topo = rolar.scrollTop;
    const lista: Array<{ id: Aba; nome: string; natal?: boolean }> = [
      { id: 'destaques', nome: 'Destaques' },
      { id: 'navegar', nome: 'Navegar' },
      ...(evento === null ? [] : [{ id: 'natal' as const, nome: ctx.chips() === null ? `${evento.emoji} ${evento.nome.replace('no Loft', '').trim()} ${evento.ano}` : evento.emoji, natal: true }]),
      { id: 'meus', nome: ctx.chips() === null ? 'Meus itens' : 'Meus' },
    ];
    const saldo = dadosDoPrivado.moedas();
    const chips = ctx.chips();
    rolar.replaceChildren(
      ...(chips === null ? [] : [chips]),
      el('div', { class: 'in-topo' }, [
        el('h1', {}, ['Loja']),
        abas(lista, aba, trocarAba, 'Abas da Loja'),
        el('div', { class: 'in-topo__dir' }, [
          el('span', { class: 'in-saldo', role: 'status', 'aria-label': `${saldo ?? 0} Loft Coins` }, [moeda(false), saldo === null ? '…' : chips === null ? `${numero(saldo)} Loft Coins` : numero(saldo)]),
          chips === null ? botao(['Como ganhar mais'], 'in-btn--sec', comoGanhar) : false,
        ].filter((x): x is HTMLElement => x !== false)),
      ]),
      ...(aba === 'destaques' ? destaques() : aba === 'navegar' ? navegar() : aba === 'natal' ? natal() : meus()),
    );
    rolar.scrollTop = topo;
  }

  desenhar();
  const pararPrivado = aoMudarPrivado(desenhar);
  // Item de insígnia: quem tem a insígnia recebe o item sozinho (sem botão). O carteiro confere.
  const jaPedidos = new Set<string>();
  const pararInsignias = ouvirInsignias(ctx.uid, (dados) => {
    minhasInsignias = dados;
    if (emTeste()) return;
    for (const c of COSMETICOS) {
      if (c.como.tipo !== 'insignia' || !dados.tem.has(c.como.insignia) || dadosDoPrivado.tem(c.id) || jaPedidos.has(c.id)) continue;
      jaPedidos.add(c.id);
      void comprar(c.id).catch(() => undefined);
    }
  });
  const parar = (): void => {
    pararPrivado();
    pararInsignias();
  };
  return { element, atualizar: desenhar, parar };
}
