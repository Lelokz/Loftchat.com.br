import { expect, test } from '@playwright/test';

import { diaDeHoje, diariasDe, docDoDia } from '../src/lib/missoes';
import { CARTEIRO, comoDono, ligarCarteiroLocal, lerComoDono } from './carteiro-local';

/**
 * 0.20 BUG DAS MISSÕES DE CALL (achado pelo Léo): ligou 7 vezes no privado, 3
 * atendidas de ~2 min, e NADA contou em "Ligue 2 vezes no privado", "20 min com
 * a câmera" nem "1 h 30 em call".
 *
 * - Ligação atendida nem chegava ao carteiro (só a perdida avisava, e a
 *   perdida não conta): agora conta no `chamada-parou` "atendida", para quem LIGOU.
 * - Câmera e tela só iam para as insígnias, nunca para as missões.
 * (A batida de voz passou de 5 em 5 para 1 em 1 minuto no app: call curta contava 0.)
 */

const PROJETO = 'loft-3d6c0f';
let desligar: (() => void) | undefined;
test.describe.configure({ mode: 'serial' });
test.skip(process.env['FIRESTORE_EMULATOR_HOST'] === undefined, 'só no emulador');

test.beforeAll(async () => {
  test.setTimeout(90_000);
  desligar = await ligarCarteiroLocal();
});
test.afterAll(() => desligar?.());

/** No emulador o carteiro não confere a assinatura: dá para falar como qualquer uid. */
function token(uid: string): string {
  const b64 = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString('base64url');
  const agora = Math.floor(Date.now() / 1000);
  return `${b64({ alg: 'none' })}.${b64({ aud: PROJETO, iss: `https://securetoken.google.com/${PROJETO}`, sub: uid, iat: agora, exp: agora + 3600 })}.x`;
}

/** Um uid cujas missões de HOJE têm este contador. */
function uidCom(conta: string, prefixo: string): string {
  const dia = diaDeHoje();
  for (let i = 0; i < 5000; i += 1) {
    const uid = `${prefixo}${Date.now().toString(36)}${i}`;
    if (diariasDe(uid, dia).some((m) => m.conta === conta)) return uid;
  }
  throw new Error(`nenhum uid com ${conta}`);
}

async function contador(caminho: string, campo: string): Promise<number> {
  const d = await lerComoDono(caminho);
  const n = (d?.['n'] as { mapValue?: { fields?: Record<string, { integerValue?: string; doubleValue?: number }> } } | undefined)?.mapValue?.fields?.[campo];
  return Number(n?.integerValue ?? n?.doubleValue ?? 0);
}

async function avisar(uid: string, corpo: unknown): Promise<number> {
  const r = await fetch(`${CARTEIRO}/avisar`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token(uid)}`, 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
  return r.status;
}

test('ligação ATENDIDA conta para quem ligou (missão e insígnia), uma vez só; perdida não conta', async () => {
  const quemLiga = uidCom('ligacoes', 'lig');
  const amigo = `ami${Date.now().toString(36)}`;
  const par = quemLiga < amigo ? `${quemLiga}_${amigo}` : `${amigo}_${quemLiga}`;
  const missao = `missoes/${docDoDia(quemLiga, diaDeHoje())}`;

  await comoDono(`chamadas/${par}`, { par, de: quemLiga, para: amigo, comCamera: false, estado: 'atendida', criadaEm: new Date().toISOString() });
  // Quem atende é que avisa (é quem muda o estado para "atendida").
  expect(await avisar(amigo, { tipo: 'chamada-parou', id: par })).toBe(202);
  await expect.poll(() => contador(missao, 'ligacoes'), { timeout: 15_000 }).toBe(1);
  await expect.poll(() => contador(`insignias/${quemLiga}`, 'ligacoes'), { timeout: 15_000 }).toBe(1);
  // Quem atendeu não ganha a "ligue".
  expect(await contador(`insignias/${amigo}`, 'ligacoes')).toBe(0);

  // O mesmo aviso de novo (os dois aparelhos, a rede repetiu): continua 1.
  expect(await avisar(quemLiga, { tipo: 'chamada-parou', id: par })).toBe(202);
  await new Promise((r) => setTimeout(r, 2500));
  expect(await contador(missao, 'ligacoes')).toBe(1);

  // Ligou de novo e ninguém atendeu: não conta.
  await comoDono(`chamadas/${par}`, { par, de: quemLiga, para: amigo, comCamera: false, estado: 'perdida', criadaEm: new Date().toISOString() });
  expect(await avisar(quemLiga, { tipo: 'chamada-parou', id: par })).toBe(202);
  await new Promise((r) => setTimeout(r, 2500));
  expect(await contador(missao, 'ligacoes')).toBe(1);

  // Ligou de novo e ele atendeu: 2 (a missão "Ligue 2 vezes" anda).
  await comoDono(`chamadas/${par}`, { par, de: quemLiga, para: amigo, comCamera: false, estado: 'atendida', criadaEm: new Date(Date.now() + 1000).toISOString() });
  expect(await avisar(amigo, { tipo: 'chamada-parou', id: par })).toBe(202);
  await expect.poll(() => contador(missao, 'ligacoes'), { timeout: 15_000 }).toBe(2);
});

test('minutos de câmera chegam à missão "com a câmera ligada numa call"', async () => {
  const uid = uidCom('minutosCamera', 'cam');
  const canal = `pv_${uid}_zz`;
  await comoDono(`voiceParticipants/${canal}_${uid}`, {
    channelId: canal,
    groupId: canal,
    uid,
    joinedAt: new Date(Date.now() - 3 * 60_000 - 5000).toISOString(),
    camera: true,
    sharingScreen: false,
  });
  const r = await fetch(`${CARTEIRO}/conquistas`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token(uid)}`, 'content-type': 'application/json' },
    body: JSON.stringify({ evento: 'voz' }),
  });
  expect(r.status).toBe(200);
  await expect.poll(() => contador(`missoes/${docDoDia(uid, diaDeHoje())}`, 'minutosCamera'), { timeout: 15_000 }).toBe(3);
  expect(await contador(`insignias/${uid}`, 'minutosCamera')).toBe(3);
});
