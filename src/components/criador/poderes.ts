import './poderes.css';

import { avatarEl, el, iconEl } from '../../lib/dom';
import { alertIcon, bellIcon, calendarioIcon, certoIcon, medalIcon, moedaIcon, alvoIcon, pessoaMaisIcon, raioIcon, searchIcon, shieldIcon, sparkleIcon, trashIcon } from '../../lib/icons';
import { COSMETICOS } from '../../lib/cosmeticos';
import { INSIGNIAS, RARIDADES } from '../../lib/insignias';
import type { Insignia } from '../../lib/insignias';
import { buscarPessoas } from '../../lib/especiais';
import { diaDeBrasilia, eventoLigado, tiradoDoAr } from '../../lib/eventos';
import { eventoDasDatas, lancamentoDe, lancarEvento } from '../../lib/eventos-app';
import { banirDoLoft, completarMissoes, darPresente, estadoDosPoderes, ganharInsignias, liberarCosmeticos, mandarAviso, porMoedas, resolverDenuncia } from '../../lib/poderes';
import type { EstadoDosPoderes, PessoaDoPoder, TipoDePresente } from '../../lib/poderes';
import { amostra, moeda, numero } from '../inicio/comum';
import type { Eu } from '../inicio/comum';
import { medalha } from '../insignias/insignias-ui';
import { openConfirmDialog } from '../modal/dialogs';
import { openModal } from '../modal/modal';
import { showToast } from '../toast/toast';

/**
 * 1.0 OS PODERES DO CRIADOR (Configurações → Criador → Poderes): valem de
 * verdade, na conta dele (não é o modo de teste). Para ele: moedas, todos os
 * cosméticos, todas as insígnias, missões e sem limites. Para os outros:
 * presentes e aviso para todo mundo. O Loft inteiro: moderação (denúncias e
 * banimento) e eventos. Quem confere que é o criador é o carteiro.
 */

const ABAS_DO_PRESENTE: Array<{ id: TipoDePresente; nome: string }> = [
  { id: 'moedas', nome: 'Loft Coins' },
  { id: 'cosmetico', nome: 'Cosmético' },
  { id: 'insignia', nome: 'Insígnia' },
];
/** As especiais de brilho têm o caminho delas (aba Insígnias especiais). */
const INSIGNIAS_DE_PRESENTE = INSIGNIAS.filter((i) => !['criador', 'confidente', 'testador'].includes(i.id));
const diaMes = (dia: string): string => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;
const erroDe = (e: unknown): string => (e instanceof Error ? e.message : 'Não deu agora. Tente de novo.');

function botao(filhos: (string | HTMLElement)[], classe: string, aoClicar: () => void, rotulo?: string): HTMLButtonElement {
  const b = el('button', { class: `pd-btn ${classe}`, type: 'button', 'aria-label': rotulo }, filhos) as HTMLButtonElement;
  b.addEventListener('click', aoClicar);
  return b;
}

function cartao(icone: string, cor: string, titulo: string, sub: string, filhos: Array<HTMLElement | false>, classe = '', id = ''): HTMLElement {
  return el('section', { class: `pd-c ${classe}`, style: `--pd:${cor}`, 'data-poder': id }, [
    el('header', { class: 'pd-c__topo' }, [el('span', { class: 'pd-c__ic' }, [iconEl(icone)]), el('div', {}, [el('h3', {}, [titulo]), el('p', {}, [sub])])]),
    ...filhos,
  ]);
}

function grupo(titulo: string, sub: string, filhos: HTMLElement[]): HTMLElement {
  return el('div', { class: 'pd-grupo' }, [el('div', { class: 'pd-grupo__topo' }, [el('h2', {}, [titulo]), el('span', {}, [sub])]), el('div', { class: 'pd-grade' }, filhos)]);
}

function pessoa(p: PessoaDoPoder, extra: Array<HTMLElement | false> = []): HTMLElement {
  return el('div', { class: 'pd-pessoa' }, [
    avatarEl(p.initials, 'sm', '', p.photo, p.uid),
    el('span', { class: 'pd-pessoa__txt' }, [el('b', {}, [p.displayName]), el('small', {}, [p.username === undefined ? 'sem @' : `@${p.username}`])]),
    ...extra,
  ]);
}

function barra(n: number, total: number): HTMLElement {
  return el('div', { class: 'pd-barra', role: 'presentation' }, [el('i', { style: `width:${total === 0 ? 0 : Math.round((n / total) * 100)}%` })]);
}

function quandoFoi(iso: string): string {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(min)) return '';
  if (min < 1) return 'agora';
  if (min < 60) return `há ${min} min`;
  if (min < 1440) return `há ${Math.round(min / 60)} h`;
  return `há ${Math.round(min / 1440)} d`;
}

/** Campo de busca de pessoa (pelo @ ou nome), com os resultados embaixo. */
function buscaDePessoa(placeholder: string, aoEscolher: (p: PessoaDoPoder) => HTMLElement[]): HTMLElement {
  const campo = el('input', { type: 'search', placeholder, 'aria-label': placeholder }) as HTMLInputElement;
  const lista = el('div', { class: 'pd-achados' });
  let vez = 0;
  let espera = 0;
  campo.addEventListener('input', () => {
    window.clearTimeout(espera);
    const texto = campo.value.trim();
    if (texto === '') {
      lista.replaceChildren();
      return;
    }
    espera = window.setTimeout(() => {
      const minha = ++vez;
      void buscarPessoas(texto)
        .then((pessoas) => {
          if (minha !== vez) return;
          lista.replaceChildren(...(pessoas.length === 0 ? [el('p', { class: 'pd-nota' }, ['Ninguém com esse nome.'])] : pessoas.map((p) => pessoa(p, aoEscolher(p)))));
        })
        .catch(() => lista.replaceChildren(el('p', { class: 'pd-nota' }, ['Não deu para procurar agora.'])));
    }, 250);
  });
  return el('div', { class: 'pd-busca-caixa' }, [el('label', { class: 'pd-busca' }, [iconEl(searchIcon(16)), campo]), lista]);
}

/** A janela "Escolher uma" insígnia (as que ainda não tem). */
function escolherInsignia(lista: Insignia[], aoEscolher: (ins: Insignia) => Promise<void>): void {
  let escolhida: Insignia | null = null;
  const grade = el('div', { class: 'pd-medalhas', role: 'radiogroup', 'aria-label': 'Insígnias' });
  const c = openModal({
    title: 'Escolher uma insígnia',
    body: lista.length === 0 ? el('p', { class: 'settings__help' }, ['Você já tem todas.']) : grade,
    confirmLabel: 'Ganhar',
    busyLabel: 'Dando…',
    confirmDisabled: true,
    wide: true,
    async onConfirm(ctl) {
      if (escolhida === null) return;
      await aoEscolher(escolhida);
      ctl.close();
    },
  });
  grade.append(
    ...lista.map((ins) => {
      const b = el('button', { class: 'pd-medalha', type: 'button', role: 'radio', 'aria-checked': 'false', title: `${ins.nome} — ${ins.desc}`, 'data-insignia': ins.id }, [medalha(ins, 48, 'tem', false), el('small', {}, [ins.nome])]);
      b.addEventListener('click', () => {
        escolhida = ins;
        grade.querySelectorAll('.pd-medalha').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
        c.setConfirmEnabled(true);
      });
      return b;
    }),
  );
}

export function montarPoderes(): HTMLElement {
  const raiz = el('div', { class: 'pd' });
  let estado: EstadoDosPoderes | null = null;
  let erro: string | null = null;
  const ocupados = new Set<string>();
  // O presente e o aviso guardam o que foi digitado entre um desenho e outro.
  const presente: { pessoa: PessoaDoPoder | null; tipo: TipoDePresente; valor: string; bilhete: string; filtro: string } = { pessoa: null, tipo: 'moedas', valor: '500', bilhete: '', filtro: '' };
  const aviso = { titulo: '', texto: '' };
  let confirmandoEvento = false;
  let cartaoDoEvento: HTMLElement | null = null;

  const carregar = (): void => {
    void estadoDosPoderes()
      .then((e) => {
        estado = e;
        erro = null;
      })
      .catch((e: unknown) => {
        erro = erroDe(e);
      })
      .finally(desenhar);
  };

  /** Faz uma ação: trava o botão, avisa o resultado e busca os números de novo. */
  function fazer(chave: string, acao: () => Promise<string>): void {
    if (ocupados.has(chave)) return;
    ocupados.add(chave);
    desenhar();
    void acao()
      .then((msg) => {
        if (msg !== '') showToast(msg);
      })
      .catch((e: unknown) => showToast(erroDe(e)))
      .finally(() => {
        ocupados.delete(chave);
        carregar();
      });
  }
  const trava = (b: HTMLButtonElement, chave: string, texto?: string): HTMLButtonElement => {
    if (ocupados.has(chave)) {
      b.disabled = true;
      if (texto !== undefined) b.textContent = texto;
    }
    return b;
  };

  function desenhar(): void {
    const faixa = el('div', { class: 'pd-faixa' }, [iconEl(raioIcon(18)), el('span', {}, [el('b', {}, ['Poderes do Criador']), ' · valem de verdade, na sua conta. Para testar sem mexer em nada, use o modo de teste (em Eventos e testes).'])]);
    if (estado === null) {
      const filhos: HTMLElement[] = [faixa, el('p', { class: erro === null ? 'settings__help' : 'settings__error' }, [erro ?? 'Abrindo os poderes…'])];
      if (erro !== null) {
        filhos.push(
          botao(['Tentar de novo'], '', () => {
            erro = null;
            desenhar();
            carregar();
          }),
          // Os eventos não dependem do carteiro: continuam à mão mesmo se os números não vierem.
          grupo('O Loft inteiro', 'eventos', [(cartaoDoEvento = cartaoEventos())]),
        );
      }
      raiz.replaceChildren(...filhos);
      return;
    }
    const e = estado;
    raiz.replaceChildren(
      faixa,
      grupo('Para você', 'na sua conta', [cartaoMoedas(e), cartaoCosmeticos(e), cartaoInsignias(e), cartaoMissoes(e), cartaoSemLimites()]),
      grupo('Para os outros', 'presentes e avisos', [cartaoPresente(), cartaoAviso(e)]),
      grupo('O Loft inteiro', 'moderação e eventos', [cartaoModeracao(e), (cartaoDoEvento = cartaoEventos())]),
    );
  }

  /* ------------------------------- para você ------------------------------- */

  function cartaoMoedas(e: EstadoDosPoderes): HTMLElement {
    const dar = (q: number): void =>
      fazer(`moedas${q}`, async () => {
        await porMoedas(q);
        return `+${numero(q)} Loft Coins no seu saldo.`;
      });
    const mais = (q: number): HTMLButtonElement => trava(botao([`+${numero(q)}`], '', () => dar(q)), `moedas${q}`);
    const outro = el('input', { class: 'pd-campo', type: 'number', min: '1', max: '1000000', placeholder: 'Outro valor', 'aria-label': 'Quantas Loft Coins' }) as HTMLInputElement;
    const por = trava(
      botao(['Pôr no saldo'], 'pd-btn--cheio', () => {
        const q = Math.floor(Number(outro.value));
        if (!(q >= 1 && q <= 1_000_000)) return showToast('De 1 a 1.000.000 de uma vez.');
        dar(q);
      }),
      'moedasOutro',
    );
    outro.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') por.click();
    });
    return cartao(moedaIcon(20), '#f5b82e', 'Loft Coins', 'Põe direto no seu saldo, de verdade.', [
      el('div', { class: 'pd-saldo' }, [moeda(false), el('b', {}, [numero(e.saldo)]), el('small', {}, ['no seu saldo'])]),
      el('div', { class: 'pd-linha' }, [mais(1000), mais(10_000), mais(100_000)]),
      el('div', { class: 'pd-linha' }, [outro, por]),
    ], '', 'moedas');
  }

  function cartaoCosmeticos(e: EstadoDosPoderes): HTMLElement {
    const todos = e.meusItens >= e.totalItens;
    const b = trava(
      botao([todos ? 'Você já tem todos' : 'Liberar todos'], 'pd-btn--cheio pd-btn--largo', () =>
        fazer('cosmeticos', async () => {
          await liberarCosmeticos();
          return 'Todos os cosméticos estão em Meus itens.';
        }),
      ),
      'cosmeticos',
      'Liberando…',
    );
    if (todos) b.disabled = true;
    return cartao(sparkleIcon(20), '#a77bff', 'Todos os cosméticos', 'Tudo o que existe, até os de evento e os de insígnia.', [
      el('div', { class: 'pd-conta' }, [el('b', {}, [`${e.meusItens}`]), el('span', {}, [`de ${e.totalItens} itens`])]),
      barra(e.meusItens, e.totalItens),
      b,
      el('small', { class: 'pd-nota' }, ['Quando sair item novo (evento, coleção), é só tocar aqui de novo.']),
    ], '', 'cosmeticos');
  }

  function cartaoInsignias(e: EstadoDosPoderes): HTMLElement {
    const tenho = new Set(e.insigniasQueTenho);
    const todas = trava(
      botao(['Ganhar todas'], 'pd-btn--cheio', () =>
        fazer('insignias', async () => {
          await ganharInsignias();
          return 'Todas as insígnias estão no seu perfil.';
        }),
      ),
      'insignias',
      'Dando…',
    );
    if (e.minhasInsignias >= e.totalInsignias) todas.disabled = true;
    return cartao(medalIcon(20), '#ff7ad9', 'Todas as insígnias', 'Ganhe qualquer uma na hora, até as exclusivas.', [
      el('div', { class: 'pd-conta' }, [el('b', {}, [`${e.minhasInsignias}`]), el('span', {}, [`de ${e.totalInsignias} insígnias`])]),
      barra(e.minhasInsignias, e.totalInsignias),
      el('div', { class: 'pd-linha' }, [
        todas,
        botao(['Escolher uma'], '', () =>
          escolherInsignia(
            INSIGNIAS.filter((i) => !tenho.has(i.id)),
            async (ins) => {
              await ganharInsignias(ins.id);
              showToast(`${ins.nome} está no seu perfil.`);
              carregar();
            },
          ),
        ),
      ]),
    ], '', 'insignias');
  }

  function cartaoMissoes(e: EstadoDosPoderes): HTMLElement {
    const linha = (qual: 'hoje' | 'semana', nome: string, m: { faltam: number; premio: number }): HTMLElement => {
      const b = trava(
        botao([m.faltam === 0 ? 'Feitas' : 'Completar'], 'pd-btn--cheio', () =>
          fazer(`missoes-${qual}`, async () => {
            const r = await completarMissoes(qual);
            return r.pagas === 0 ? 'Já estavam todas feitas.' : `${r.pagas} ${r.pagas === 1 ? 'missão completa' : 'missões completas'}: +${numero(r.moedas)} Loft Coins.`;
          }),
        ),
        `missoes-${qual}`,
        '…',
      );
      if (m.faltam === 0) b.disabled = true;
      return el('div', { class: 'pd-mis', 'data-missoes': qual }, [el('div', {}, [el('b', {}, [nome]), el('small', {}, [m.faltam === 0 ? 'todas feitas' : `${m.faltam} faltando · +${numero(m.premio)}`])]), b]);
    };
    return cartao(alvoIcon(20), '#4ad295', 'Missões', 'Completa de verdade e o prêmio cai no saldo.', [linha('hoje', 'Hoje', e.missoesHoje), linha('semana', 'Esta semana', e.missoesSemana)], '', 'missoes');
  }

  function cartaoSemLimites(): HTMLElement {
    const limite = (titulo: string, sub: string): HTMLElement => el('li', {}, [iconEl(certoIcon(16)), el('span', {}, [el('b', {}, [titulo]), el('small', {}, [sub])])]);
    return cartao(raioIcon(20), '#5fb8ff', 'Sem limites', 'Valem sempre, na sua conta.', [
      el('ul', { class: 'pd-limites pd-limites--2' }, [
        limite('Convites', 'quantos quiser'),
        limite('Compartilhar a tela', 'sempre, mesmo com a chamada cheia'),
        limite('Vídeos e arquivos', 'até 99 MB (os outros: 50 MB)'),
        limite('Envios e transcrições', 'sem o limite por hora'),
      ]),
    ], 'pd-c--largo', 'sem-limites');
  }

  /* ------------------------------ para os outros ------------------------------ */

  function cartaoPresente(): HTMLElement {
    const alvo = presente.pessoa;
    const eu: Eu = alvo === null ? { uid: 'x', initials: '?', displayName: '' } : { uid: alvo.uid, initials: alvo.initials, photo: alvo.photo, displayName: alvo.displayName };
    const escolhido =
      alvo === null
        ? buscaDePessoa('Procurar pelo @ ou pelo nome', (p) => [
            botao(['Escolher'], '', () => {
              presente.pessoa = p;
              desenhar();
            }),
          ])
        : pessoa(alvo, [
            el('span', { class: 'pd-tag' }, ['vai receber']),
            botao(['Trocar'], '', () => {
              presente.pessoa = null;
              desenhar();
            }),
          ]);

    const abas = el(
      'div',
      { class: 'pd-abas', role: 'radiogroup', 'aria-label': 'O que dar' },
      ABAS_DO_PRESENTE.map((a) => {
        const b = el('button', { class: `pd-aba${presente.tipo === a.id ? ' is-on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(presente.tipo === a.id), 'data-tipo': a.id }, [a.nome]);
        b.addEventListener('click', () => {
          if (presente.tipo === a.id) return;
          presente.tipo = a.id;
          presente.valor = a.id === 'moedas' ? '500' : '';
          presente.filtro = '';
          desenhar();
        });
        return b;
      }),
    );

    let escolha: HTMLElement;
    if (presente.tipo === 'moedas') {
      const campo = el('input', { class: 'pd-campo', type: 'number', min: '1', max: '1000000', value: presente.valor, 'aria-label': 'Quantas Loft Coins' }) as HTMLInputElement;
      campo.addEventListener('input', () => {
        presente.valor = campo.value;
      });
      const rapido = (q: number): HTMLButtonElement =>
        botao([numero(q)], presente.valor === String(q) ? 'is-on' : '', () => {
          presente.valor = String(q);
          desenhar();
        });
      escolha = el('div', { class: 'pd-grupo-moedas' }, [el('div', { class: 'pd-linha' }, [rapido(100), rapido(500), rapido(1000), rapido(5000)]), campo]);
    } else {
      const filtro = el('input', { type: 'search', placeholder: presente.tipo === 'cosmetico' ? 'Procurar cosmético' : 'Procurar insígnia', 'aria-label': 'Procurar', value: presente.filtro }) as HTMLInputElement;
      const grade = el('div', { class: 'pd-itens pd-itens--rolar' });
      const preencher = (): void => {
        const t = presente.filtro.trim().toLowerCase();
        const itens =
          presente.tipo === 'cosmetico'
            ? COSMETICOS.filter((c) => t === '' || c.nome.toLowerCase().includes(t)).map((c) => ({ id: c.id, nome: c.nome, cor: RARIDADES[c.raridade].b, arte: amostra(c, eu, 'md') }))
            : INSIGNIAS_DE_PRESENTE.filter((i) => t === '' || i.nome.toLowerCase().includes(t)).map((i) => ({ id: i.id, nome: i.nome, cor: RARIDADES[i.raridade].b, arte: medalha(i, 44, 'tem', false) }));
        grade.replaceChildren(
          ...(itens.length === 0
            ? [el('p', { class: 'pd-nota' }, ['Nada com esse nome.'])]
            : itens.map((it) => {
                const b = el('button', { class: `pd-item${presente.valor === it.id ? ' is-on' : ''}`, type: 'button', style: `--rar:${it.cor}`, 'data-item': it.id, title: it.nome }, [el('span', { class: 'pd-item__amostra' }, [it.arte]), el('small', {}, [it.nome])]);
                b.addEventListener('click', () => {
                  presente.valor = it.id;
                  grade.querySelectorAll('.pd-item').forEach((x) => x.classList.toggle('is-on', x === b));
                });
                return b;
              })),
        );
      };
      filtro.addEventListener('input', () => {
        presente.filtro = filtro.value;
        preencher();
      });
      preencher();
      escolha = el('div', { class: 'pd-grupo-itens' }, [el('label', { class: 'pd-busca' }, [iconEl(searchIcon(16)), filtro]), grade]);
    }

    const bilhete = el('textarea', { class: 'pd-campo pd-campo--texto', rows: '2', maxlength: '140', placeholder: 'Bilhete (opcional)', 'aria-label': 'Bilhete' }, [presente.bilhete]) as HTMLTextAreaElement;
    bilhete.addEventListener('input', () => {
      presente.bilhete = bilhete.value;
    });
    const mandar = trava(
      botao([iconEl(pessoaMaisIcon(16)), alvo === null ? 'Mandar presente' : `Mandar para ${alvo.displayName}`], 'pd-btn--cheio pd-btn--largo', () => {
        if (alvo === null) return showToast('Escolha para quem.');
        const moedas = Math.floor(Number(presente.valor));
        if (presente.tipo === 'moedas' && !(moedas >= 1 && moedas <= 1_000_000)) return showToast('De 1 a 1.000.000 Loft Coins.');
        if (presente.tipo !== 'moedas' && presente.valor === '') return showToast('Escolha o que dar.');
        fazer('presente', async () => {
          await darPresente(alvo.uid, presente.tipo, presente.tipo === 'moedas' ? moedas : presente.valor, presente.bilhete.trim());
          presente.bilhete = '';
          return `Presente mandado para ${alvo.displayName}. Chega no privado.`;
        });
      }),
      'presente',
      'Mandando…',
    );
    return cartao(pessoaMaisIcon(20), '#ff9f43', 'Dar presente', 'Moedas, cosméticos ou insígnias para qualquer pessoa. Chega no privado dela.', [escolhido, abas, escolha, bilhete, mandar], '', 'presente');
  }

  function cartaoAviso(e: EstadoDosPoderes): HTMLElement {
    const titulo = el('input', { class: 'pd-campo', type: 'text', maxlength: '60', placeholder: 'Título', value: aviso.titulo, 'aria-label': 'Título' }) as HTMLInputElement;
    const texto = el('textarea', { class: 'pd-campo pd-campo--texto', rows: '3', maxlength: '180', placeholder: 'O que você quer avisar', 'aria-label': 'Texto' }, [aviso.texto]) as HTMLTextAreaElement;
    const previaTitulo = el('b', {}, [aviso.titulo || 'Título']);
    const previaTexto = el('span', {}, [aviso.texto || 'O texto do aviso aparece aqui.']);
    titulo.addEventListener('input', () => {
      aviso.titulo = titulo.value;
      previaTitulo.textContent = titulo.value || 'Título';
    });
    texto.addEventListener('input', () => {
      aviso.texto = texto.value;
      previaTexto.textContent = texto.value || 'O texto do aviso aparece aqui.';
    });
    const pessoas = Math.max(0, e.pessoas - 1);
    const quantas = `${pessoas} ${pessoas === 1 ? 'pessoa' : 'pessoas'}`;
    const mandar = botao([iconEl(bellIcon(16)), `Mandar para ${quantas}`], 'pd-btn--cheio pd-btn--largo', () => {
      if (aviso.titulo.trim() === '' || aviso.texto.trim() === '') return showToast('Escreva o título e o texto.');
      openConfirmDialog({
        title: 'Mandar o aviso para todo mundo?',
        description: `“${aviso.titulo.trim()}” chega como notificação para ${quantas} e aparece quando abrirem o Loft. Não dá para desfazer.`,
        confirmLabel: 'Mandar',
        busyLabel: 'Mandando…',
        failureMessage: 'Não deu para mandar agora.',
        async onConfirm(c) {
          const n = await mandarAviso(aviso.titulo.trim(), aviso.texto.trim());
          c.close();
          aviso.titulo = '';
          aviso.texto = '';
          showToast(`Aviso mandado para ${n} ${n === 1 ? 'pessoa' : 'pessoas'}.`);
          carregar();
        },
      });
    });
    return cartao(bellIcon(20), '#ff6b8b', 'Aviso para todo mundo', 'Uma notificação para as pessoas do Loft (celular e PC).', [
      titulo,
      texto,
      el('div', { class: 'pd-previa', 'aria-label': 'Como chega' }, [
        el('small', {}, ['Como chega']),
        el('div', { class: 'pd-notif' }, [el('span', { class: 'pd-notif__ic' }, [iconEl(bellIcon(16))]), el('div', {}, [previaTitulo, previaTexto]), el('small', {}, ['agora'])]),
      ]),
      mandar,
    ], '', 'aviso');
  }

  /* ------------------------------ o Loft inteiro ------------------------------ */

  function confirmarBanimento(p: PessoaDoPoder): void {
    openConfirmDialog({
      title: `Banir ${p.displayName} do Loft?`,
      description: 'A conta não consegue mais usar o Loft: não manda mensagem, não entra em servidor e vê a tela de conta banida. Dá para tirar o banimento depois.',
      confirmLabel: 'Banir do Loft',
      busyLabel: 'Banindo…',
      failureMessage: 'Não deu para banir agora.',
      async onConfirm(c) {
        await banirDoLoft(p.uid, true);
        c.close();
        showToast(`${p.displayName} foi banido do Loft.`);
        carregar();
      },
    });
  }

  function cartaoModeracao(e: EstadoDosPoderes): HTMLElement {
    const banidos = new Set(e.banidos.map((b) => b.uid));
    const denuncias = e.denuncias.map((x) =>
      el('div', { class: 'pd-den', 'data-denuncia': x.id }, [
        el('div', { class: 'pd-den__topo' }, [pessoa(x.autor), el('small', {}, [`${x.onde} · ${quandoFoi(x.em)}`])]),
        el('p', { class: 'pd-den__msg' }, [x.texto === '' ? (x.kind === 'text' ? '(mensagem sem texto)' : '(foto, vídeo ou arquivo)') : x.texto]),
        el('small', { class: 'pd-den__motivo' }, [iconEl(alertIcon(14)), `${x.quem.displayName} denunciou: ${x.motivo.toLowerCase()}${x.detalhe === '' ? '' : ` — “${x.detalhe}”`}`]),
        el('div', { class: 'pd-linha' }, [
          trava(
            botao([iconEl(trashIcon(15)), 'Apagar mensagem'], 'pd-btn--perigo', () =>
              fazer(`apagar-${x.id}`, async () => {
                await resolverDenuncia(x.id, true);
                return 'Mensagem apagada.';
              }),
            ),
            `apagar-${x.id}`,
            'Apagando…',
          ),
          banidos.has(x.autor.uid) ? el('span', { class: 'pd-tag pd-tag--banido' }, ['banido do Loft']) : botao(['Banir quem mandou'], 'pd-btn--perigo-leve', () => confirmarBanimento(x.autor)),
          trava(
            botao(['Ignorar'], '', () =>
              fazer(`ignorar-${x.id}`, async () => {
                await resolverDenuncia(x.id, false);
                return 'Denúncia ignorada.';
              }),
            ),
            `ignorar-${x.id}`,
          ),
        ]),
      ]),
    );
    return cartao(shieldIcon(20), '#e5484d', 'Moderação', 'As denúncias de mensagem e quem está banido do Loft.', [
      el('div', { class: 'pd-sub' }, [el('b', {}, ['Denúncias']), el('span', { class: 'pd-n' }, [String(e.denuncias.length)])]),
      ...(denuncias.length === 0 ? [el('p', { class: 'pd-nota' }, ['Nenhuma denúncia. Quando alguém denunciar uma mensagem, ela aparece aqui e você recebe um aviso.'])] : denuncias),
      el('div', { class: 'pd-sub' }, [el('b', {}, ['Banidos do Loft']), el('span', { class: 'pd-n' }, [String(e.banidos.length)])]),
      buscaDePessoa('Procurar alguém para banir', (p) => (banidos.has(p.uid) ? [el('span', { class: 'pd-tag pd-tag--banido' }, ['banido'])] : [botao(['Banir do Loft'], 'pd-btn--perigo-leve', () => confirmarBanimento(p))])),
      ...e.banidos.map((b) =>
        pessoa(b, [
          trava(
            botao(['Tirar banimento'], '', () =>
              fazer(`desbanir-${b.uid}`, async () => {
                await banirDoLoft(b.uid, false);
                return `${b.displayName} pode usar o Loft de novo.`;
              }),
            ),
            `desbanir-${b.uid}`,
            'Tirando…',
          ),
        ]),
      ),
    ], 'pd-c--largo', 'moderacao');
  }

  function cartaoEventos(): HTMLElement {
    const titulo = 'Eventos';
    const sub = 'Começar antes da data ou tirar do ar, para todo mundo.';
    const ev = eventoDasDatas();
    if (ev === null) return cartao(calendarioIcon(20), '#2fbf71', titulo, sub, [el('p', { class: 'pd-nota' }, ['Nenhum evento marcado agora. Os próximos aparecem aqui quando forem criados.'])], 'pd-c--largo', 'eventos');
    const l = lancamentoDe(ev.id);
    const noAr = eventoLigado(ev, l, diaDeBrasilia());
    const tirado = tiradoDoAr(ev, l);
    const lancar = !noAr;
    const responder = (sim: boolean): void => {
      confirmandoEvento = false;
      if (!sim) return desenhar();
      fazer('evento', async () => {
        await lancarEvento(ev.id, lancar);
        return lancar ? `${ev.nome} está no ar.` : `${ev.nome} saiu do ar.`;
      });
    };
    const linha = el('div', { class: 'pd-ev' }, [el('div', {}, [el('b', {}, [`${ev.nome} ${ev.ano}`]), el('small', {}, [`${diaMes(ev.inicio)} a ${diaMes(ev.fim)} · ${noAr ? 'no ar' : tirado ? 'tirado do ar' : `começa em ${diaMes(ev.inicio)}`}`])])]);
    const filhos: HTMLElement[] = [linha];
    if (confirmandoEvento) {
      filhos.push(
        el('div', { class: 'pd-linha pd-confirma' }, [
          el('span', { class: 'pd-nota' }, [lancar ? 'Começar para todo mundo agora?' : 'Tirar do ar para todo mundo?']),
          botao(['Sim'], lancar ? 'pd-btn--cheio' : 'pd-btn--perigo', () => responder(true)),
          botao(['Não'], '', () => responder(false)),
        ]),
      );
    } else {
      linha.append(
        trava(
          botao([lancar ? (tirado ? 'Voltar ao ar' : 'Começar agora') : 'Tirar do ar'], lancar ? 'pd-btn--cheio' : 'pd-btn--perigo-leve', () => {
            confirmandoEvento = true;
            desenhar();
          }),
          'evento',
          '…',
        ),
      );
    }
    filhos.push(el('small', { class: 'pd-nota' }, ['Tirar do ar some com tudo do evento para todo mundo (banner, loja e jogos).']));
    return cartao(calendarioIcon(20), '#2fbf71', titulo, sub, filhos, 'pd-c--largo', 'eventos');
  }

  // O lançamento chega por config/eventos: o cartão de eventos se redesenha.
  const aoMudarEvento = (): void => {
    if (!raiz.isConnected) {
      window.removeEventListener('loft:privado-mudou', aoMudarEvento);
      return;
    }
    // Só o cartão do evento (o resto não perde o que está sendo digitado).
    if (cartaoDoEvento !== null) {
      const novo = cartaoEventos();
      cartaoDoEvento.replaceWith(novo);
      cartaoDoEvento = novo;
    }
  };
  window.addEventListener('loft:privado-mudou', aoMudarEvento);

  desenhar();
  carregar();
  return raiz;
}
