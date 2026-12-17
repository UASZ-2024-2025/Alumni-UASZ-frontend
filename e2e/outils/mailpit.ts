import { APIRequestContext, expect } from '@playwright/test';
import { config } from './config';

/**
 * Lecture des emails capturés par Mailpit (même conteneur que l'environnement de démo), par son API :
 * https://mailpit.axllent.org/docs/api-v1/ . Les appels passent par Caddy (/mailpit/api/v1/...).
 */

interface ResumeMessage {
  ID: string;
  Subject: string;
}

function entetes(): Record<string, string> {
  return { Authorization: `Basic ${Buffer.from(config.identifiantsMailpit).toString('base64')}` };
}

/**
 * Lien de confirmation d'inscription envoyé à `email`. L'email part en asynchrone après l'inscription :
 * expect.poll interroge Mailpit jusqu'à son arrivée (pas d'attente fixe).
 */
export async function lienDeConfirmation(
  request: APIRequestContext,
  email: string,
): Promise<string> {
  let lien = '';
  await expect
    .poll(
      async () => {
        const recherche = await request.get('/mailpit/api/v1/search', {
          headers: entetes(),
          params: { query: `to:"${email}" subject:"confirmez votre adresse"` },
        });
        expect(recherche.ok(), 'API Mailpit joignable').toBeTruthy();
        const { messages } = (await recherche.json()) as { messages: ResumeMessage[] };
        if (messages.length === 0) return '';

        const message = await request.get(`/mailpit/api/v1/message/${messages[0].ID}`, {
          headers: entetes(),
        });
        const { Text } = (await message.json()) as { Text: string };
        // Le lien pointe vers le front : <FRONTEND_URL>/confirmation-email?token=...
        lien = Text.match(/https?:\/\/\S+\/confirmation-email\?token=[\w-]+/)?.[0] ?? '';
        return lien;
      },
      { message: `email de confirmation reçu par ${email}`, timeout: 30_000 },
    )
    .not.toBe('');
  return lien;
}

/** Jeton de confirmation seul (paramètre « token » du lien), pour activer un compte par l'API. */
export async function jetonDeConfirmation(
  request: APIRequestContext,
  email: string,
): Promise<string> {
  const lien = await lienDeConfirmation(request, email);
  return new URL(lien).searchParams.get('token') ?? '';
}
