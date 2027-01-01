import './poderes.css';

import { el, iconEl } from '../../lib/dom';
import { alertIcon, bellIcon, logoIcon } from '../../lib/icons';
import { COSMETICO_POR_ID } from '../../lib/cosmeticos';
import { POR_ID as INSIGNIA_POR_ID } from '../../lib/insignias';
import { medalha } from '../insignias/insignias-ui';
import { openModal } from '../modal/modal';
import { showToast } from '../toast/toast';
import { amostra, moedaGrande, numero } from '../inicio/comum';
import type { Eu } from '../inicio/comum';

/**
 * 1.0 O QUE OS OUTROS VEEM dos Poderes do Criador: o "Denunciar mensagem"
 * (menu da mensagem de outra pessoa), o aviso do Loft (para todo mundo) e o
 * presente do criador com Loft Coins ou cosmético (no privado).
 */

const MOTIVOS = ['Golpe ou link falso', 'Ofensa ou assédio', 'Ameaça', 'Conteúdo impróprio', 'Spam', 'Outro motivo'];

/** A janela de denunciar: a mensagem, o motivo e um detalhe opcional. Vai só para o criador do Loft. */
export function abrirDenuncia(p: { autor: string; texto: string; aoDenunciar: (motivo: string, detalhe: string) => Promise<void> }): void {
  let motivo: string | null = null;
  const opcoes = el(
    'div',
    { class: 'dn-motivos', role: 'radiogroup', 'aria-label': 'Por que denunciar' },
    MOTIVOS.map((m) => el('button', { class: 'dn-motivo', type: 'button', role: 'radio', 'aria-checked': 'false', 'data-motivo': m }, [el('span', { class: 'dn-bolinha' }), m])),
  );
  const detalhe = el('textarea', { class: 'pd-campo pd-campo--texto', rows: '2', maxlength: '300', placeholder: 'Quer contar mais alguma coisa? (opcional)', 'aria-label': 'Detalhe' }) as HTMLTextAreaElement;
  const c = openModal({
    title: 'Denunciar mensagem',
    body: el('div', { class: 'dn' }, [
      el('div', { class: 'dn-msg' }, [el('b', {}, [p.autor]), el('span', {}, [p.texto])]),
      el('p', { class: 'dn-rotulo' }, ['Por quê?']),
      opcoes,
      detalhe,
      el('p', { class: 'dn-nota' }, [iconEl(alertIcon(14)), 'Só a equipe do Loft vê. Quem mandou não fica sabendo que foi você.']),
    ]),
    confirmLabel: 'Denunciar',
    busyLabel: 'Mandando…',
    danger: true,
    confirmDisabled: true,
    async onConfirm(ctl) {
      if (motivo === null) return;
      await p.aoDenunciar(motivo, detalhe.value.trim());
      ctl.close();
      showToast('Denúncia enviada. Obrigado por avisar.');
    },
  });
  opcoes.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('.dn-motivo');
    if (b === null) return;
    motivo = b.dataset['motivo'] ?? null;
    opcoes.querySelectorAll('.dn-motivo').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    c.setConfirmEnabled(true);
  });
}

/** O aviso do Loft quando a pessoa abre o app (além da notificação do sistema). */
export function mostrarAvisoDoLoft(a: { titulo: string; texto: string; quando: string }, aoFechar: () => void = () => undefined): void {
  const fechar = el('button', { class: 'pd-btn pd-btn--cheio pd-btn--largo', type: 'button' }, ['Entendi']);
  const tela = el('div', { class: 'av-fundo', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Aviso do Loft: ${a.titulo}` }, [
    el('div', { class: 'av' }, [
      el('div', { class: 'av__topo' }, [
        el('span', { class: 'av__logo' }, [iconEl(logoIcon(22))]),
        el('div', {}, [el('small', {}, ['Aviso do Loft']), el('span', {}, [a.quando])]),
        el('span', { class: 'av__sino' }, [iconEl(bellIcon(16))]),
      ]),
      el('h2', {}, [a.titulo]),
      el('p', {}, [a.texto]),
      fechar,
    ]),
  ]);
  const sair = (): void => {
    tela.remove();
    aoFechar();
  };
  fechar.addEventListener('click', sair);
  tela.addEventListener('click', (e) => {
    if (e.target === tela) sair();
  });
  document.body.append(tela);
  fechar.focus();
}

/** 1.0: a conta foi banida do Loft — uma tela por cima de tudo, só com "Sair da conta". */
let telaDeBanida: HTMLElement | null = null;
export function mostrarContaBanida(banido: boolean, sair: () => void): void {
  if (!banido) {
    telaDeBanida?.remove();
    telaDeBanida = null;
    return;
  }
  if (telaDeBanida !== null) return;
  const botao = el('button', { class: 'pd-btn pd-btn--cheio pd-btn--largo', type: 'button' }, ['Sair da conta']);
  botao.addEventListener('click', sair);
  telaDeBanida = el('div', { class: 'av-fundo av-fundo--banida', role: 'alertdialog', 'aria-modal': 'true', 'aria-label': 'Conta banida' }, [
    el('div', { class: 'av av--banida' }, [
      el('div', { class: 'av__topo' }, [el('span', { class: 'av__logo' }, [iconEl(logoIcon(22))]), el('div', {}, [el('small', {}, ['Loftchat']), el('span', {}, ['Moderação'])])]),
      el('h2', {}, ['Sua conta foi banida']),
      el('p', {}, ['Esta conta não pode mais usar o Loft. Se acha que foi um engano, fale com o criador do Loft.']),
      botao,
    ]),
  ]);
  document.body.append(telaDeBanida);
}

export type PresenteDoCriador = { tipo: 'moedas'; quantas: number } | { tipo: 'cosmetico'; id: string } | { tipo: 'insignia'; id: string };

/** O presente como o carteiro grava (`presenteCriador` na mensagem). */
export function lerPresenteDoCriador(p: { tipo: string; valor: string | number }): PresenteDoCriador | null {
  if (p.tipo === 'moedas') return { tipo: 'moedas', quantas: Number(p.valor) };
  if (p.tipo === 'cosmetico') return { tipo: 'cosmetico', id: String(p.valor) };
  if (p.tipo === 'insignia') return { tipo: 'insignia', id: String(p.valor) };
  return null;
}

/** O que veio, em palavras ("5.000 Loft Coins", "Neon roxo"). */
export function nomeDoPresente(p: PresenteDoCriador): string {
  if (p.tipo === 'moedas') return `${numero(p.quantas)} Loft Coins`;
  if (p.tipo === 'cosmetico') return COSMETICO_POR_ID.get(p.id)?.nome ?? 'Cosmético';
  return INSIGNIA_POR_ID.get(p.id)?.nome ?? 'Insígnia';
}

const CHAMADA: Record<PresenteDoCriador['tipo'], string> = { moedas: 'Loft Coins para você', cosmetico: 'Um cosmético para você', insignia: 'Uma insígnia para você' };
const ONDE_FICA: Record<PresenteDoCriador['tipo'], string> = { moedas: 'Já estão no seu saldo.', cosmetico: 'Já está em Meus itens.', insignia: 'Já está no seu perfil.' };

/**
 * O cartão do presente no privado: fechado (Abrir presente) ou aberto (o que
 * veio). `minha` = quem mandou (o criador) vê "Você deu" e se já abriram.
 */
export function cartaoDoPresenteDoCriador(p: PresenteDoCriador, bilhete: string, aberto: boolean, eu: Eu, mensagem = '', minha = false): HTMLElement {
  const nota = bilhete === '' ? false : el('p', { class: 'pc__bilhete' }, [`“${bilhete}”`]);
  if (minha) {
    return el('div', { class: `pr pc${aberto ? ' pr--aberto' : ''}` }, [
      el('div', { class: 'pr__palco' }, [el('span', { class: 'pr__raios' }), aberto ? palcoDoPresente(p, eu) : caixa()]),
      el('div', { class: 'pr__txt' }, [el('small', {}, ['Presente do criador']), el('b', {}, [`Você deu: ${nomeDoPresente(p)}`]), nota, el('span', {}, [aberto ? 'Já abriu.' : 'Esperando abrir.'])]),
    ]);
  }
  if (!aberto) {
    return el('div', { class: 'pr pc' }, [
      el('div', { class: 'pr__palco' }, [el('span', { class: 'pr__raios' }), caixa()]),
      el('div', { class: 'pr__txt' }, [
        el('small', {}, ['Presente do criador']),
        el('b', {}, [CHAMADA[p.tipo]]),
        nota,
        el('button', { class: 'pr__bt', type: 'button', 'data-abrir-presente-criador': mensagem }, ['Abrir presente']),
      ]),
    ]);
  }
  return el('div', { class: 'pr pr--aberto pc' }, [
    el('div', { class: 'pr__palco' }, [el('span', { class: 'pr__raios' }), palcoDoPresente(p, eu)]),
    el('div', { class: 'pr__txt' }, [el('small', {}, ['Presente aberto']), el('b', {}, [nomeDoPresente(p)]), el('span', {}, [ONDE_FICA[p.tipo]]), nota]),
  ]);
}

function caixa(): HTMLElement {
  return el('span', { class: 'pr__caixa', 'aria-hidden': 'true' }, [el('span', { class: 'pr__corpo' }), el('span', { class: 'pr__tampa' }), el('span', { class: 'pr__fita' }), el('span', { class: 'pr__laco' })]);
}

function palcoDoPresente(p: PresenteDoCriador, eu: Eu): HTMLElement {
  if (p.tipo === 'moedas') return moedaGrande(96);
  if (p.tipo === 'insignia') {
    const ins = INSIGNIA_POR_ID.get(p.id);
    return ins === undefined ? el('span') : medalha(ins, 104);
  }
  const item = COSMETICO_POR_ID.get(p.id);
  return item === undefined ? el('span') : el('span', { class: 'pc__item' }, [amostra(item, eu, 'xl')]);
}
