import './eventos-grupo.css';

import { avatarEl, el, iconEl } from '../../lib/dom';
import { diaDaSemana, diaPorExtenso, horaDe } from '../../lib/eventos-datas';
import { MAX_DESCRICAO, MAX_LUGAR, MAX_TITULO, cancelarEvento, capaDoEvento, marcarQueVou, salvarEvento } from '../../lib/eventos-grupo';
import type { EventoDoGrupo, TipoDeLugar } from '../../lib/eventos-grupo';
import { textoDoErro } from '../../lib/firestore-errors';
import { arrowLeftIcon, bellIcon, calendarioIcon, certoIcon, chevronDownIcon, closeIcon, hashIcon, imageIcon, lapisIcon, lugarIcon, plusIcon, repetirIcon, speakerIcon } from '../../lib/icons';
import { prepararSaidaDeModal } from '../../lib/transition';
import { openImageAdjuster } from '../image-adjuster/image-adjuster';
import { showToast } from '../toast/toast';

/**
 * 1.0 EVENTOS DO SERVIDOR: o cartão na página, a lista, criar/editar, o
 * evento aberto e cancelar.
 */

/** Um evento pronto para a tela (só dados: a página compara por JSON). */
export interface EventoNaTela extends EventoDoGrupo {
  agora: boolean;
  /** O nome do canal ou o lugar ('' = o canal não existe mais). */
  onde: string;
  naCall: string[];
  estouNaCall: boolean;
  podeMexer: boolean;
}

export interface DadosDosEventos {
  groupId: string;
  eu: string;
  podeCriar: boolean;
  eventos: EventoNaTela[];
}

export interface AcoesDosEventos {
  pessoa: (uid: string) => { nome: string; initials: string; photo?: string | undefined };
  canais: (tipo: 'voz' | 'texto') => { id: string; nome: string }[];
  onEntrar: (canal: string) => void;
  onAbrirCanal: (canal: string) => void;
}

const fuso = (iso: string): number => new Date(iso).getTimezoneOffset();
const maiuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/* -------------------------------- peças -------------------------------- */

function botao(texto: string, icone: string | null, aoClicar: () => void, classe = ''): HTMLButtonElement {
  const b = el('button', { class: `servidor__botao${classe === '' ? '' : ` ${classe}`}`, type: 'button' }, [icone !== null && iconEl(icone), texto]);
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    aoClicar();
  });
  return b;
}
const FORTE = 'servidor__botao--forte';

function rosto(uid: string, a: AcoesDosEventos): HTMLElement {
  const p = a.pessoa(uid);
  return el('span', { title: p.nome, 'data-profile-uid': uid }, [avatarEl(p.initials, 'sm', '', p.photo, uid)]);
}

function capaEl(e: EventoNaTela): HTMLElement | false {
  if (e.capa === '') return false;
  const capa = el('div', { class: 'ev-capa' });
  void capaDoEvento(e).then((url) => {
    if (url !== '') capa.style.backgroundImage = `url("${url}")`;
  });
  return capa;
}

function quandoEOnde(e: EventoNaTela): HTMLElement {
  const f = fuso(e.quando);
  const icone = e.tipo === 'voz' ? speakerIcon(15) : e.tipo === 'texto' ? hashIcon(15) : lugarIcon(15);
  return el('div', { class: 'ev-linha' }, [
    el('span', { class: 'ev-data', 'aria-hidden': 'true' }, [el('i', {}, [diaDaSemana(e.quando, f).slice(0, 3)]), String(new Date(e.quando).getDate())]),
    el('div', { class: 'ev-texto' }, [
      el('strong', { class: 'ev-titulo' }, [e.titulo]),
      el('span', { class: 'ev-sub' }, [e.agora ? `Começou às ${horaDe(e.quando, f)}` : maiuscula(diaPorExtenso(e.quando, f))]),
      (e.onde !== '' || e.semanal) &&
        el('span', { class: 'ev-sub' }, [
          e.onde !== '' && iconEl(icone),
          e.onde !== '' && el('span', { class: 'ev-onde' }, [e.onde]),
          e.semanal && el('span', { class: 'ev-chip' }, [iconEl(repetirIcon(13)), 'Toda semana']),
        ]),
    ]),
  ]);
}

function botaoEuVou(e: EventoNaTela, d: DadosDosEventos): HTMLButtonElement {
  const vou = e.vao.includes(d.eu);
  const b = botao(vou ? 'Você vai' : 'Eu vou', vou ? certoIcon(18) : null, () => {
    b.disabled = true;
    marcarQueVou(e.id, d.eu, !vou).catch((erro: unknown) => {
      b.disabled = false;
      showToast(textoDoErro(erro, 'Não deu para marcar.'));
    });
  }, vou ? 'ev-vou' : FORTE);
  b.setAttribute('aria-pressed', String(vou));
  return b;
}

/** O botão da hora do evento (entrar na call, abrir o canal) ou o "Eu vou". */
function botaoPrincipal(e: EventoNaTela, d: DadosDosEventos, a: AcoesDosEventos): HTMLButtonElement {
  if (!e.agora || e.onde === '' || e.tipo === 'fora') return botaoEuVou(e, d);
  if (e.tipo === 'texto') return botao('Abrir canal', hashIcon(18), () => (fecharTudo(), a.onAbrirCanal(e.canal)), FORTE);
  return botao(e.estouNaCall ? 'Voltar para a call' : 'Entrar na call', speakerIcon(18), () => (fecharTudo(), a.onEntrar(e.canal)), FORTE);
}

/** O miolo de um evento (na página e na lista). */
function miolo(e: EventoNaTela, d: DadosDosEventos, a: AcoesDosEventos): HTMLElement[] {
  const call = e.agora && e.tipo === 'voz' && e.onde !== '';
  const gente = call ? e.naCall : e.vao;
  const n = gente.length;
  const quantos = call ? (n === 0 ? 'Ninguém na call ainda' : `${n} na call`) : n === 0 ? 'Ninguém marcou ainda' : `${n} ${n === 1 ? 'vai' : 'vão'}`;
  return [
    ...(e.agora ? [el('span', { class: 'ev-agora' }, ['Acontecendo agora'])] : []),
    quandoEOnde(e),
    el('div', { class: 'ev-pe' }, [
      n > 0 &&
        el('span', { class: 'ev-rostos' }, [
          ...gente.slice(0, 4).map((u) => rosto(u, a)),
          n > 4 && el('span', { class: 'ev-mais' }, [`+${n - 4}`]),
        ]),
      el('span', { class: 'ev-quantos' }, [quantos]),
      botaoPrincipal(e, d, a),
    ]),
  ];
}

function clicavel(alvo: HTMLElement, e: EventoNaTela): void {
  alvo.classList.add('ev-clicavel');
  alvo.addEventListener('click', () => abrirEvento(e.id));
  const titulo = alvo.querySelector('.ev-titulo');
  if (titulo === null) return;
  const b = el('button', { class: 'ev-titulo', type: 'button' }, [e.titulo]);
  titulo.replaceWith(b);
}

/** O cartão "Próximo evento" da página do servidor. */
export function cartaoDosEventos(d: DadosDosEventos, a: AcoesDosEventos): HTMLElement {
  const e = d.eventos[0];
  const titulo = e?.agora === true ? 'Evento' : 'Próximo evento';
  const cabeca = el('h2', {}, [iconEl(calendarioIcon(18)), titulo]);
  const cartao = el('section', { class: `servidor__cartao ev-cartao${e?.agora === true ? ' ev-ja' : ''}`, 'aria-label': titulo }, [cabeca]);
  if (e === undefined) {
    cartao.append(el('p', { class: 'servidor__vazio' }, ['Nada marcado ainda.']));
    if (d.podeCriar) cartao.append(botao('Criar evento', plusIcon(18), () => abrirFormulario(null), FORTE));
    return cartao;
  }
  const todos = el('button', { class: 'ev-todos', type: 'button' }, [`Ver todos (${d.eventos.length})`]);
  todos.addEventListener('click', abrirLista);
  cabeca.append(todos);
  const capa = capaEl(e);
  const corpo = el('div', { class: 'ev-largo' }, [capa, el('div', { class: 'ev-miolo' }, miolo(e, d, a))]);
  clicavel(corpo, e);
  cartao.append(corpo);
  return cartao;
}

/* -------------------------------- janelas -------------------------------- */

interface Janela {
  fechar: () => void;
  desenhar: () => void;
}

let dados: DadosDosEventos | null = null;
let acoes: AcoesDosEventos | null = null;
let chave = '';
const janelas = new Set<Janela>();

const fecharTudo = (): void => [...janelas].forEach((j) => j.fechar());

/** Os dados mudaram: as janelas abertas acompanham (só redesenham se mudou mesmo). */
export function atualizarEventos(d: DadosDosEventos | null, a: AcoesDosEventos): void {
  if (d?.groupId !== dados?.groupId) fecharTudo();
  dados = d;
  acoes = a;
  const nova = JSON.stringify(d);
  if (nova === chave) return;
  chave = nova;
  for (const j of [...janelas]) j.desenhar();
}

interface Partes {
  /** Botão no cabeçalho. */
  extra?: HTMLElement | false;
  corpo: (HTMLElement | false)[];
  pe?: (HTMLElement | false)[];
}

/** `montar` devolvendo null fecha a janela (o evento não existe mais). */
function abrirJanela(titulo: string, montar: (fechar: () => void) => Partes | null, op: { pequena?: boolean; fixa?: boolean } = {}): Janela {
  const dialog = el('dialog', { class: `ev-janela${op.pequena === true ? ' ev-janela--pequena' : ''}`, 'aria-label': titulo });
  let saida: (() => void) | null = null;
  const fechar = (): void => {
    if (!dialog.open) return;
    saida = prepararSaidaDeModal(dialog);
    dialog.close();
  };
  const corpo = el('div', { class: 'ev-corpo scroll-area' });
  const extra = el('span', { class: 'ev-extra' });
  const pe = el('div', { class: 'ev-rodape' });
  const sair = (classe: string, icone: string, nome: string): HTMLElement => {
    const b = el('button', { class: `ev-sair ${classe}`, type: 'button', 'aria-label': nome, title: nome }, [iconEl(icone)]);
    b.addEventListener('click', fechar);
    return b;
  };
  const janela: Janela = {
    fechar,
    desenhar: () => {
      const p = montar(fechar);
      if (p === null) return fechar();
      const topo = corpo.scrollTop;
      corpo.replaceChildren(...p.corpo.filter((x): x is HTMLElement => x !== false));
      extra.replaceChildren(...(p.extra === undefined || p.extra === false ? [] : [p.extra]));
      const botoes = (p.pe ?? []).filter((x): x is HTMLElement => x !== false);
      pe.replaceChildren(...botoes);
      pe.hidden = botoes.length === 0;
      corpo.scrollTop = topo;
    },
  };
  dialog.append(
    el('header', { class: 'ev-cabeca' }, [
      op.pequena !== true && sair('ev-sair--volta', arrowLeftIcon(18), 'Voltar'),
      el('h1', {}, [titulo]),
      extra,
      op.pequena !== true && sair('ev-sair--x', closeIcon(18), 'Fechar'),
    ]),
    corpo,
    pe,
  );
  dialog.addEventListener('cancel', () => (saida = prepararSaidaDeModal(dialog)));
  // No formulário, clicar fora não joga fora o que a pessoa escreveu.
  if (op.fixa !== true) dialog.addEventListener('pointerdown', (e) => e.target === dialog && fechar());
  dialog.addEventListener('close', () => {
    janelas.delete(janela);
    dialog.remove();
    saida?.();
  });
  janelas.add(janela);
  document.body.append(dialog);
  janela.desenhar();
  if (janelas.has(janela)) dialog.showModal();
  return janela;
}

function abrirLista(): void {
  abrirJanela('Eventos', () => {
    if (dados === null || acoes === null) return null;
    const d = dados;
    const a = acoes;
    const criar = d.podeCriar && botao('Criar evento', plusIcon(18), () => abrirFormulario(null), FORTE);
    if (d.eventos.length === 0) {
      return {
        corpo: [el('div', { class: 'ev-vazio' }, [iconEl(calendarioIcon(44)), el('b', {}, ['Nada marcado ainda']), 'Marca uma jogatina, um filme ou uma pizza, e a turma diz quem vai.', criar])],
      };
    }
    return {
      extra: criar,
      corpo: d.eventos.map((e) => {
        const item = el('article', { class: `ev-item${e.agora ? ' ev-ja' : ''}`, 'aria-label': e.titulo }, [capaEl(e), ...miolo(e, d, a)]);
        clicavel(item, e);
        return item;
      }),
    };
  });
}

function abrirEvento(id: string): void {
  abrirJanela('Evento', () => {
    const e = dados?.eventos.find((x) => x.id === id);
    if (dados === null || acoes === null || e === undefined) return null;
    const a = acoes;
    const criador = a.pessoa(e.criador);
    const principal = botaoPrincipal(e, dados, a);
    return {
      corpo: [
        capaEl(e),
        e.agora && el('span', { class: 'ev-agora' }, ['Acontecendo agora']),
        quandoEOnde(e),
        e.descricao !== '' && el('p', { class: 'ev-descricao' }, [e.descricao]),
        el('span', { class: 'ev-sub ev-criador' }, [avatarEl(criador.initials, 'sm', '', criador.photo, e.criador), `Criado por ${criador.nome}`]),
        el('div', { class: 'ev-campo' }, [
          `Quem vai · ${e.vao.length}`,
          e.vao.length > 0 &&
            el('div', { class: 'ev-quem' }, e.vao.map((u) => el('span', { 'data-profile-uid': u, tabindex: 0 }, [rosto(u, a), el('span', { class: 'ev-nome' }, [a.pessoa(u).nome])]))),
        ]),
        !e.agora && e.vao.includes(dados.eu) && el('span', { class: 'ev-sub' }, [iconEl(bellIcon(16)), 'Você recebe um aviso 15 minutos antes e outro na hora.']),
      ],
      pe: [
        e.podeMexer && botao('Cancelar evento', null, () => confirmarCancelar(e), 'ev-mal'),
        e.podeMexer && botao('Editar', lapisIcon(18), () => abrirFormulario(e)),
        principal,
      ],
    };
  });
}

function confirmarCancelar(e: EventoNaTela): void {
  const outros = e.vao.filter((u) => u !== dados?.eu).length;
  const nome = el('b', {}, [e.titulo]);
  const texto = el('p', { class: 'ev-descricao ev-descricao--fraca' }, outros === 0 ? ['Ninguém mais marcou que ia em ', nome, '.'] : outros === 1 ? ['A pessoa que ia em ', nome, ' vai receber um aviso.'] : [`As ${outros} pessoas que iam em `, nome, ' vão receber um aviso.']);
  const erro = el('p', { class: 'ev-erro', role: 'alert', hidden: true });
  let partes: Partes | null = null;
  abrirJanela(
    'Cancelar este evento?',
    (fechar) => {
      if (partes !== null) return partes;
      const voltar = botao('Voltar', null, fechar);
      const sim = botao('Cancelar evento', null, () => {
        sim.disabled = voltar.disabled = true;
        cancelarEvento(e.id).then(
          () => {
            fechar();
            showToast('Evento cancelado.');
          },
          (motivo: unknown) => {
            erro.textContent = textoDoErro(motivo, 'Não deu para cancelar.');
            erro.hidden = false;
            sim.disabled = voltar.disabled = false;
          },
        );
      }, 'ev-mal');
      return (partes = { corpo: [texto, erro], pe: [voltar, sim] });
    },
    { pequena: true },
  );
}

/* ------------------------------ criar e editar ------------------------------ */

const dois = (n: number): string => String(n).padStart(2, '0');
const diaLocal = (d: Date): string => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

function abrirFormulario(antes: EventoNaTela | null): void {
  if (dados === null || acoes === null) return;
  const { groupId, eu } = dados;
  const a = acoes;
  // Sem escolha ainda: hoje às 20:00, ou amanhã se já passou.
  const padrao = new Date();
  if (padrao.getHours() >= 19) padrao.setDate(padrao.getDate() + 1);
  padrao.setHours(20, 0, 0, 0);
  const inicio = antes === null ? padrao : new Date(antes.quando);

  const nome = el('input', { class: 'ev-entrada', type: 'text', maxlength: MAX_TITULO, value: antes?.titulo ?? '', autocomplete: 'off' });
  const dia = el('input', { class: 'ev-entrada', type: 'date', min: diaLocal(new Date()), max: '2099-12-31', value: diaLocal(inicio) });
  const hora = el('input', { class: 'ev-entrada', type: 'time', value: `${dois(inicio.getHours())}:${dois(inicio.getMinutes())}` });
  const lugar = el('input', { class: 'ev-entrada', type: 'text', maxlength: MAX_LUGAR, value: antes?.lugar ?? '', placeholder: 'Casa do Lucas, cinema…', 'aria-label': 'Lugar', autocomplete: 'off' });
  const descricao = el('textarea', { class: 'ev-entrada', rows: 3, maxlength: MAX_DESCRICAO });
  descricao.value = antes?.descricao ?? '';
  const erro = el('p', { class: 'ev-erro', role: 'alert', hidden: true });
  const reclamar = (texto: string, campo?: HTMLElement): void => {
    erro.textContent = texto;
    erro.hidden = false;
    if (campo !== undefined) campo.focus();
    erro.scrollIntoView({ block: 'nearest' });
  };

  // Onde.
  let tipo: TipoDeLugar = antes?.tipo ?? (a.canais('voz').length > 0 ? 'voz' : 'fora');
  const canais = { voz: antes?.tipo === 'voz' ? antes.canal : '', texto: antes?.tipo === 'texto' ? antes.canal : '' };
  const escolha = el('div', { class: 'ev-escolha' });
  const opcoes = ([['voz', 'Canal de voz', speakerIcon(18)], ['texto', 'Canal de texto', hashIcon(18)], ['fora', 'Fora do Loft', lugarIcon(18)]] as const).map(([id, texto, icone]) => {
    const b = el('button', { class: 'ev-opcao', type: 'button', role: 'radio', 'data-tipo': id }, [iconEl(icone), texto]);
    b.addEventListener('click', () => {
      tipo = id;
      mostrarEscolha();
    });
    return b;
  });
  function mostrarEscolha(): void {
    for (const b of opcoes) b.setAttribute('aria-checked', String(b.dataset['tipo'] === tipo));
    if (tipo === 'fora') return escolha.replaceChildren(lugar);
    const t = tipo;
    const lista = a.canais(t);
    if (!lista.some((c) => c.id === canais[t])) canais[t] = lista[0]?.id ?? '';
    if (lista.length === 0) return escolha.replaceChildren(el('p', { class: 'ev-sub' }, [t === 'voz' ? 'Este servidor não tem canal de voz.' : 'Este servidor não tem canal de texto.']));
    const select = el('select', { class: 'ev-entrada', 'aria-label': 'Canal' }, lista.map((c) => el('option', { value: c.id }, [c.nome])));
    select.value = canais[t];
    select.addEventListener('change', () => (canais[t] = select.value));
    escolha.replaceChildren(select, iconEl(chevronDownIcon(17)));
  }
  mostrarEscolha();

  // Capa.
  let imagem: string | undefined;
  const capa = el('div', { class: 'ev-capa ev-capa--campo' });
  const escolher = (): void => {
    const input = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif' });
    input.addEventListener('change', () => {
      const source = input.files?.[0];
      if (source === undefined) return;
      openImageAdjuster({ kind: 'banner', nome: 'capa', source, onApply: (url) => mostrarCapa((imagem = url)), onPickAnother: escolher }).catch((e: unknown) => showToast(textoDoErro(e, 'Não deu para abrir essa imagem.')));
    });
    input.click();
  };
  function mostrarCapa(url: string): void {
    capa.style.backgroundImage = url === '' ? '' : `url("${url}")`;
    capa.classList.toggle('is-vazia', url === '');
    capa.replaceChildren(
      botao(url === '' ? 'Escolher imagem' : 'Trocar', imageIcon(16), escolher),
      ...(url === '' ? [] : [botao('Tirar', null, () => mostrarCapa((imagem = '')))]),
    );
  }
  mostrarCapa('');
  if (antes !== null) void capaDoEvento(antes).then((url) => imagem === undefined && url !== '' && mostrarCapa(url));

  // Toda semana.
  const semanal = el('button', { class: 'cg-sw ev-chave', type: 'button', role: 'switch', 'aria-checked': String(antes?.semanal === true), 'aria-label': 'Repetir toda semana' });
  const explica = el('span', { class: 'ev-sub' });
  const quando = (): Date => new Date(`${dia.value}T${hora.value}`);
  const explicar = (): void => {
    const d = quando();
    if (Number.isNaN(d.getTime())) return;
    const s = diaDaSemana(d.toISOString(), d.getTimezoneOffset());
    explica.textContent = `${d.getDay() === 0 || d.getDay() === 6 ? 'Todo' : 'Toda'} ${s}, às ${hora.value}, até você parar.`;
  };
  explicar();
  dia.addEventListener('input', explicar);
  hora.addEventListener('input', explicar);
  semanal.addEventListener('click', () => semanal.setAttribute('aria-checked', String(semanal.getAttribute('aria-checked') !== 'true')));

  for (const c of [nome, dia, hora, lugar]) c.addEventListener('input', () => (erro.hidden = true));

  const campo = (rotulo: string, filho: HTMLElement): HTMLElement => el('label', { class: 'ev-campo' }, [rotulo, filho]);
  const titulo = antes === null ? 'Criar evento' : 'Editar evento';
  let partes: Partes | null = null;
  abrirJanela(
    titulo,
    (fechar) => {
      // O que a pessoa está escrevendo não se redesenha.
      if (partes !== null) return partes;
      const cancelar = botao('Cancelar', null, fechar);
      const salvar = botao(antes === null ? 'Criar evento' : 'Salvar', null, () => {
        const d = quando();
        if (nome.value.trim() === '') return reclamar('Dá um nome para o evento.', nome);
        if (Number.isNaN(d.getTime())) return reclamar('Escolhe o dia e a hora.', dia);
        const iso = d.toISOString();
        if (iso !== antes?.quando && d.getTime() <= Date.now()) return reclamar('Essa hora já passou.', hora);
        if (tipo === 'fora' && lugar.value.trim() === '') return reclamar('Escreve onde vai ser.', lugar);
        if (tipo !== 'fora' && canais[tipo] === '') return reclamar('Escolhe onde vai ser.');
        erro.hidden = true;
        salvar.disabled = cancelar.disabled = true;
        salvarEvento(
          groupId,
          eu,
          antes,
          {
            titulo: nome.value.trim(),
            quando: iso,
            descricao: descricao.value.trim(),
            tipo,
            canal: tipo === 'fora' ? '' : canais[tipo],
            lugar: tipo === 'fora' ? lugar.value.trim() : '',
            semanal: semanal.getAttribute('aria-checked') === 'true',
          },
          imagem,
        ).then(fechar, (e: unknown) => {
          salvar.disabled = cancelar.disabled = false;
          reclamar(textoDoErro(e, 'Não deu para salvar o evento.'));
        });
      }, FORTE);
      return (partes = {
        corpo: [
          campo('Nome', nome),
          el('div', { class: 'ev-dois' }, [campo('Dia', dia), campo('Hora', hora)]),
          el('div', { class: 'ev-campo' }, ['Onde', el('div', { class: 'ev-tres', role: 'radiogroup', 'aria-label': 'Onde' }, opcoes), escolha]),
          campo('Descrição (opcional)', descricao),
          el('div', { class: 'ev-campo' }, ['Capa (opcional)', capa]),
          el('div', { class: 'ev-linha' }, [el('div', { class: 'ev-texto' }, [el('b', {}, ['Repetir toda semana']), explica]), semanal]),
          erro,
        ],
        pe: [cancelar, salvar],
      });
    },
    { fixa: true },
  );
}
