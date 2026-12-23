export const email = 'contact@luzir.ca';
export const inbox = 'adam@luzir.ca';

export async function handleContact(request, deliver) {
  const fail = (error, status = 400) => Response.json({ error }, { status });
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return fail('Invalid origin.', 403);
  if (Number(request.headers.get('content-length')) > 24000) return fail('Message too long.', 413);

  let data;
  try {
    data = await request.formData();
  } catch {
    return fail('Please submit the contact form again.');
  }
  const read = key => {
    const value = data.get(key);
    return typeof value === 'string' ? value.trim() : '';
  };
  const name = read('name');
  const reply = read('email');
  const message = read('message');
  if (read('website')) return fail('Couldn’t accept this submission.');
  if (!name || name.length > 100 || /[\r\n]/.test(name)) return fail('Please enter your name.');
  if (reply.length > 254 || !/^[^\s@<>;,]+@[^\s@<>;,]+\.[^\s@<>;,]+$/.test(reply)) {
    return fail('Please enter a valid email address.');
  }
  if (!message || message.length > 3000) return fail('Please enter up to 3,000 characters about your project.');
  if (!deliver) return Response.json({ ok: true, preview: true });

  try {
    await deliver({ name, reply, message });
    return Response.json({ ok: true });
  } catch {
    return fail('We couldn’t send your message. Please try again later.', 502);
  }
}
