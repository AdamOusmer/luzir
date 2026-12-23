import { email, handleContact, inbox } from '../../src/server/contact.js';

export function onRequestPost({ request, env }) {
  return handleContact(request, async ({ name, reply, message }) => {
    const { CF_ACCOUNT_ID, CF_EMAIL_TOKEN } = env;
    if (!CF_ACCOUNT_ID || !CF_EMAIL_TOKEN) throw new Error('Missing mail credentials');
    const response = await fetch(`https://api.cloudflare.com/client/v4/accounts/${CF_ACCOUNT_ID}/email/sending/send`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${CF_EMAIL_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: { name: 'Luzir Studio', address: email },
        to: inbox,
        reply_to: reply,
        subject: 'Luzir Studio project inquiry',
        text: `${name} <${reply}>\n\n${message}`,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error('Email request failed');
    const { success, result } = await response.json();
    if (!success || !(result?.delivered?.includes(inbox) || result?.queued?.includes(inbox))) {
      throw new Error('Message was not accepted for the studio inbox');
    }
  });
}
