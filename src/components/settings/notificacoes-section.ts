import { doc, getDoc } from 'firebase/firestore';
import { setDoc } from '../../lib/escrita';

import { el } from '../../lib/dom';
import { PACOTE_IDS, PACOTES, ajustesDosSons, mudarAjustesDosSons, tocarSomDoLoft } from '../../lib/sons-do-loft';
import { auth, db } from '../../lib/firebase';
import { avisosLigados, mudarAvisos, recebeAvisos } from '../../lib/avisos';
import { loftDesktop } from '../../lib/desktop';
import { cantoDoAviso, mostrarAvisoDeInsignia, mudarCantoDoAviso } from '../insignias/insignias-ui';
import type { CantoDoAviso } from '../insignias/insignias-ui';
import { POR_ID } from '../../lib/insignias';

/**
 * CONFIGURAÇÕES → NOTIFICAÇÕES (0.4.0): liga e desliga os avisos de mensagem
 * neste aparelho. Muda na hora, sem botão de salvar.
 */
export function renderNotificacoesSection(): HTMLElement[] {
  const pode = recebeAvisos();
  const ligado = (): boolean => pode && avisosLigados();

  const caixa = el('span', { class: 'aparencia-aba__caixa', 'aria-hidden': 'true' }, [ligado() ? '✓' : '']);
  const botao = el(
    'button',
    { class: 'settings__font aparencia-aba', type: 'button', role: 'switch', 'aria-checked': String(ligado()) },
    [caixa, 'Avisar quando chegar mensagem'],
  );
  botao.disabled = !pode;
  botao.addEventListener('click', () => {
    mudarAvisos(!avisosLigados());
    botao.setAttribute('aria-checked', String(ligado()));
    caixa.textContent = ligado() ? '✓' : '';
  });

  const ajuda = pode
    ? 'Nos servidores e no privado, mesmo com o Loftchat fechado. A conversa que você está olhando não avisa.'
    : 'Aqui no navegador não tem aviso. Use o programa no PC ou o app no celular.';

  // 0.12.0: onde aparece o aviso de insígnia nova (no celular é sempre embaixo, acima da caixa de mensagem).
  const CANTOS: Array<[CantoDoAviso, string]> = [
    ['inf-dir', 'Inferior direito'],
    ['inf-esq', 'Inferior esquerdo'],
    ['sup-dir', 'Superior direito'],
    ['sup-esq', 'Superior esquerdo'],
  ];
  const cantos = CANTOS.map(([canto, rotulo]) => {
    const b = el('button', { class: 'settings__font aparencia-aba', type: 'button', role: 'radio', 'aria-checked': String(cantoDoAviso() === canto) }, [
      el('span', { class: 'aparencia-aba__caixa', 'aria-hidden': 'true' }, [cantoDoAviso() === canto ? '✓' : '']),
      rotulo,
    ]);
    b.addEventListener('click', () => {
      mudarCantoDoAviso(canto);
      for (const x of cantos) {
        const on = x === b;
        x.setAttribute('aria-checked', String(on));
        x.querySelector('.aparencia-aba__caixa')!.textContent = on ? '✓' : '';
      }
    });
    return b;
  });
  const exemplo = el('button', { class: 'settings__font aparencia-aba', type: 'button' }, ['Ver como fica']);
  exemplo.addEventListener('click', () => {
    const ins = POR_ID.get('tagarela3');
    if (ins !== undefined) mostrarAvisoDeInsignia(ins);
  });

  /*
   * 0.16.0: avisos da CONTA (valem em todo aparelho; o carteiro lê de
   * silencios/{uid}): foguinho perto de apagar e aniversário dos amigos.
   */
  const daConta = (campo: 'avisoFoguinho' | 'avisoAniversario' | 'avisoPromocao' | 'avisoLancamento', rotulo: string): HTMLElement => {
    const caixinha = el('span', { class: 'aparencia-aba__caixa', 'aria-hidden': 'true' }, ['✓']);
    const b = el('button', { class: 'settings__font aparencia-aba', type: 'button', role: 'switch', 'aria-checked': 'true' }, [caixinha, rotulo]);
    const uid = auth.currentUser?.uid;
    if (uid !== undefined) {
      void getDoc(doc(db, 'silencios', uid)).then((s) => {
        const ligado = s.get(campo) !== false;
        b.setAttribute('aria-checked', String(ligado));
        caixinha.textContent = ligado ? '✓' : '';
      }, () => undefined);
    }
    b.addEventListener('click', () => {
      if (uid === undefined) return;
      const ligar = b.getAttribute('aria-checked') !== 'true';
      b.setAttribute('aria-checked', String(ligar));
      caixinha.textContent = ligar ? '✓' : '';
      void setDoc(doc(db, 'silencios', uid), { [campo]: ligar }, { merge: true }).catch(() => undefined);
    });
    return b;
  };

  /* 0.17.5 SONS DO LOFT: o pacote e quando tocar (neste aparelho). */
  const pacotes = el('div', { class: 'voz__filtro', role: 'radiogroup', 'aria-label': 'Pacote de sons' });
  const desenharPacotes = (): void => {
    const atual = ajustesDosSons().pacote;
    pacotes.replaceChildren(
      ...PACOTE_IDS.map((p) => {
        const b = el('button', { class: 'settings__font aparencia-aba', type: 'button', role: 'radio', 'aria-checked': String(p === atual) }, [
          el('span', { class: 'aparencia-aba__caixa', 'aria-hidden': 'true' }, [p === atual ? '✓' : '']),
          PACOTES[p],
        ]);
        b.addEventListener('click', () => {
          mudarAjustesDosSons({ pacote: p });
          tocarSomDoLoft('mensagem', p);
          desenharPacotes();
        });
        return b;
      }),
    );
  };
  desenharPacotes();
  const ouvir = el('button', { class: 'settings__font aparencia-aba', type: 'button' }, ['▶ Ouvir o toque de ligação']);
  ouvir.addEventListener('click', () => tocarSomDoLoft('ligacao'));
  const doAparelho = (campo: 'entrouSaiu' | 'mensagem', rotulo: string): HTMLElement => {
    const ligado = (): boolean => ajustesDosSons()[campo];
    const caixinha = el('span', { class: 'aparencia-aba__caixa', 'aria-hidden': 'true' }, [ligado() ? '✓' : '']);
    const b = el('button', { class: 'settings__font aparencia-aba', type: 'button', role: 'switch', 'aria-checked': String(ligado()) }, [caixinha, rotulo]);
    b.addEventListener('click', () => {
      mudarAjustesDosSons({ [campo]: !ligado() });
      b.setAttribute('aria-checked', String(ligado()));
      caixinha.textContent = ligado() ? '✓' : '';
    });
    return b;
  };

  return [
    el('h2', { class: 'settings__title' }, ['Notificações']),
    el('p', { class: 'settings__help' }, ['Vale neste aparelho.']),
    el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Mensagens novas']),
      el('div', { class: 'voz__filtro' }, [botao, el('p', { class: 'settings__help' }, [ajuda])]),
    ]),
    el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Insígnia nova']),
      el('div', { class: 'voz__filtro', role: 'radiogroup', 'aria-label': 'Canto do aviso de insígnia nova' }, [
        ...cantos,
        exemplo,
        el('p', { class: 'settings__help' }, ['Em que canto da tela aparece o aviso quando você ganha uma insígnia. No celular ele fica embaixo, acima da caixa de mensagem.']),
      ]),
    ]),
    el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Sons do Loft']),
      pacotes,
      el('div', { class: 'voz__filtro' }, [
        ouvir,
        doAparelho('entrouSaiu', 'Som quando alguém entra ou sai da chamada'),
        doAparelho('mensagem', 'Som de mensagem nova com o Loft aberto'),
      ]),
      el('p', { class: 'settings__help' }, ['Sons feitos pelo próprio Loft. Vale neste aparelho.']),
    ]),
    el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Amigos']),
      el('div', { class: 'voz__filtro' }, [
        daConta('avisoFoguinho', 'Foguinho perto de apagar (às 20h)'),
        daConta('avisoAniversario', 'Aniversário dos amigos (às 9h)'),
        el('p', { class: 'settings__help' }, ['Vale na sua conta, em todos os aparelhos.']),
      ]),
    ]),
    el('div', { class: 'settings__field' }, [
      el('span', { class: 'settings__label' }, ['Quero jogar']),
      el('div', { class: 'voz__filtro' }, [
        daConta('avisoPromocao', 'Jogo da lista em promoção na Steam'),
        daConta('avisoLancamento', 'Jogo da lista lançando (na véspera e no dia)'),
      ]),
    ]),
    ...(loftDesktop() === null
      ? []
      : [
          el('p', { class: 'settings__help' }, [
            'Fechar a janela deixa o Loftchat no canto da barra de tarefas, para continuar avisando ',
            '(dá para mudar em Janela e bandeja). Para fechar de vez, clique no ícone dele ali e em Sair.',
          ]),
        ]),
  ];
}
