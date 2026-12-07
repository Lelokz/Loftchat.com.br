import './invite-screen.css';

import { el, iconEl } from '../../lib/dom';
import { firestoreErrorMessage } from '../../lib/firestore-errors';
import { logoIcon } from '../../lib/icons';
import { quantosOnline } from '../servidor/capa';
import { cartaoDoServidor } from '../servidor/entrada';

export interface CaraDoConvite {
  id: string;
  chamou: string;
  descricao: string;
  cor: string;
  foto: string;
  banner: string;
  online: number;
  pessoas: number;
}

export interface InviteScreenProps {
  /** Nome do grupo do convite; `null` quando o código não existe. */
  groupName: string | null;
  /** Já sou membro — muda o texto de "entrar" para "abrir". */
  alreadyMember: boolean;
  /** 1.0: a cara do servidor (o carteiro conta; sem ela fica só o nome). */
  cara?: CaraDoConvite | null;
  onAccept: () => Promise<void>;
  onDecline: () => void;
}

/** Tela de "/convite/CODIGO" para quem já está autenticado. */
export function renderInviteScreen(props: InviteScreenProps): HTMLElement {
  const { groupName, alreadyMember, onAccept, onDecline } = props;

  const errorBox = el('p', { class: 'invite__error', role: 'alert' });
  errorBox.hidden = true;

  const declineButton = el('button', { class: 'invite__decline', type: 'button' }, [
    groupName === null ? 'Voltar' : 'Agora não',
  ]);
  declineButton.addEventListener('click', onDecline);

  // Convite inválido: sem botão de aceitar, só o caminho de volta.
  if (groupName === null) {
    return el('section', { class: 'invite' }, [
      el('div', { class: 'invite__mark' }, [iconEl(logoIcon(24))]),
      el('h1', { class: 'invite__title' }, ['Convite inválido']),
      el('p', { class: 'invite__text' }, [
        'Este link não corresponde a nenhum servidor. Ele pode ter sido digitado errado ou o convite foi removido.',
      ]),
      el('div', { class: 'invite__actions' }, [declineButton]),
    ]);
  }

  declineButton.className = 'servidor__botao';
  errorBox.classList.add('servidor__erro');
  const cara = props.cara ?? null;
  const acceptLabel = alreadyMember ? 'Abrir o servidor' : 'Entrar no servidor';
  const acceptButton = el('button', { class: 'servidor__botao servidor__botao--forte', type: 'button' }, [acceptLabel]);

  acceptButton.addEventListener('click', () => {
    errorBox.hidden = true;
    acceptButton.disabled = true;
    declineButton.disabled = true;
    acceptButton.textContent = 'Entrando…';

    void onAccept()
      .catch((error: unknown) => {
        // Erro visível na tela; o console é complemento, não o único sinal.
        console.error('Não foi possível entrar no servidor.', error);
        errorBox.textContent = firestoreErrorMessage(error, 'Não foi possível entrar no servidor.');
        errorBox.hidden = false;
      })
      .finally(() => {
        acceptButton.disabled = false;
        declineButton.disabled = false;
        acceptButton.textContent = acceptLabel;
      });
  });

  /*
   * O nome do grupo vem CONGELADO no convite (as regras só deixam membros lerem
   * o documento do grupo, e quem está aqui ainda não é membro). 1.0: o
   * carteiro conta o nome de hoje e a cara dele; sem carteiro, vale o congelado.
   */
  return cartaoDoServidor(
    { id: cara?.id ?? groupName, name: groupName, photo: cara?.foto, accentId: cara?.cor },
    cara?.banner,
    [
      el('div', { class: 'servidor__nome' }, [
        el('p', {}, [alreadyMember ? 'Você já faz parte de' : cara === null || cara.chamou === '' ? 'Você foi convidado para' : `${cara.chamou} te convidou para`]),
        el('h1', {}, [groupName]),
        cara !== null && cara.descricao !== '' && el('p', {}, [cara.descricao]),
        cara !== null && el('div', { class: 'servidor__online' }, quantosOnline(cara.online, cara.pessoas)),
      ]),
      errorBox,
      el('div', { class: 'servidor__pe' }, [declineButton, acceptButton]),
    ],
    'Convite para um servidor',
  );
}
