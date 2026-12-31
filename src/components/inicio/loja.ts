import { avatarEl, el, iconEl } from '../../lib/dom';
import { aplicarFundoEEfeito, comVisual } from '../../lib/cosmeticos-ui';
import { TEMAS_DE_EVENTO } from '../../lib/appearance';
import type { ThemeId } from '../../lib/appearance';
import { tocarSomDaLoja } from '../../lib/sons-do-loft';
import { logoIcon, playIcon } from '../../lib/icons';
import { aVenda, COSMETICOS } from '../../lib/cosmeticos';
import type { Cosmetico, TipoDeCosmetico, Visual } from '../../lib/cosmeticos';
import { comprar } from '../../lib/loja';
import { comprarConvites, PACOTES_DE_CONVITE } from '../../lib/convites';
import { diaDeHoje } from '../../lib/missoes';
import { eventoChegando, eventoNoAr, testeDeEvento } from '../../lib/eventos-app';
import { caixasDo, contadorDoEvento, EVENTO_POR_ID } from '../../lib/eventos';
import { POR_ID, RARIDADES, ORDEM_DAS_RARIDADES } from '../../lib/insignias';
import { loadProfileArt } from '../../lib/profile';
import { renderPersonCard } from '../person-card/person-card';
import { showToast } from '../toast/toast';
import { medalha, ouvirInsignias } from '../insignias/insignias-ui';
import type { DadosDeInsignias } from '../insignias/insignias-ui';
import './loja.css';
import './loja-10.css';
import { cenaDoNatal, abrirJanela, amostra, barra, botao, faltaPraVirar, moeda, NOME_DO_TIPO, numero, raridade, vitrineDeHoje } from './comum';
import type { ContextoDoPrivado, TelaMontada } from './contexto';
import { peca } from './eventos';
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

type Aba = 'loja' | 'meus';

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

/** O Loft inteiro, pequenininho, nas cores do tema (as mesmas regras de tokens.css). */
function appEmMiniatura(c: Cosmetico): HTMLElement {
  const tema = (Object.keys(TEMAS_DE_EVENTO) as ThemeId[]).find((k) => TEMAS_DE_EVENTO[k] === c.id) ?? 'noite';
  const linha = (larg: number): HTMLElement => el('i', { class: 'lj-pv-app__linha', style: `width:${larg}%` });
  const msg = (cor: string, nome: string, largs: number[]): HTMLElement =>
    el('div', { class: 'lj-pv-app__msg' }, [
      el('i', { class: 'lj-pv-app__av', style: `background:${cor}` }),
      el('div', {}, [el('b', {}, [nome]), ...largs.map(linha)]),
    ]);
  return el('div', { class: 'lj-pv-app tema-amostra', 'data-tema': tema, 'aria-hidden': 'true' }, [
    el('div', { class: 'lj-pv-app__trilho' }, [
      el('span', { class: 'lj-pv-app__logo' }, [iconEl(logoIcon(18))]),
      ...['#5b8cff', '#2bb3a3', '#3fa36b'].map((cor) => el('i', { class: 'lj-pv-app__grupo', style: `background:${cor}` })),
    ]),
    el('div', { class: 'lj-pv-app__coluna' }, [
      el('b', {}, ['Os de sempre']),
      el('small', {}, ['TEXTO']),
      el('span', { class: 'is-ativo' }, ['# geral']),
      el('span', {}, ['# anúncios']),
      el('small', {}, ['VOZ']),
      el('span', {}, ['Sala Principal']),
    ]),
    el('div', { class: 'lj-pv-app__chat' }, [
      el('div', { class: 'lj-pv-app__topo' }, ['# geral']),
      el('div', { class: 'lj-pv-app__msgs' }, [
        msg('#e0679a', 'Lucas', [70, 45]),
        msg('#8b5cf6', 'Você', [55]),
        msg('#2bb3a3', 'Pedro', [80, 60, 30]),
      ]),
      el('div', { class: 'lj-pv-app__caixa' }, ['Mensagem para #geral']),
    ]),
  ]);
}

/** O som: uma mensagem chegando e o botão de ouvir de novo. */
function palcoDoSom(c: Cosmetico): HTMLElement {
  const ouvir = el('button', { class: 'lj-pv-som__tocar', type: 'button', 'aria-label': `Ouvir ${c.nome}` }, [iconEl(playIcon(26))]);
  const aviso = el('div', { class: 'lj-pv-som__aviso' }, [
    el('i', { class: 'lj-pv-app__av', style: 'background:#e0679a' }),
    el('div', {}, [el('b', {}, ['Lucas']), el('span', {}, ['bora jogar hoje?'])]),
  ]);
  ouvir.addEventListener('click', () => {
    tocarSomDaLoja(c.id);
    aviso.classList.remove('is-chegando');
    void aviso.offsetWidth;
    aviso.classList.add('is-chegando');
  });
  return el('div', { class: 'lj-pv-palco lj-pv-som' }, [aviso, ouvir, el('small', {}, ['Toque pra ouvir'])]);
}

export function renderLoja(ctx: ContextoDoPrivado): TelaMontada {
  const rolar = el('div', { class: 'in__rolar' });
  const element = el('section', { class: 'in in--loja', 'aria-label': 'Loja' }, [rolar]);
  let aba: Aba = 'loja';
  let tipoMeus: TipoDeCosmetico = 'moldura';
  // 1.0: a Loja abre em prateleiras (uma fileira por tipo); "Ver todas" abre o tipo inteiro.
  let verTipo: TipoDeCosmetico | 'insignia' | null = null;
  // Patch 9: as listas longas mostram 2 fileiras e abrem no "Ver todos".
  const abertas = new Set<string>();
  const comprando = new Set<string>();

  const hoje = (): string => diaDeHoje();
  // 0.20: a aba do evento já aparece com o evento marcado (dá para ver antes; comprar, só no ar).
  let evento = eventoNoAr() ?? eventoChegando();
  const saldoDeFlocos = (): number => dadosDoPrivado.meuEvento().flocos - dadosDoPrivado.meuEvento().gastos;
  const floco = (px = 17): HTMLElement => peca('floco', px);
  const compravel = (c: Cosmetico): boolean => c.como.tipo === 'flocos' ? eventoNoAr() !== null && aVenda(c, hoje(), true) : aVenda(c, hoje(), testeDeEvento());
  const vendaveis = (): Cosmetico[] => COSMETICOS.filter((c) => aVenda(c, hoje(), testeDeEvento()) && (c.colecao === undefined || evento?.id === c.colecao));

  /* ------------------------------- comprar ------------------------------- */
  function janelaDeCompra(c: Cosmetico): void {
    if (c.como.tipo !== 'loja' && c.como.tipo !== 'flocos') return;
    const emFlocos = c.como.tipo === 'flocos';
    const preco = c.como.preco;
    const saldo = emFlocos ? saldoDeFlocos() : (dadosDoPrivado.moedas() ?? 0);
    const dinheiro = (): HTMLElement => (emFlocos ? floco() : moeda());
    let fechar = (): void => undefined;
    const comprarBtn = botao([dinheiro(), ` ${numero(preco)}  Comprar`], '', () => {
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
          ? [`${c.ano !== undefined ? 'Fica com você pra sempre, com o ano marcado.' : 'Fica com você pra sempre.'} Você tem `, dinheiro(), ` ${numero(saldo)} e vai ficar com `, dinheiro(), ` ${numero(saldo - preco)}.${emFlocos ? ' A trilha de prêmios não volta pra trás.' : ''}`]
          : [emFlocos ? `Faltam ${numero(preco - saldo)} flocos. Jogue e faça as missões do evento pra juntar mais!` : `Faltam ${numero(preco - saldo)} Loft Coins. Faça missões pra juntar mais!`],
      ),
      el('div', { class: 'in-caixa__acoes' }, [comprarBtn, botao(['Cancelar'], 'in-btn--sec', () => fechar())]),
    ]);
    fechar = abrirJanela(conteudo, { rotulo: `Comprar ${c.nome}` });
  }

  /**
   * A prévia, antes de comprar: cada tipo mostra onde o item aparece de verdade
   * (12/12/2026). Tema = o Loft inteiro; som = tocar; moldura/aura = a foto
   * grande; efeito = o nome; fundo e adesivo = o cartão.
   */
  function previa(c: Cosmetico): void {
    const eu = ctx.eu();
    const perfil = dadosDoPrivado.perfil();
    const visual: Visual = { ...dadosDoPrivado.visual() };
    if (c.tipo === 'adesivo') visual.adesivos = [...(visual.adesivos ?? []).filter((x) => x !== c.id).slice(0, 2), c.id];
    else if (c.tipo !== 'tema' && c.tipo !== 'som') visual[c.tipo] = c.id;
    const nomeTxt = perfil?.displayName ?? eu.displayName;
    const iniciais = perfil?.initials ?? eu.initials;
    const foto = perfil?.photo ?? eu.photo;
    const cartao = el('div', { class: 'in-previa__cartao' });
    const desenhar = (arte: { banner?: string; cardBg?: string }): void => {
      cartao.replaceChildren(
        renderPersonCard({
          displayName: nomeTxt,
          initials: iniciais,
          username: perfil?.username,
          accentId: perfil?.accentId,
          fontId: perfil?.fontId,
          brilho: perfil?.brilho,
          photo: foto,
          bio: perfil?.bio,
          customStatus: perfil?.customStatus,
          banner: arte.banner,
          cardBg: c.tipo === 'fundo' ? undefined : arte.cardBg,
          visual,
        }),
      );
    };
    const comCartao = c.tipo === 'adesivo' || c.tipo === 'fundo';
    if (comCartao) {
      desenhar({});
      void loadProfileArt(ctx.uid)
        .then((a) => desenhar(a as { banner?: string; cardBg?: string }))
        .catch(() => undefined);
    }
    const palco = ((): HTMLElement => {
      switch (c.tipo) {
        case 'tema':
          return appEmMiniatura(c);
        case 'som':
          return palcoDoSom(c);
        case 'moldura':
        case 'aura':
          return el('div', { class: 'lj-pv-palco lj-pv-foto' }, [
            comVisual(avatarEl(iniciais, 'xl', 'lj-pv-foto__av', foto, ctx.uid), c.tipo === 'moldura' ? { moldura: c.id } : { aura: c.id }),
            el('b', { class: 'lj-pv-foto__nome' }, [nomeTxt]),
          ]);
        case 'efeito': {
          const nome = el('b', { class: 'lj-pv-efeito__nome' }, [nomeTxt]);
          aplicarFundoEEfeito(null, nome, { efeito: c.id });
          return el('div', { class: 'lj-pv-palco lj-pv-efeito' }, [comVisual(avatarEl(iniciais, 'lg', '', foto, ctx.uid), visual), nome]);
        }
        default:
          return cartao;
      }
    })();
    const TITULO: Record<TipoDeCosmetico, string> = {
      tema: `${c.nome} no Loft inteiro`,
      som: `Som ${c.nome} nas suas mensagens`,
      moldura: `Moldura ${c.nome} na sua foto`,
      aura: `Aura ${c.nome} na sua foto`,
      efeito: c.nome.toLowerCase().includes('nome') ? c.nome : `Efeito ${c.nome} no seu nome`,
      adesivo: `Adesivo ${c.nome} na capa do seu cartão`,
      fundo: `Fundo ${c.nome} no seu cartão`,
    };
    const TEXTO: Record<TipoDeCosmetico, string> = {
      tema: 'Assim o Loft fica pra você: as conversas, as barras e as cores. Só você vê o tema.',
      som: 'Esse é o som que você vai ouvir quando chegar mensagem (só você ouve).',
      moldura: 'Fica em volta da sua foto, no cartão e no perfil. Seus amigos veem.',
      aura: 'Uma luz atrás da sua foto, no cartão e no perfil. Seus amigos veem.',
      efeito: 'Fica no seu nome, no cartão e no perfil. Seus amigos veem.',
      adesivo: 'Fica colado na capa do seu cartão (cabem até 3). Seus amigos veem.',
      fundo: 'Fica atrás do seu cartão e na capa do seu perfil. Seus amigos veem.',
    };
    let fechar = (): void => undefined;
    const tenho = dadosDoPrivado.tem(c.id);
    const conteudo = el('div', { class: `in-previa in-previa--${c.tipo}`, style: `--rar:${RARIDADES[c.raridade].b}` }, [
      palco,
      el('div', { class: 'in-previa__txt' }, [
        el('span', { class: 'in-rar', style: `--rar:${RARIDADES[c.raridade].b};width:fit-content` }, [tenho ? 'Prévia · já é sua' : 'Prévia · ainda não é sua']),
        el('h2', {}, [TITULO[c.tipo]]),
        el('p', {}, [TEXTO[c.tipo]]),
        c.como.tipo === 'insignia' && !tenho ? quadroDaInsignia(c.como.insignia) : false,
        el('div', { class: 'in-caixa__acoes', style: 'justify-content:flex-start' }, [
          ...((c.como.tipo === 'loja' || c.como.tipo === 'flocos') && !tenho && compravel(c)
            ? [
                botao([c.como.tipo === 'flocos' ? floco() : moeda(), ` ${numero(c.como.preco)}  Comprar`], '', () => {
                  fechar();
                  janelaDeCompra(c);
                }),
              ]
            : []),
          // Modo de teste: qualquer item que só se ganha (evento, insígnia) dá para pegar direto.
          ...(emTeste() && !tenho && c.como.tipo !== 'loja' && c.como.tipo !== 'flocos'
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
    if (c.como.tipo === 'flocos') return el('span', { class: 'in-preco' }, [floco(), numero(c.como.preco)]);
    if (c.como.tipo === 'insignia') return el('span', { class: 'in-preco in-preco--evento' }, [`com a insígnia ${POR_ID.get(c.como.insignia)?.nome ?? ''}`]);
    return comoGanhaNoEvento(c);
  }

  /** O item que só se ganha: em qual missão, degrau da trilha ou caixinha ele está. */
  function comoGanhaNoEvento(c: Cosmetico): HTMLElement {
    const ev = c.colecao === undefined ? undefined : EVENTO_POR_ID.get(c.colecao);
    const missao = ev?.missoes.find((m) => m.premio.cosmetico === c.id);
    if (missao !== undefined) {
      const feito = Math.min(missao.alvo, contadorDoEvento(dadosDoPrivado.meuEvento(), missao.conta));
      return el('div', { class: 'in-ganha' }, [el('span', {}, [missao.nome]), barra((feito / missao.alvo) * 100, 'natal'), el('small', {}, [`${numero(feito)} de ${numero(missao.alvo)}${missao.unidade === 'min' ? ' min' : ''}`])]);
    }
    const degrau = ev?.trilha.find((d) => d.premio.cosmetico === c.id);
    if (degrau !== undefined) return el('span', { class: 'in-preco in-preco--evento' }, ['Trilha · ', floco(), ` ${numero(degrau.flocos)}`]);
    const caixa = ev === undefined ? undefined : caixasDo(ev).find((x) => x.premio.cosmetico === c.id);
    return el('span', { class: 'in-preco in-preco--evento' }, [caixa === undefined ? 'ganha no evento' : `Caixinha de ${caixa.dia.slice(8)}/${caixa.dia.slice(5, 7)}`]);
  }

  /** 11/12 (Patch 9): o cartão do item — a amostra num palco com a cor da raridade. */
  function item(c: Cosmetico, grande = false): HTMLElement {
    const r = RARIDADES[c.raridade];
    const tenho = dadosDoPrivado.tem(c.id);
    const b = el('button', { class: `lj-it${grande ? ' lj-it--grande' : ''}${tenho ? ' is-meu' : ''}`, type: 'button', 'data-item': c.id, style: `--rar:${r.b}`, 'aria-label': `${c.nome}, ${NOME_DO_TIPO[c.tipo]}, ${r.nome}` }, [
      el('div', { class: 'lj-it__palco' }, [
        el('span', { class: 'lj-it__rar' }, [r.nome]),
        c.ano === undefined ? false : el('span', { class: 'lj-it__ano' }, [String(c.ano)]),
        el('div', { class: 'lj-it__amostra' }, [amostra(c, ctx.eu(), grande ? 'xl' : 'lg')]),
      ]),
      el('div', { class: 'lj-it__txt' }, [el('b', {}, [c.nome]), el('small', {}, [NOME_DO_TIPO[c.tipo]])]),
      el('div', { class: 'lj-it__pe' }, [preco(c)]),
    ]);
    // 12/12/2026: todo item abre a prévia primeiro (o Comprar fica nela).
    b.addEventListener('click', () => previa(c));
    return b;
  }

  function grade(lista: Cosmetico[], classe = ''): HTMLElement {
    return el('div', { class: `lj-grade ${classe}` }, lista.map((c) => item(c)));
  }

  /** Grade que começa com 2 fileiras (12 no PC, 6 no celular) e um "Ver todos". */
  function gradeCurta(id: string, lista: Cosmetico[]): HTMLElement[] {
    const max = ctx.chips() === null ? 12 : 6;
    if (lista.length <= max || abertas.has(id)) return [grade(lista)];
    const mais = el('button', { class: 'lj-mais', type: 'button' }, [`Ver todos os ${lista.length}`]);
    mais.addEventListener('click', () => {
      abertas.add(id);
      desenhar();
    });
    return [grade(lista.slice(0, max)), mais];
  }

  function secao(titulo: string, sub: string, acao?: { texto: string; fazer: () => void }): HTMLElement {
    const b = acao === undefined ? false : el('button', { type: 'button', class: 'lj-sec__acao' }, [acao.texto]);
    if (b !== false) b.addEventListener('click', acao!.fazer);
    return el('div', { class: 'lj-sec' }, [el('div', {}, [el('h2', {}, [titulo]), sub === '' ? false : el('span', {}, [sub])]), b]);
  }

  const dm = (dia: string): string => `${dia.slice(8)}/${dia.slice(5, 7)}`;
  const diasAte = (dia: string): number => Math.round((Date.parse(`${dia}T12:00:00Z`) - Date.parse(`${hoje()}T12:00:00Z`)) / 86_400_000);
  const peso = (c: Cosmetico): number => ORDEM_DAS_RARIDADES.indexOf(c.raridade);

  /* ----------------------------- 1. o evento ----------------------------- */
  function doEvento(): HTMLElement[] {
    const ev = evento;
    if (ev === null) return [];
    const noAr = eventoNoAr() !== null;
    const da = COSMETICOS.filter((c) => c.colecao === ev.id).sort((a, b) => peso(b) - peso(a));
    const daMissao = new Set(ev.missoes.map((m) => m.premio.cosmetico));
    const paraComprar = da.filter((c) => c.como.tipo === 'flocos' && !dadosDoPrivado.tem(c.id));
    const dasMissoes = da.filter((c) => c.como.tipo === 'evento' && daMissao.has(c.id) && !dadosDoPrivado.tem(c.id));
    const daTrilha = da.filter((c) => c.como.tipo === 'evento' && !daMissao.has(c.id) && !dadosDoPrivado.tem(c.id));
    const faltam = diasAte(noAr ? ev.fim : ev.inicio);
    const quando = noAr
      ? faltam <= 0 ? 'Último dia!' : `Sai da Loja em ${faltam} ${faltam === 1 ? 'dia' : 'dias'} · ${dm(ev.fim)}`
      : `Abre em ${dm(ev.inicio)} · dá pra escolher desde já`;
    const nome = `${ev.nome.replace('no Loft', '').trim()} ${ev.ano}`;
    return [
      el('section', { class: 'lj-ev', 'aria-label': `Coleção ${nome}` }, [
        cenaDoNatal(),
        el('div', { class: 'lj-ev__veu' }),
        el('div', { class: 'lj-ev__txt' }, [
          el('span', { class: 'in-selo' }, [`${ev.emoji} Coleção de ${nome}`]),
          el('h2', { class: 'in__px' }, ['SÓ NO NATAL']),
          el('p', {}, [`${da.length} itens que só existem em ${ev.ano}. Compre com flocos ou ganhe nas missões, na trilha e nas caixinhas.`]),
          el('div', { class: 'lj-ev__linha' }, [
            el('span', { class: 'lj-ev__quando' }, [quando]),
            el('span', { class: 'lj-ev__flocos' }, [floco(20), el('b', {}, [numero(saldoDeFlocos())]), el('small', {}, ['flocos'])]),
          ]),
          el('div', { class: 'in-banner__botoes' }, [botao([noAr ? 'Ganhar flocos' : 'Ver o evento'], 'in-btn--natal', () => ctx.abrirTela('eventos'))]),
        ]),
      ]),
      ...(paraComprar.length === 0
        ? []
        : [secao('Comprar com flocos', noAr ? 'gastar não atrasa a trilha de prêmios' : `à venda a partir de ${dm(ev.inicio)}`), ...gradeCurta('flocos', paraComprar)]),
      ...(dasMissoes.length === 0 ? [] : [secao('Prêmios das missões', 'complete a missão do evento e o item é seu'), grade(dasMissoes)]),
      ...(daTrilha.length === 0
        ? []
        : [secao('Trilha e caixinhas', 'os prêmios da tela do evento', { texto: 'Abrir o evento', fazer: () => ctx.abrirTela('eventos') }), grade(daTrilha)]),
    ];
  }

  /** O meu cartão vestindo o item (a prévia de verdade, não um desenho solto). */
  function cartaoCom(c: Cosmetico): HTMLElement {
    const eu = ctx.eu();
    const perfil = dadosDoPrivado.perfil();
    const visual: Visual = { ...dadosDoPrivado.visual() };
    if (c.tipo === 'adesivo') visual.adesivos = [...(visual.adesivos ?? []).filter((x) => x !== c.id).slice(0, 2), c.id];
    else if (c.tipo !== 'tema') visual[c.tipo] = c.id;
    const caixa = el('div', { class: 'in-previa__cartao' });
    const desenharCartao = (arte: { banner?: string; cardBg?: string }): void => {
      caixa.replaceChildren(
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
    desenharCartao({});
    void loadProfileArt(ctx.uid)
      .then((a) => desenharCartao(a as { banner?: string; cardBg?: string }))
      .catch(() => undefined);
    return caixa;
  }

  /* ------------------------- 2. o destaque da semana ------------------------- */
  function destaqueDaSemana(): Cosmetico | undefined {
    const lista = vendaveis().filter((c) => c.colecao === undefined && c.como.tipo === 'loja' && !dadosDoPrivado.tem(c.id));
    // Fundo, moldura e aura aparecem bem no cartão; adesivo e som não seguram um destaque.
    const bons = lista.filter((c) => (c.tipo === 'fundo' || c.tipo === 'moldura' || c.tipo === 'aura' || c.tipo === 'efeito') && peso(c) >= ORDEM_DAS_RARIDADES.indexOf('rara'));
    return bons[semana() % Math.max(1, bons.length)] ?? lista[0];
  }

  function destaque(): HTMLElement[] {
    const d = destaqueDaSemana();
    if (d === undefined) return [];
    const r = RARIDADES[d.raridade];
    const tenho = dadosDoPrivado.tem(d.id);
    const precoD = d.como.tipo === 'loja' ? d.como.preco : 0;
    return [
      el('section', { class: 'lj-hero', style: `--rar:${r.b}`, 'aria-label': 'Destaque da semana' }, [
        el('div', { class: 'lj-hero__txt' }, [
          el('span', { class: 'lj-hero__selo' }, [`Destaque da semana · ${r.nome}`]),
          el('h2', {}, [d.nome]),
          el('small', {}, [NOME_DO_TIPO[d.tipo]]),
          el('p', {}, [d.desc ?? 'O item da semana na vitrine da Loja.']),
          el('div', { class: 'in-hero__botoes' }, [
            tenho ? botao(['✓ É seu'], 'in-btn--sec', () => trocarAba('meus')) : botao([moeda(false), ` ${numero(precoD)}  Comprar`], '', () => janelaDeCompra(d)),
          ]),
          el('small', { class: 'lj-hero__troca' }, ['Troca toda segunda']),
        ]),
        el('div', { class: 'lj-hero__cartao' }, [cartaoCom(d)]),
      ]),
    ];
  }

  /* --------------------- 3. a vitrine de hoje (1.0, ao lado do destaque) --------------------- */
  const contador = el('span', { class: 'lj-vit__troca' });
  function vitrine(): HTMLElement | false {
    // O destaque da semana já está do lado: não repete na vitrine.
    const doDestaque = destaqueDaSemana()?.id;
    const itens = vitrineDeHoje(hoje(), (id) => id === doDestaque || dadosDoPrivado.tem(id), 4);
    if (itens.length === 0) return false;
    contador.textContent = `troca em ${faltaPraVirar()}`;
    return el('section', { class: 'lj-vit', 'aria-label': 'Vitrine de hoje' }, [
      el('div', { class: 'lj-vit__topo' }, [el('h2', {}, ['Vitrine de hoje']), contador]),
      el('div', { class: 'lj-vit__grade' }, itens.map((c) => item(c))),
    ]);
  }

  /* --------------------------- 4. as prateleiras (1.0) --------------------------- */
  /** O que está à venda na Loja do Loft (fora de evento) e a pessoa ainda não tem. */
  const daLoja = (): Cosmetico[] =>
    COSMETICOS.filter((c) => c.colecao === undefined && !dadosDoPrivado.tem(c.id) && c.como.tipo === 'loja' && aVenda(c, hoje(), testeDeEvento())).sort(
      (a, b) => peso(b) - peso(a) || (b.como.tipo === 'loja' ? b.como.preco : 0) - (a.como.tipo === 'loja' ? a.como.preco : 0),
    );
  const dasInsignias = (): Cosmetico[] => COSMETICOS.filter((c) => c.como.tipo === 'insignia' && !dadosDoPrivado.tem(c.id)).sort((a, b) => peso(b) - peso(a));

  const NOME_CHEIO: Record<TipoDeCosmetico | 'insignia', { nome: string; sub: string }> = {
    moldura: { nome: 'Molduras', sub: 'o aro em volta da sua foto' },
    aura: { nome: 'Auras', sub: 'a luz atrás da sua foto' },
    fundo: { nome: 'Fundos do cartão', sub: 'o fundo do seu perfil' },
    efeito: { nome: 'Efeitos no nome', sub: 'seu nome com brilho' },
    adesivo: { nome: 'Adesivos', sub: 'até 3 colados no seu cartão' },
    tema: { nome: 'Temas', sub: 'as cores do Loft inteiro' },
    som: { nome: 'Sons de mensagem', sub: 'o som que você ouve ao chegar mensagem' },
    insignia: { nome: 'Ganhe com insígnias', sub: 'não se compra: vem com a insígnia' },
  };

  function prateleira(id: TipoDeCosmetico | 'insignia', lista: Cosmetico[]): HTMLElement[] {
    if (lista.length === 0) return [];
    const todas = el('button', { type: 'button', class: 'lj-sec__acao' }, [`Ver ${lista.length === 1 ? 'o item' : `todos os ${lista.length}`} ›`]);
    todas.addEventListener('click', () => {
      verTipo = id;
      rolar.scrollTop = 0;
      desenhar();
    });
    return [
      el('div', { class: 'lj-sec lj-sec--prat', 'data-prateleira': id }, [el('div', {}, [el('h2', {}, [NOME_CHEIO[id].nome]), el('span', {}, [NOME_CHEIO[id].sub])]), todas]),
      el('div', { class: 'lj-grade lj-fila' }, lista.map((c) => item(c))),
    ];
  }

  function prateleiras(): HTMLElement[] {
    const lista = daLoja();
    return [
      ...TIPOS.flatMap((t) => prateleira(t.id, lista.filter((c) => c.tipo === t.id))),
      ...prateleira('insignia', dasInsignias()),
    ];
  }

  /** "Ver todos": o tipo inteiro, com os outros tipos ao lado para trocar. */
  function tipoInteiro(id: TipoDeCosmetico | 'insignia'): HTMLElement[] {
    const lista = daLoja();
    const deCada = (t: TipoDeCosmetico | 'insignia'): Cosmetico[] => (t === 'insignia' ? dasInsignias() : lista.filter((c) => c.tipo === t));
    const tipos = [...TIPOS.map((t) => t.id), 'insignia' as const].filter((t) => deCada(t).length > 0);
    const chip = (t: TipoDeCosmetico | 'insignia'): HTMLElement => {
      const b = el('button', { class: `lj-chip${t === id ? ' is-on' : ''}`, type: 'button', 'aria-pressed': String(t === id) }, [t === 'insignia' ? 'Insígnias' : (TIPOS.find((x) => x.id === t)?.nome ?? ''), el('small', {}, [String(deCada(t).length)])]);
      b.addEventListener('click', () => {
        verTipo = t;
        desenhar();
      });
      return b;
    };
    return [
      el('p', { class: 'lj-sub' }, [NOME_CHEIO[id].sub]),
      el('div', { class: 'lj-chips', role: 'group', 'aria-label': 'Tipos' }, tipos.map(chip)),
      deCada(id).length === 0 ? el('div', { class: 'lj-vazio' }, [el('b', {}, ['Você já tem todos daqui']), el('p', {}, ['Eles estão em Meus itens.'])]) : grade(deCada(id)),
    ];
  }

  /* ------------------------ 4. convites (1.0) ------------------------ */
  /** Mais convites pessoais pro Loft (5 vêm de graça; estes são a mais). */
  function convites(): HTMLElement[] {
    const saldo = dadosDoPrivado.moedas() ?? 0;
    const janela = (n: number, preco: number): void => {
      let fechar = (): void => undefined;
      const comprarBtn = botao([moeda(), ` ${numero(preco)}  Comprar`], '', () => {
        comprarBtn.disabled = true;
        void comprarConvites(n)
          .then(() => {
            fechar();
            showToast(n === 1 ? 'Mais 1 convite! Está em Amigos → Convidar.' : `Mais ${n} convites! Estão em Amigos → Convidar.`);
          })
          .catch((e: unknown) => showToast(e instanceof Error ? e.message : 'Não deu para comprar agora.'))
          .finally(() => {
            comprarBtn.disabled = false;
          });
      });
      comprarBtn.disabled = saldo < preco;
      fechar = abrirJanela(
        el('div', { class: 'in-caixa' }, [
          el('div', { class: 'in-caixa__amostra lj-cv__amostra' }, [el('b', {}, [`+${n}`]), el('small', {}, [n === 1 ? 'convite' : 'convites'])]),
          el('h2', {}, [n === 1 ? 'Comprar 1 convite?' : `Comprar ${n} convites?`]),
          el(
            'p',
            {},
            saldo >= preco
              ? ['Cada convite é uma pessoa a mais que pode entrar pelo seu link. Você tem ', moeda(), ` ${numero(saldo)} e vai ficar com `, moeda(), ` ${numero(saldo - preco)}.`]
              : [`Faltam ${numero(preco - saldo)} Loft Coins. Faça missões pra juntar mais!`],
          ),
          el('div', { class: 'in-caixa__acoes' }, [comprarBtn, botao(['Cancelar'], 'in-btn--sec', () => fechar())]),
        ]),
        { rotulo: n === 1 ? 'Comprar 1 convite' : `Comprar ${n} convites` },
      );
    };
    return [
      secao('Convites', 'chame mais amigos pro Loft'),
      el(
        'div',
        { class: 'lj-cv' },
        PACOTES_DE_CONVITE.map((p) =>
          el('div', { class: 'lj-cv__pacote', 'data-pacote': String(p.n) }, [
            el('b', { class: 'lj-cv__n' }, [`+${p.n}`]),
            el('span', {}, [p.n === 1 ? 'convite' : 'convites']),
            p.n === 5 ? el('small', { class: 'lj-cv__selo' }, ['Mais barato']) : false,
            botao([moeda(false), ` ${numero(p.preco)}`], 'in-btn--peq', () => janela(p.n, p.preco)),
          ]),
        ),
      ),
    ];
  }

  /** Meus itens: só o que é da pessoa, por tipo (só os tipos que ela tem). */
  function meus(): HTMLElement[] {
    const todos = COSMETICOS.filter((c) => dadosDoPrivado.tem(c.id));
    const tipos = TIPOS.filter((t) => todos.some((c) => c.tipo === t.id));
    if (!tipos.some((t) => t.id === tipoMeus) && tipos[0] !== undefined) tipoMeus = tipos[0].id;
    const tenho = todos.filter((c) => c.tipo === tipoMeus);
    const meuItem = (c: Cosmetico): HTMLElement => {
      const usando = estaUsando(c);
      const r = RARIDADES[c.raridade];
      const acao = botao([usando ? 'Tirar' : 'Usar'], usando ? 'in-btn--sec in-btn--peq' : 'in-btn--peq', () => {
        void alternarUso(ctx.uid, c).then(() => desenhar());
      });
      return el('div', { class: `lj-it${usando ? ' is-usando' : ''}`, 'data-item': c.id, style: `--rar:${r.b}` }, [
        el('div', { class: 'lj-it__palco' }, [
          el('span', { class: 'lj-it__rar' }, [usando ? 'Em uso' : r.nome]),
          el('div', { class: 'lj-it__amostra' }, [amostra(c, ctx.eu())]),
        ]),
        el('div', { class: 'lj-it__txt' }, [el('b', {}, [c.nome]), el('small', {}, [c.colecao !== undefined ? `${EVENTO_POR_ID.get(c.colecao)?.nome ?? ''} ${c.ano ?? ''}`.trim() : c.como.tipo === 'insignia' ? 'da insígnia' : 'da Loja'])]),
        el('div', { class: 'lj-it__pe' }, [acao]),
      ]);
    };
    const chip = (id: TipoDeCosmetico, nome: string, n: number): HTMLElement => {
      const b = el('button', { class: `lj-chip${tipoMeus === id ? ' is-on' : ''}`, type: 'button', 'aria-pressed': String(tipoMeus === id) }, [nome, el('small', {}, [String(n)])]);
      b.addEventListener('click', () => {
        tipoMeus = id;
        desenhar();
      });
      return b;
    };
    if (todos.length === 0) {
      return [el('div', { class: 'lj-vazio' }, [el('b', {}, ['Você ainda não tem nenhum item']), el('p', {}, ['Compre na Loja com Loft Coins ou ganhe nas missões e nos eventos.']), botao(['Ver a Loja'], '', () => trocarAba('loja'))])];
    }
    return [
      el('div', { class: 'lj-chips', role: 'group', 'aria-label': 'Tipos' }, tipos.map((t) => chip(t.id, t.nome, todos.filter((c) => c.tipo === t.id).length))),
      el('div', { class: 'lj-grade' }, tenho.map(meuItem)),
    ];
  }

  function trocarAba(a: Aba): void {
    aba = a;
    verTipo = null;
    rolar.scrollTop = 0;
    desenhar();
  }

  function desenhar(): void {
    evento = eventoNoAr() ?? eventoChegando();
    const topo = rolar.scrollTop;
    const saldo = dadosDoPrivado.moedas();
    const chips = ctx.chips();
    const cel = chips !== null;
    const nMeus = COSMETICOS.filter((c) => dadosDoPrivado.tem(c.id)).length;
    const voltar: HTMLElement | false = aba === 'meus' || verTipo !== null ? botao(['‹ Loja'], 'in-btn--sec lj-voltar', () => trocarAba('loja')) : false;
    const tituloDaTela = aba === 'meus' ? 'Meus itens' : verTipo !== null ? NOME_CHEIO[verTipo].nome : 'Loja';
    rolar.replaceChildren(
      ...(chips === null ? [] : [chips]),
      el('div', { class: 'in-topo lj-topo' }, [
        voltar,
        el('h1', {}, [tituloDaTela]),
        el('div', { class: 'in-topo__dir' }, [
          el('span', { class: 'in-saldo', role: 'status', 'aria-label': `${saldo ?? 0} Loft Coins` }, [moeda(false), saldo === null ? '…' : cel ? numero(saldo) : `${numero(saldo)} Loft Coins`]),
          evento !== null && aba === 'loja' ? el('span', { class: 'lj-saldo-flocos', 'aria-label': `${saldoDeFlocos()} flocos` }, [floco(18), numero(saldoDeFlocos())]) : false,
          aba === 'loja' ? botao([cel ? 'Meus' : 'Meus itens', el('small', { class: 'lj-n' }, [String(nMeus)])], 'in-btn--sec', () => trocarAba('meus')) : false,
          cel ? false : botao(['Como ganhar moedas'], 'in-btn--sec', comoGanhar),
        ].filter((x): x is HTMLElement => x !== false)),
      ]),
      ...(aba === 'meus'
        ? meus()
        : verTipo !== null
          ? tipoInteiro(verTipo)
          : [...doEvento(), el('div', { class: 'lj-abre' }, [...destaque(), vitrine()]), ...prateleiras(), ...convites()]),
    );
    rolar.scrollTop = topo;
  }

  desenhar();
  const relogio = window.setInterval(() => {
    contador.textContent = `troca em ${faltaPraVirar()}`;
  }, 1000);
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
    window.clearInterval(relogio);
    pararPrivado();
    pararInsignias();
  };
  return { element, atualizar: desenhar, parar };
}
