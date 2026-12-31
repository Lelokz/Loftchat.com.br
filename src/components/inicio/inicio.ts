import listaDeNovidades from '../../../novidades.json';
import { avatarEl, el, iconEl } from '../../lib/dom';
import { alvoIcon, balaoIcon, casaIcon, controllerIcon, lojaIcon, monitorIcon, peopleIcon, pessoaMaisIcon, phoneIcon, sparkleIcon } from '../../lib/icons';
import { meusConvites } from '../../lib/convites';
import type { MeusConvites } from '../../lib/convites';
import { loadGroupBanner } from '../../lib/group-profile';
import { fotoDoServidor, fundoDaCapa } from '../servidor/capa';
import { comPresenca, aoMudarPresenca, presencaDe } from '../../lib/presenca';
import { aoMudarJogando, jogandoDe } from '../../lib/jogando';
import { aoMudarFoguinho } from '../../lib/foguinho';
import { chaveDaCaixa, comecoDe, diaDoEvento } from '../../lib/eventos';
import type { Evento } from '../../lib/eventos';
import { agoraDoEvento, esperandoLancar, eventoChegando, eventoNoAr, hojeNoEvento, pedirLembrete } from '../../lib/eventos-app';
import { deJogoDe, diaDeHoje, diariasDe, feitoDe, ondeJoga, pega } from '../../lib/missoes';
import type { Missao, ProgressoDasMissoes } from '../../lib/missoes';
import { aoMudarMissoes, progressoDasMissoes } from '../../lib/missoes-app';
import { showToast } from '../toast/toast';
import './loja.css';
import './inicio-10.css';
import type { Cosmetico } from '../../lib/cosmeticos';
import { RARIDADES } from '../../lib/insignias';
import { amostra, botao, card, cenaDoNatal, faltaPraVirar, linhaDeMissao, linkDoCard, moeda, NOME_DO_TIPO, numero, vitrineDeHoje } from './comum';
import { abrirCaixinhaDoDia } from './eventos';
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

const NOVIDADES = listaDeNovidades as Array<{ versao: string; itens: string[]; curto?: string[]; destaques?: Array<{ imagem: string; titulo: string; texto: string }> }>;
const FOTOS_DAS_NOVIDADES = import.meta.glob<string>('../../assets/novidades/*.webp', { eager: true, query: '?url', import: 'default' });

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

  /* ------------------------------ 1.0: os dados de fora ------------------------------ */
  // Os convites (o carteiro sabe quantos sobram) e as capas dos servidores: uma leitura cada.
  let convites: MeusConvites | null = null;
  void meusConvites()
    .then((c) => {
      convites = c;
      desenhar();
    })
    .catch(() => undefined);
  const capas = new Map<string, string | undefined>();
  function capaDe(id: string): string | undefined {
    if (!capas.has(id)) {
      capas.set(id, undefined);
      void loadGroupBanner(id)
        .then((b) => {
          if (b === undefined) return;
          capas.set(id, b);
          desenhar();
        })
        .catch(() => undefined);
    }
    return capas.get(id);
  }

  /* --------------------------------- 1.0: o topo --------------------------------- */
  function quemOnline(): Array<{ uid: string; p: ReturnType<typeof presencaDe> }> {
    const ordem = { online: 0, ocupado: 1, naoPerturbe: 2, offline: 3 } as const;
    return ctx
      .amigos()
      .map((uid) => ({ uid, p: presencaDe(uid) }))
      .filter((x) => x.p.estado !== 'offline')
      .sort((a, b) => ordem[a.p.estado] - ordem[b.p.estado] || (jogandoDe(b.uid) === null ? 0 : 1) - (jogandoDe(a.uid) === null ? 0 : 1));
  }

  function missoesDeHoje(): { lista: Missao[]; feitas: number; p: ProgressoDasMissoes } {
    const p = progressoDasMissoes();
    const lista = [...diariasDe(ctx.uid, diaDeHoje()), ...deJogoDe(ctx.uid, diaDeHoje()).slice(0, 1)];
    return { lista, feitas: lista.filter((m) => pega(m, p)).length, p };
  }

  function cabecalho(): HTMLElement {
    const h = new Date().getHours();
    const ola = h < 5 ? 'Boa noite' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    const n = quemOnline().length;
    const { lista, feitas } = missoesDeHoje();
    const faltam = lista.length - feitas;
    const partes = [n === 0 ? 'Nenhum amigo online agora' : n === 1 ? '1 amigo online agora' : `${n} amigos online agora`, faltam === 0 ? 'todas as missões de hoje feitas' : faltam === 1 ? '1 missão pra fazer hoje' : `${faltam} missões pra fazer hoje`];
    return el('header', { class: 'in-ola' }, [el('h1', {}, [`${ola}, ${ctx.eu().displayName}`]), el('p', {}, [partes.join(' · ')])]);
  }

  /* ------------------------------- 1.0: a coluna larga ------------------------------- */
  function titulo(icone: string, texto: string, extra: (string | HTMLElement | false)[] = []): (string | HTMLElement | false)[] {
    return [iconEl(icone, 'icon in-card__ic'), texto, ...extra];
  }

  function online(): HTMLElement {
    const quem = quemOnline();
    const linhas = quem.slice(0, 8).map(({ uid, p }) => {
      const perfil = ctx.perfil(uid);
      const jogo = jogandoDe(uid);
      const sub =
        jogo !== null
          ? [iconEl(controllerIcon(13)), `Jogando ${jogo.nome}`]
          : p.estado === 'naoPerturbe'
            ? ['Não perturbe']
            : p.estado === 'ocupado'
              ? ['Só importantes']
              : p.onde === 'celular'
                ? [iconEl(phoneIcon(13)), 'No celular']
                : [iconEl(monitorIcon(13)), 'No PC'];
      const nome = perfil?.displayName ?? 'Amigo';
      const ligar = el('button', { class: 'in-amigo__b', type: 'button', 'aria-label': `Chamar ${nome}`, title: 'Chamar' }, [iconEl(phoneIcon(16))]);
      ligar.addEventListener('click', (ev) => {
        ev.stopPropagation();
        ctx.ligar(uid);
      });
      if (p.estado !== 'online') ligar.setAttribute('disabled', '');
      const falar = el('button', { class: 'in-amigo__b', type: 'button', 'aria-label': `Mandar mensagem para ${nome}`, title: 'Mensagem' }, [iconEl(balaoIcon(16))]);
      falar.addEventListener('click', (ev) => {
        ev.stopPropagation();
        ctx.abrirDm(uid);
      });
      return el('div', { class: 'in-amigo', 'data-amigo': uid }, [
        comPresenca(avatarEl(perfil?.initials ?? '?', 'lg', '', perfil?.photo, uid), uid, 'md'),
        el('span', { class: 'in-amigo__txt' }, [el('b', {}, [nome]), el('small', { class: jogo !== null ? 'is-jogando' : '' }, sub)]),
        el('span', { class: 'in-amigo__acoes' }, [falar, ligar]),
      ]);
    });
    return card(
      titulo(peopleIcon(18), 'Online agora', [quem.length > 0 && el('span', { class: 'in-card__n' }, [String(quem.length)]), linkDoCard('Ver todos os amigos', () => ctx.abrirTela('amigos'))]),
      [
        linhas.length === 0
          ? el('div', { class: 'in-vazio in-vazio--online' }, [el('b', {}, ['Ninguém online agora']), el('span', {}, ['Quando seus amigos abrirem o Loft, eles aparecem aqui.'])])
          : el('div', { class: 'in-amigos' }, linhas),
      ],
      'in-card--online',
    );
  }

  function servidores(lista = ctx.servidores()): HTMLElement | false {
    if (lista.length === 0) return false;
    return card(
      titulo(casaIcon(18), 'Seus servidores', [el('span', { class: 'in-card__n' }, [String(lista.length)])]),
      [
        el(
          'div',
          { class: 'in-srvs' },
          lista.slice(0, 6).map((g) => {
            const b = el('button', { class: 'in-srv', type: 'button', 'data-servidor': g.id, 'aria-label': `Abrir ${g.name}` }, [
              el('span', { class: 'in-srv__capa', style: `background-image:${fundoDaCapa(g, capaDe(g.id))}` }),
              fotoDoServidor(g, 'in-srv__foto'),
              el('b', { class: 'in-srv__nome' }, [g.name]),
            ]);
            b.addEventListener('click', () => ctx.abrirServidor(g.id));
            return b;
          }),
        ),
      ],
      'in-card--servidores',
    );
  }

  function novidades(): HTMLElement | false {
    const ultima = NOVIDADES[0];
    if (ultima === undefined) return false;
    const destaques = (ultima.destaques ?? []).filter((d) => FOTOS_DAS_NOVIDADES[`../../assets/novidades/${d.imagem}.webp`] !== undefined).slice(0, 3);
    return card(
      titulo(sparkleIcon(18), `Novidades da ${ultima.versao}`, [linkDoCard('Ver tudo o que mudou', () => ctx.abrirNovidades())]),
      [
        destaques.length === 0
          ? el('ul', { class: 'in-nov__lista' }, (ultima.curto ?? ultima.itens.slice(0, 3)).map((t) => el('li', {}, [t])))
          : el(
              'div',
              { class: 'in-nov' },
              destaques.map((d) =>
                el('figure', { class: 'in-nov__item' }, [
                  el('img', { src: FOTOS_DAS_NOVIDADES[`../../assets/novidades/${d.imagem}.webp`] ?? '', alt: '', loading: 'lazy', decoding: 'async' }),
                  el('figcaption', {}, [el('b', {}, [d.titulo]), el('span', {}, [d.texto])]),
                ]),
              ),
            ),
      ],
      'in-card--novidades',
    );
  }

  /* ------------------------------- 1.0: a coluna do lado ------------------------------- */
  function missoes(): HTMLElement {
    const { lista, feitas, p } = missoesDeHoje();
    const pct = lista.length === 0 ? 0 : Math.round((feitas / lista.length) * 100);
    const proximas = lista.filter((m) => !pega(m, p)).slice(0, 3);
    return card(
      titulo(alvoIcon(18), 'Missões de hoje', [linkDoCard('Ver todas', () => ctx.abrirTela('missoes'))]),
      [
        el('div', { class: 'in-mis-resumo' }, [
          el('div', { class: 'in-anel', style: `--p:${pct}`, role: 'img', 'aria-label': `${feitas} de ${lista.length} feitas` }, [el('b', {}, [String(feitas)]), el('small', {}, [`de ${lista.length}`])]),
          el('p', {}, [feitas === lista.length ? 'Tudo feito hoje. Amanhã tem missão nova!' : 'Cada missão paga Loft Coins. Elas trocam todo dia.']),
        ]),
        proximas.length > 0 && el('div', { class: 'in-mis' }, proximas.map((m) => linhaDeMissao(m, p, ondeJoga(m) !== null ? { nota: ondeJoga(m)! } : {}))),
      ],
      'in-card--missoes',
    );
  }

  const contador = el('span', { class: 'in-vit__troca' });
  function vitrine(): HTMLElement | false {
    const itens = vitrineDeHoje(diaDeHoje(), (id) => dadosDoPrivado.tem(id), 4);
    if (itens.length === 0) return false;
    contador.textContent = `troca em ${faltaPraVirar()}`;
    return card(
      titulo(lojaIcon(18), 'Vitrine de hoje', [linkDoCard('Abrir a Loja', () => ctx.abrirTela('loja'))]),
      [contador, el('div', { class: 'in-vitrine' }, itens.map(miniItem))],
      'in-card--loja',
    );
  }

  function miniItem(c: Cosmetico): HTMLElement {
    const r = RARIDADES[c.raridade];
    const preco = c.como.tipo === 'loja' ? el('span', { class: 'in-preco' }, [moeda(), numero(c.como.preco)]) : false;
    const b = el('button', { class: 'lj-it lj-it--mini', type: 'button', style: `--rar:${r.b}`, 'aria-label': `${c.nome}, ${NOME_DO_TIPO[c.tipo]}` }, [
      el('div', { class: 'lj-it__palco' }, [el('div', { class: 'lj-it__amostra' }, [amostra(c, ctx.eu(), 'md')])]),
      el('div', { class: 'lj-it__txt' }, [el('b', {}, [c.nome]), el('small', {}, [NOME_DO_TIPO[c.tipo]])]),
      el('div', { class: 'lj-it__pe' }, [preco]),
    ]);
    b.addEventListener('click', () => ctx.abrirTela('loja'));
    return b;
  }

  function convidar(): HTMLElement | false {
    if (convites === null) return false;
    const sobram = convites.limite === null ? null : Math.max(0, convites.limite + convites.extras - convites.usados);
    return card(
      titulo(pessoaMaisIcon(18), 'Convites'),
      [
        el('div', { class: 'in-cv' }, [
          el('b', { class: 'in-cv__n' }, [sobram === null ? '∞' : String(sobram)]),
          el('p', {}, [sobram === 1 ? 'convite pra chamar um amigo pro Loft.' : 'convites pra chamar amigos pro Loft.', el('small', {}, [`Quando ele usar o Loft em 3 dias diferentes, você ganha ${numero(convites.premio)} Loft Coins.`])]),
        ]),
        botao([iconEl(pessoaMaisIcon(16)), 'Convidar um amigo'], 'in-btn--largo', () => ctx.abrirConvidar()),
      ],
      'in-card--convites',
    );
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

  /** 1.0: os servidores numa fileira que rola de lado (a capa e o nome). */
  function servidoresCelular(): HTMLElement | false {
    const lista = ctx.servidores();
    if (lista.length === 0) return false;
    return el('section', { class: 'in-cel-sec', 'aria-label': 'Seus servidores' }, [
      el('div', { class: 'in-cel-sec__topo' }, [el('h3', {}, ['Seus servidores'])]),
      el(
        'div',
        { class: 'in-srvs in-srvs--cel' },
        lista.map((g) => {
          const b = el('button', { class: 'in-srv', type: 'button', 'data-servidor': g.id, 'aria-label': `Abrir ${g.name}` }, [
            el('span', { class: 'in-srv__capa', style: `background-image:${fundoDaCapa(g, capaDe(g.id))}` }),
            fotoDoServidor(g, 'in-srv__foto'),
            el('b', { class: 'in-srv__nome' }, [g.name]),
          ]);
          b.addEventListener('click', () => ctx.abrirServidor(g.id));
          return b;
        }),
      ),
    ]);
  }

  function convitesCelular(): HTMLElement | false {
    if (convites === null) return false;
    const sobram = convites.limite === null ? null : Math.max(0, convites.limite + convites.extras - convites.usados);
    const b = el('button', { class: 'in-cel-linha in-cel-linha--cv', type: 'button' }, [
      iconEl(pessoaMaisIcon(18)),
      el('b', {}, [sobram === null ? 'Convites sem limite' : sobram === 1 ? 'Você tem 1 convite' : `Você tem ${sobram} convites`]),
      el('small', {}, ['Convidar']),
      el('span', { 'aria-hidden': 'true' }, ['›']),
    ]);
    b.addEventListener('click', () => ctx.abrirConvidar());
    return b;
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
    // 1.0: a grade de duas colunas (in-painel) é só do PC.
    grade.className = ctx.chips() === null ? 'in-grade in-painel' : 'in-grade';
    if (ctx.chips() !== null) {
      grade.replaceChildren(
        el('div', { class: 'in-coluna in-coluna--celular' }, [onlineCelular(), banner, conversasCelular(), missoesCelular(), servidoresCelular(), vitrine(), convitesCelular(), novidadesCelular()]),
      );
    }
    // 1.0: no PC, a coluna larga (amigos, servidores, novidades) e a do lado (missões, vitrine, convites).
    else grade.replaceChildren(el('div', { class: 'in-painel__main' }, [online(), servidores(), novidades()]), el('aside', { class: 'in-painel__lado' }, [missoes(), vitrine(), convidar()]));
    // Conta nova, sem grupo: o convite de começar vem antes de tudo.
    const boasVindas = ctx.boasVindas();
    rolar.replaceChildren(
      ...(ctx.chips() === null ? [] : [ctx.chips()!]),
      ...(boasVindas === null ? [] : [el('section', { class: 'in-card in-boas-vindas', 'aria-label': 'Comece por aqui' }, [el('h3', {}, ['👋 Comece por aqui']), boasVindas])]),
      ...(ctx.chips() === null ? [banner, cabecalho()] : []),
      grade,
    );
    rolar.scrollTop = topo;
  }

  desenharBanner();
  desenhar();
  // A vitrine troca à meia-noite: o relógio dela anda sozinho (e redesenha na virada).
  let diaDaVitrine = diaDeHoje();
  const relogioDaVitrine = window.setInterval(() => {
    contador.textContent = `troca em ${faltaPraVirar()}`;
    if (diaDeHoje() !== diaDaVitrine) {
      diaDaVitrine = diaDeHoje();
      desenhar();
    }
  }, 1000);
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
      window.clearInterval(relogioDaVitrine);
      for (const p of paradas) p();
    },
  };
}
