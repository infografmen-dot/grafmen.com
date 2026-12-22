import { defineMiddleware } from 'astro:middleware';

const SKIP_TAGS = new Set([
  'script',
  'style',
  'pre',
  'code',
  'textarea',
  'svg',
  'noscript',
  'template',
  'title',
  'option',
]);

// Słowa 1-3 literowe (polskie i łacińskie) wiązane z następnym wyrazem,
// aby nie zostawały jako wiszące spójniki lub krótkie wyrazy na końcu wiersza.
const SHORT_WORD_RE =
  /(?<=^|[\s(\[„"'«\u00A0])([a-zA-ZąćęłńóśźżĄĆĘŁŃÓŚŹŻ]{1,3}) +(?=[a-zA-Z0-9ąćęłńóśźżĄĆĘŁŃÓŚŹŻ„"'«(\[])/g;

// "się" wiążemy z poprzedzającym słowem.
const SIE_RE = / +się(?=$|[\s.,!?;:)\]"'»\u00A0])/g;

function fixTextOrphans(text: string): string {
  if (!text || !text.includes(' ')) return text;
  let result = text.replace(SHORT_WORD_RE, '$1\u00A0');
  result = result.replace(SIE_RE, '\u00A0się');
  return result;
}

function fixHtmlBodyOrphans(html: string): string {
  const bodyMatch = html.match(/<body\b[^>]*>/i);
  if (!bodyMatch || bodyMatch.index === undefined) return html;

  const bodyStart = bodyMatch.index + bodyMatch[0].length;
  const headPart = html.slice(0, bodyStart);
  const bodyPart = html.slice(bodyStart);

  // Dzielimy HTML na tagi/komentarze i węzły tekstowe.
  const tokens = bodyPart.split(/(<!--[\s\S]*?-->|<[^>]+>)/g);
  const skipStack: string[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;

    if (token.startsWith('<!--')) {
      continue;
    }

    if (token.startsWith('<')) {
      const closeMatch = token.match(/^<\/([a-zA-Z0-9-]+)\s*>$/);
      if (closeMatch) {
        const tag = closeMatch[1].toLowerCase();
        if (skipStack.length > 0 && skipStack[skipStack.length - 1] === tag) {
          skipStack.pop();
        }
        continue;
      }

      const openMatch = token.match(/^<([a-zA-Z0-9-]+)(?=[\s/>])/);
      if (openMatch && !token.endsWith('/>')) {
        const tag = openMatch[1].toLowerCase();
        if (SKIP_TAGS.has(tag)) {
          skipStack.push(tag);
        }
      }
      continue;
    }

    if (skipStack.length === 0) {
      tokens[i] = fixTextOrphans(token);
    }
  }

  return headPart + tokens.join('');
}

export const onRequest = defineMiddleware(async (context, next) => {
  const pathname = context.url.pathname;
  if (pathname.startsWith('/keystatic') || pathname.startsWith('/api/')) {
    return next();
  }

  const response = await next();
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) {
    return response;
  }

  const html = await response.text();
  const transformed = fixHtmlBodyOrphans(html);

  const headers = new Headers(response.headers);
  headers.delete('content-length');

  return new Response(transformed, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
});
