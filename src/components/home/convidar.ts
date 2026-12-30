import './convidar.css';

import { el } from '../../lib/dom';
import { linkDoConvite, meusConvites } from '../../lib/convites';
import type { MeusConvites } from '../../lib/convites';
import { showToast } from '../toast/toast';

/**
 * 1.0 AMIGOS → CONVIDAR: o link pessoal "Fulano te chamou pro Loft", quantos
 * convites restam (5 grátis; mais na Loja) e quem já entrou por ele. Quem
 * convida ganha Loft Coins quando o amigo usa o Loft em 3 dias diferentes.
 */
export function renderConvidar(abrirLoja: () => void): HTMLElement {
  const caixa = el('div', { class: 'cv', 'aria-busy': 'true' }, [el('p', { class: 'friends__empty' }, ['Carregando o seu convite…'])]);

  const desenhar = (m: MeusConvites): void => {
    caixa.removeAttribute('aria-busy');
    const link = linkDoConvite(m.codigo);
    const restam = m.limite === null ? null : Math.max(0, m.limite - m.usados);
    const campo = el('input', { class: 'cv__link', type: 'text', readonly: '', value: link, 'aria-label': 'Seu link de convite' }) as HTMLInputElement;
    campo.addEventListener('focus', () => campo.select());
    const copiar = el('button', { class: 'cv__copiar', type: 'button' }, ['Copiar link']);
    copiar.addEventListener('click', () => {
      void navigator.clipboard
        .writeText(link)
        .then(() => {
          copiar.textContent = 'Copiado!';
          window.setTimeout(() => (copiar.textContent = 'Copiar link'), 2000);
        })
        .catch(() => {
          campo.select();
          showToast('Não deu para copiar: segure o link e copie.');
        });
    });

    const total = m.limite ?? 0;
    const bolinhas =
      m.limite !== null && total <= 15
        ? el(
            'div',
            { class: 'cv__bolinhas', 'aria-hidden': 'true' },
            Array.from({ length: total }, (_, i) => el('i', { class: i < m.usados ? 'is-usado' : '' })),
          )
        : false;
    const contagem =
      restam === null
        ? 'Convites sem limite (você é o criador do Loft).'
        : restam === 0
          ? `Seus ${total} convites já foram usados.`
          : `Restam ${restam} de ${total} convites.`;

    const mais = el('button', { class: `cv__mais${restam === 0 ? ' is-destaque' : ''}`, type: 'button' }, ['Mais convites na Loja']);
    mais.addEventListener('click', abrirLoja);

    const convidados =
      m.convidados.length === 0
        ? el('p', { class: 'friends__empty' }, ['Ninguém entrou pelo seu convite ainda.'])
        : el(
            'ul',
            { class: 'cv__lista' },
            m.convidados.map((c) =>
              el('li', { class: 'cv__pessoa' }, [
                el('span', { class: 'cv__av', 'aria-hidden': 'true' }, [c.iniciais || c.nome.slice(0, 2).toUpperCase()]),
                el('b', {}, [c.nome]),
                el(
                  'span',
                  { class: `cv__status${c.pago ? ' is-pago' : ''}` },
                  [c.pago ? `+${m.premio} Loft Coins` : `Usou ${c.dias} de ${m.diasParaOPremio} dias`],
                ),
              ]),
            ),
          );

    caixa.replaceChildren(
      el('section', { class: 'cv__cartao' }, [
        el('h3', { class: 'cv__titulo' }, ['Chame alguém pro Loft']),
        el('p', { class: 'cv__texto' }, [
          'Mande o seu link. Quem criar a conta com ele entra como seu convidado e já pode te adicionar.',
        ]),
        el('div', { class: 'cv__linha' }, [campo, copiar]),
        el('p', { class: 'cv__codigo' }, ['Código: ', el('b', {}, [m.codigo]), ' (para digitar no cadastro, se baixar o Loft antes)']),
        el('div', { class: 'cv__conta' }, [bolinhas, el('span', {}, [contagem])]),
        m.limite !== null && mais,
      ]),
      el('section', { class: 'cv__premio' }, [
        el('b', {}, [`Ganhe ${m.premio} Loft Coins por amigo`]),
        el('span', {}, [`Quando ele usar o Loft em ${m.diasParaOPremio} dias diferentes, as moedas caem pra você.`]),
      ]),
      el('h3', { class: 'friends__section-title cv__subtitulo' }, [`Quem entrou pelo seu convite · ${m.convidados.length}`]),
      convidados,
    );
  };

  void meusConvites()
    .then(desenhar)
    .catch((e: unknown) => {
      caixa.removeAttribute('aria-busy');
      caixa.replaceChildren(el('p', { class: 'settings__error', role: 'alert' }, [e instanceof Error ? e.message : 'Não deu para abrir o convite agora.']));
    });
  return caixa;
}
