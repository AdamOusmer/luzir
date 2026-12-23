import { handleContact } from './contact.js';

export const prerender = false;
export const POST = ({ request }) => handleContact(request);
