// Netlify Edge Function: a discussion item or event page served with its own title,
// description, link-preview tags and text, read from the public mirror (see lib/render.js).
// Anything it cannot read is passed through as the plain app, so a mirror hiccup costs a
// crawler a page's text and never costs a student the page.
import {
  SITE, routeOf, itemUrl, syllabusUrl, renderItem, renderEvent, inject,
} from './lib/render.js';

async function json(url) {
  const res = await fetch(url);
  return res.ok ? res.json() : null;
}

export default async function prerender(request, context) {
  const url = new URL(request.url);
  const route = routeOf(url.pathname);
  const response = await context.next();
  if (!route || !(response.headers.get('content-type') || '').includes('text/html')) return response;
  const shell = await response.text();
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  let html = shell;
  try {
    let page = null;
    if (route.kind === 'item') {
      const record = await json(itemUrl(route));
      if (record) page = renderItem(record, route);
    } else {
      const record = await json(syllabusUrl(route));
      if (record) page = renderEvent(record, route);
    }
    if (page) html = inject(shell, { ...page, url: `${SITE}${url.pathname}` });
  } catch (error) {
    console.log(`prerender ${url.pathname}: ${error.message}`);
  }
  return new Response(html, { status: response.status, headers });
}

export const config = {
  path: ['/primary/discuss/*', '/nife/discuss/*', '/t44c/discuss/*', '/t54a/discuss/*', '/th73a/discuss/*'],
};
