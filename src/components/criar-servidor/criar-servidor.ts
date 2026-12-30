import './criar-servidor.css';
import '../modal/modal.css';

import { avatarEl, el, iconEl } from '../../lib/dom';
import { arrowLeftIcon, imageIcon, controllerIcon, hashIcon, livroIcon, peopleIcon, plusIcon, speakerIcon } from '../../lib/icons';
import { initials } from '../../lib/format';
import { MODELOS } from '../../lib/modelos-de-servidor';
import type { IdDoModelo, ModeloDeServidor } from '../../lib/modelos-de-servidor';
import { textoDoErro } from '../../lib/firestore-errors';
import { prepararSaidaDeModal } from '../../lib/transition';
import { openImageAdjuster } from '../image-adjuster/image-adjuster';
import { showToast } from '../toast/toast';
import { MAX_GROUP_NAME } from '../../types/models';

/*
 * 1.0 — CRIAR SERVIDOR EM DOIS PASSOS (Léo, 29/12: "todos os meus amigos
 * reclamaram"). 1) que tipo de servidor (Amigos, Jogos, Escola ou Do zero);
 * 2) foto e nome. O servidor nasce com os canais, as categorias e os cargos
 * daquele tipo (lib/modelos-de-servidor.ts).
 */

const ICONES: Record<IdDoModelo, (t: number) => string> = {
  amigos: peopleIcon,
  jogos: controllerIcon,
  escola: livroIcon,
  zero: plusIcon,
};

export interface CriarServidorOpcoes {
  aoCriar: (dados: { nome: string; modelo: IdDoModelo; foto: string }) => Promise<void>;
}

/** "2 categorias · 5 canais · cargo Moderador" — o que vem junto. */
function resumo(m: ModeloDeServidor): string {
  const texto = m.canais.filter((c) => c.kind === 'text').length;
  const voz = m.canais.length - texto;
  const partes = [
    m.categorias.length > 0 && `${m.categorias.length} categorias`,
    `${texto} ${texto === 1 ? 'canal' : 'canais'} de texto`,
    `${voz} ${voz === 1 ? 'sala' : 'salas'} de voz`,
    ...m.cargos.map((c) => `cargo ${c.nome}`),
  ].filter((x): x is string => typeof x === 'string');
  return partes.join(' · ');
}

export function abrirCriarServidor(op: CriarServidorOpcoes): void {
  let modelo: ModeloDeServidor | null = null;
  let foto = '';
  let nome = '';
  let ocupado = false;

  const titulo = el('h2', { class: 'modal__title', id: 'cs-titulo' });
  const descricao = el('p', { class: 'modal__description' });
  const corpo = el('div', { class: 'modal__corpo cs-corpo' });
  const erro = el('p', { class: 'modal__error', role: 'alert', hidden: true });
  const rodape = el('footer', { class: 'modal__footer' });
  const form = el('form', { class: 'modal__form', novalidate: true }, [
    el('header', { class: 'modal__header' }, [titulo, descricao]),
    corpo,
    erro,
    rodape,
  ]);
  const janela = el('dialog', { class: 'modal cs', 'aria-labelledby': 'cs-titulo' }, [form]) as HTMLDialogElement;

  let mostrarSaida: (() => void) | null = null;
  const fechar = (): void => {
    mostrarSaida = prepararSaidaDeModal(janela);
    janela.close();
  };

  /* --- passo 1: o tipo ------------------------------------------------------ */

  function passoTipo(): void {
    janela.classList.remove('cs--passo-2');
    titulo.textContent = 'Criar servidor';
    descricao.textContent = 'Que tipo de servidor? Ele já nasce arrumado, e dá para mudar tudo depois.';
    erro.hidden = true;
    corpo.replaceChildren(
      el('div', { class: 'cs-tipos', role: 'list' }, MODELOS.map((m) => {
        const b = el('button', { class: `cs-tipo cs-tipo--${m.id}`, type: 'button', role: 'listitem', 'data-modelo': m.id }, [
          el('span', { class: 'cs-tipo__icone', 'aria-hidden': 'true' }, [iconEl(ICONES[m.id](24))]),
          el('span', { class: 'cs-tipo__txt' }, [el('b', {}, [m.titulo]), el('small', {}, [m.descricao])]),
          el('span', { class: 'cs-tipo__seta', 'aria-hidden': 'true' }, ['›']),
        ]);
        b.addEventListener('click', () => {
          modelo = m;
          passoNome();
        });
        return b;
      })),
    );
    const cancelar = el('button', { class: 'modal__cancel', type: 'button' }, ['Cancelar']);
    cancelar.addEventListener('click', fechar);
    rodape.replaceChildren(cancelar);
    (corpo.querySelector('.cs-tipo') as HTMLElement | null)?.focus();
  }

  /* --- passo 2: foto e nome ------------------------------------------------- */

  function escolherFoto(): void {
    const input = el('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif' });
    input.addEventListener('change', () => {
      const arquivo = input.files?.[0];
      if (arquivo === undefined) return;
      openImageAdjuster({
        kind: 'grupo',
        source: arquivo,
        onApply: (dataUrl) => {
          foto = dataUrl;
          desenharFoto();
        },
        onPickAnother: escolherFoto,
      }).catch((e: unknown) => showToast(textoDoErro(e, 'Não deu para abrir essa imagem.')));
    });
    input.click();
  }

  const fotoBox = el('div', { class: 'cs-foto' });
  function desenharFoto(): void {
    const trocar = el('button', { class: 'cs-foto__botao', type: 'button', 'aria-label': foto === '' ? 'Escolher foto do servidor' : 'Trocar foto do servidor' }, [
      foto === ''
        ? el('span', { class: 'cs-foto__vazia' }, [iconEl(imageIcon(26)), el('small', {}, ['Foto'])])
        : avatarEl(initials(nome || 'S'), 'xl', 'avatar--quadrado cs-foto__img', foto),
      el('span', { class: 'cs-foto__mais', 'aria-hidden': 'true' }, [iconEl(plusIcon(14))]),
    ]);
    trocar.addEventListener('click', escolherFoto);
    const tirar = foto !== '' && el('button', { class: 'cs-foto__tirar', type: 'button' }, ['Tirar foto']);
    if (tirar !== false) {
      tirar.addEventListener('click', () => {
        foto = '';
        desenharFoto();
      });
    }
    fotoBox.replaceChildren(trocar, el('p', { class: 'cs-foto__nota' }, [foto === '' ? 'Opcional. Aparece na barra dos servidores.' : 'Aparece na barra dos servidores.']));
    if (tirar !== false) fotoBox.append(tirar);
  }

  function passoNome(): void {
    const m = modelo!;
    janela.classList.add('cs--passo-2');
    titulo.textContent = 'Dê a cara do servidor';
    descricao.textContent = 'Foto e nome. Dá para trocar depois nas configurações.';
    erro.hidden = true;
    desenharFoto();
    const campo = el('input', { class: 'cs-nome', id: 'cs-nome', type: 'text', maxlength: String(MAX_GROUP_NAME), placeholder: m.id === 'escola' ? 'Ex.: 2º ano B' : m.id === 'jogos' ? 'Ex.: Time do Minecraft' : 'Ex.: Os de sempre', autocomplete: 'off' });
    campo.value = nome;
    campo.addEventListener('input', () => {
      nome = campo.value;
    });
    const vemJunto = el('div', { class: 'cs-vem' }, [
      el('span', { class: 'cs-vem__icone', 'aria-hidden': 'true' }, [iconEl(ICONES[m.id](18))]),
      el('span', { class: 'cs-vem__txt' }, [
        el('b', {}, [`Servidor de ${m.titulo === 'Do zero' ? 'começo do zero' : m.titulo.toLowerCase()}`]),
        el('small', {}, [resumo(m)]),
      ]),
    ]);
    const lista = el('ul', { class: 'cs-canais', 'aria-label': 'Canais que vêm junto' }, m.canais.slice(0, 6).map((c) =>
      el('li', {}, [iconEl(c.kind === 'voice' ? speakerIcon(13) : hashIcon(13)), c.emoji !== undefined ? `${c.emoji} ` : '', c.name]),
    ));
    if (m.canais.length > 6) lista.append(el('li', { class: 'cs-canais__mais' }, [`+${m.canais.length - 6}`]));

    corpo.replaceChildren(
      el('div', { class: 'cs-cara' }, [
        fotoBox,
        el('div', { class: 'cs-cara__nome' }, [
          el('label', { class: 'modal__label', for: 'cs-nome' }, ['Nome do servidor']),
          campo,
        ]),
      ]),
      vemJunto,
      lista,
    );
    const voltar = el('button', { class: 'modal__cancel cs-voltar', type: 'button' }, [iconEl(arrowLeftIcon(16)), 'Voltar']);
    voltar.addEventListener('click', () => {
      if (!ocupado) passoTipo();
    });
    const criar = el('button', { class: 'modal__confirm', type: 'submit' }, ['Criar servidor']);
    rodape.replaceChildren(voltar, criar);
    campo.focus();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (ocupado || modelo === null) return;
    const limpo = nome.trim();
    if (limpo === '') {
      erro.textContent = 'Dê um nome ao servidor.';
      erro.hidden = false;
      return;
    }
    ocupado = true;
    erro.hidden = true;
    const criar = rodape.querySelector<HTMLButtonElement>('.modal__confirm');
    for (const b of rodape.querySelectorAll('button')) b.disabled = true;
    if (criar !== null) criar.textContent = 'Criando…';
    void op.aoCriar({ nome: limpo, modelo: modelo.id, foto }).then(
      () => fechar(),
      (err: unknown) => {
        ocupado = false;
        for (const b of rodape.querySelectorAll('button')) b.disabled = false;
        if (criar !== null) criar.textContent = 'Criar servidor';
        erro.textContent = textoDoErro(err, 'Não foi possível criar o servidor.');
        erro.hidden = false;
      },
    );
  });

  janela.addEventListener('cancel', (e) => {
    if (ocupado) e.preventDefault();
    else mostrarSaida = prepararSaidaDeModal(janela);
  });
  janela.addEventListener('click', (e) => {
    if (e.target === janela && !ocupado) fechar();
  });
  janela.addEventListener('close', () => {
    janela.remove();
    mostrarSaida?.();
    mostrarSaida = null;
  });

  document.body.append(janela);
  janela.showModal();
  passoTipo();
}
