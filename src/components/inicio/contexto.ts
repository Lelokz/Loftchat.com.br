import type { TelaDoPrivado } from '../../state/store';
import type { DmThread, UserProfile } from '../../types/models';
import type { Eu } from './comum';

/** 0.19.5 O que as telas do Privado precisam do app (app.ts monta). */
export interface ContextoDoPrivado {
  uid: string;
  eu(): Eu;
  /** Os uids dos amigos (aceitos). */
  amigos(): string[];
  perfil(uid: string): UserProfile | undefined;
  conversas(): DmThread[];
  abrirTela(t: TelaDoPrivado): void;
  abrirDm(uid: string): void;
  ligar(uid: string): void;
  /** Configurações → Sobre (as novidades de cada versão). */
  abrirNovidades(): void;
  /** Os botões do alto no celular (null no PC). */
  chips(): HTMLElement | null;
  /** Conta sem grupo nenhum: o convite "Criar meu primeiro grupo" (senão null). */
  boasVindas(): HTMLElement | null;
}

/** Uma tela montada: o app troca e avisa quando os dados dele mudam. */
export interface TelaMontada {
  element: HTMLElement;
  atualizar(): void;
  parar(): void;
}
