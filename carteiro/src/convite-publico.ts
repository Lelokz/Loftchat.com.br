/**
 * 0.20 SITE NOVO: a página /convite/CÓDIGO do site mostra o grupo antes de a
 * pessoa ter conta (nome, quem chamou, quantas pessoas e as iniciais de até 4).
 *
 * O site não tem login, e as regras só deixam membro ler o grupo. Então o
 * carteiro lê e devolve SÓ isso: nada de foto, @, e-mail ou id. Quem tem o
 * código já pode entrar no grupo, então ver o nome dele não é segredo novo.
 */
import { firestore, json, lerCampos, raiz } from './index';
import { porGrupo } from './cargos';
import type { Env } from './index';

const CODIGO = /^[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}(?:[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{2})?$/;

async function ler(env: Env, caminho: string): Promise<Record<string, unknown> | null> {
  const r = await firestore(env, `${raiz(env)}/${caminho}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Firestore ${r.status} lendo ${caminho.split('/')[0]}`);
  return lerCampos(((await r.json()) as { fields?: Record<string, unknown> }).fields ?? {});
}

const texto = (v: unknown): string => (typeof v === 'string' ? v : '');

export async function rotaConvitePublico(env: Env, bruto: string): Promise<Response> {
  const codigo = bruto.trim().toUpperCase();
  if (!CODIGO.test(codigo)) return json({ erro: 'codigo' }, 400);
  const convite = await ler(env, `invites/${codigo}`);
  const grupoId = texto(convite?.['groupId']);
  if (convite === null || grupoId === '') return json({ erro: 'sumiu' }, 404);

  const [grupo, membros, quemChamou] = await Promise.all([
    ler(env, `groups/${grupoId}`),
    porGrupo(env, 'memberships', grupoId),
    texto(convite['createdBy']) === '' ? null : ler(env, `users/${texto(convite['createdBy'])}`),
  ]);
  if (grupo === null) return json({ erro: 'sumiu' }, 404);

  const primeiros = membros.slice(0, 4).map((m) => texto(m.d['memberId']));
  const perfis = await Promise.all(primeiros.filter((u) => u !== '').map((u) => ler(env, `users/${u}`)));
  return json(
    {
      grupo: texto(grupo['name']) || texto(convite['groupName']) || 'um servidor',
      iniciais: texto(grupo['initials']),
      chamou: texto(quemChamou?.['displayName']),
      pessoas: membros.length,
      rostos: perfis.map((p) => texto(p?.['initials'])).filter((i) => i !== ''),
    },
    200,
  );
}
