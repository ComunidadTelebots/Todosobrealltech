import { Router } from 'express';
import staticArticles from '../data/staticArticles.js';
import { newsLocales, translationsFor } from '../data/publishedNewsTranslations.js';

const router = Router();

const SITE_URL = process.env.SITE_URL || 'https://noticiasweb3.todosobreall.tech';
const SITE_NAME = process.env.SITE_NAME || 'NW3 - Noticiasweb3';
const PB_HOST = process.env.POCKETBASE_HOST || 'http://localhost:8090';
const DEFAULT_OG_IMAGE = `${SITE_URL}/og-default.png`;

const MONTHS_ES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ISO 8601 for article:published_time, or null when the value is unparseable.
function toIso(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// Human-readable Spanish date. Passes through values that are already prose
// (e.g. PocketBase's "25 de Mayo del 2026") rather than mangling them.
function displayDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return `${d.getDate()} de ${MONTHS_ES[d.getMonth()]} del ${d.getFullYear()}`;
}

function splitParagraphs(text = '') {
  return String(text)
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

// Resolve a PocketBase image field to an absolute URL. File fields store only a
// filename, so build the /api/files URL; values that are already absolute pass
// through unchanged. Returns null when there is no image (caller falls back to
// og-default.png).
function resolveImageUrl(raw, record) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  if (/^https?:/i.test(raw)) {
    try {
      const url = new URL(raw);
      if (url.protocol !== 'https:' || url.username || url.password) return null;
      const host = url.hostname;
      if (!host.includes('.') || /^\d+\.\d+\.\d+\.\d+$/.test(host)
        || host.endsWith('.local') || host.endsWith('.internal')) return null;
      return url.href;
    } catch { return null; }
  }
  if (!/^[\w.-]+\.(png|jpe?g|gif|webp|avif)$/i.test(raw)
    || !/^[a-z0-9_]+$/i.test(record.collectionId || '')
    || !/^[a-z0-9]+$/i.test(record.id || '')) return null;
  // This is the existing public PocketBase proxy used by NoticiasWeb3.
  return `https://todosobreall.tech/hcgi/platform/api/files/${record.collectionId}/${record.id}/${encodeURIComponent(raw)}`;
}

async function findArticle(slug) {
  // 1. PocketBase (dynamic articles). Read is public, same as the RSS/view routes.
  try {
    const url = `${PB_HOST}/api/collections/nw3_noticias/records`
      + `?filter=${encodeURIComponent(`slug="${slug}" && oculto=false`)}&perPage=1`;
    const pbRes = await fetch(url);
    if (pbRes.ok) {
      const data = await pbRes.json();
      const r = data.items?.[0];
      if (r) {
        return {
          slug: r.slug,
          title: r.titulo || '',
          category: r.categoria || '',
          displayDate: r.fecha || displayDate(r.created),
          publishedIso: toIso(r.published_at || r.created),
          author: r.autor || '',
          editor: r.editor || '',
          summary: r.resumen || '',
          bodyParas: splitParagraphs(r.contenido),
          description: (r.contenido || '').replace(/\s+/g, ' ').trim().slice(0, 200),
          image: resolveImageUrl(r.imagen || r.image || r.cover, r),
          source: r.fuente_url ? { url: r.fuente_url, label: r.fuente_label || r.fuente_url } : null,
        };
      }
    }
  } catch {
    // PocketBase unreachable — fall through to static articles.
  }

  // 2. Static articles (staticArticles.js mirror).
  const a = staticArticles.find((art) => art.slug === slug);
  if (a) {
    return {
      slug: a.slug,
      title: a.title || '',
      category: a.category || '',
      displayDate: displayDate(a.date),
      publishedIso: /^\d{4}-\d{2}-\d{2}T/.test(a.date || '') ? toIso(a.date) : null,
      author: a.author || '',
      editor: a.editor || '',
      summary: a.summary || '',
      bodyParas: splitParagraphs(a.description),
      description: (a.description || '').slice(0, 200),
      image: null,
      source: null,
    };
  }

  return null;
}

// Up to `limit` other articles in the same category, for the related section.
// Tries PocketBase first (same source as findArticle), then falls back to the
// static mirror. Returns [{ slug, title }].
async function findRelated(category, excludeSlug, limit = 3) {
  if (!category) return [];

  // 1. PocketBase.
  try {
    const filter = `categoria="${category}" && slug!="${excludeSlug}" && oculto=false`;
    const url = `${PB_HOST}/api/collections/nw3_noticias/records`
      + `?filter=${encodeURIComponent(filter)}&perPage=${limit}&sort=-created&fields=slug,titulo`;
    const pbRes = await fetch(url);
    if (pbRes.ok) {
      const data = await pbRes.json();
      const items = (data.items || [])
        .map((r) => ({ slug: r.slug, title: r.titulo }))
        .filter((r) => r.slug);
      if (items.length) return items;
    }
  } catch {
    // PocketBase unreachable — fall through to static articles.
  }

  // 2. Static articles (staticArticles.js mirror).
  return staticArticles
    .filter((a) => a.category === category && a.slug !== excludeSlug)
    .slice(0, limit)
    .map((a) => ({ slug: a.slug, title: a.title || '' }));
}

const SECTION_SIZE = 3;

// Generic <h2> labels for the body sections. The opening section is always
// "Contexto" and the closing one "Conclusión"; middle sections cycle through a
// generic pool and, for long articles, fall back to the article category.
const MIDDLE_SECTION_TITLES = ['Detalles', 'Análisis', 'Claves'];

function sectionTitle(index, total, category) {
  if (index === 0) return 'Contexto';
  if (index === total - 1) return 'Conclusión';
  const pos = index - 1;
  if (pos < MIDDLE_SECTION_TITLES.length) return MIDDLE_SECTION_TITLES[pos];
  return category ? `Más sobre ${category}` : 'Más detalles';
}

// Group paragraphs into sections of 3–4 and prepend an <h2> to each so Telegram's
// Instant View can build a table of contents (it derives the TOC from headings).
// A trailing group of 4 is kept whole instead of split into 3+1, avoiding a
// one-paragraph "Conclusión". Articles short enough to be a single section are
// left as plain paragraphs.
function renderBody(paras, category) {
  const chunks = [];
  for (let i = 0; i < paras.length; ) {
    const remaining = paras.length - i;
    const size = remaining === 4 ? 4 : Math.min(SECTION_SIZE, remaining);
    chunks.push(paras.slice(i, i + size));
    i += size;
  }

  if (chunks.length < 2) {
    return paras.map((p) => `      <p>${escapeHtml(p)}</p>`).join('\n');
  }

  return chunks
    .map((chunk, index) => {
      const heading = `      <h2>${escapeHtml(sectionTitle(index, chunks.length, category))}</h2>`;
      const body = chunk.map((p) => `      <p>${escapeHtml(p)}</p>`).join('\n');
      return `${heading}\n${body}`;
    })
    .join('\n');
}

// Link only dedicated tag lines, not social handles, inline # signs or code.
const TAG = String.raw`#[\p{L}\p{N}_][\p{L}\p{M}\p{N}_]{0,47}`;
const TAG_LINE = new RegExp(`^${TAG}(?:[ \t]+${TAG})*$`, 'u');

function splitEditorialTags(paras) {
  const body = [...paras];
  const lines = [];
  while (body.length > 1 && TAG_LINE.test(body.at(-1))) lines.unshift(body.pop());
  const tags = [...new Set(lines.flatMap(line => line.split(/\s+/)).map(t => t.slice(1)))];
  return { body, tags: tags.slice(0, 20) };
}

function renderTagLinks(tags) {
  if (!tags.length) return '';
  return '<p class="article-tags">' + tags.map(tag =>
    `<a href="${escapeHtml(`${SITE_URL}/noticias?tag=${encodeURIComponent(tag)}`)}">#${escapeHtml(tag)}</a>`
  ).join(' ') + '</p>';
}

function renderArticleHtml(article, related = [], lang = 'es', translations = {}) {
  const ui = newsLocales[lang];
  const baseUrl = `${SITE_URL}/noticias/${encodeURIComponent(article.slug)}`;
  const linkFor = code => code === 'es' ? baseUrl : `${SITE_URL}/${code}/noticias/${encodeURIComponent(article.slug)}`;
  const webUrl = linkFor(lang);
  const variants = Object.keys(translations);
  const offered = ['es', ...variants];
  const hreflang = variants.length ? offered.map(code =>
    `<link rel="alternate" hreflang="${code}" href="${escapeHtml(linkFor(code))}" />`
  ).join('') + `<link rel="alternate" hreflang="x-default" href="${escapeHtml(baseUrl)}" />` : '';
  const languageLinks = variants.length ? `<p class="article-languages"><b>${ui.languages}:</b> ${offered.map(code =>
    code === lang ? `<strong>${newsLocales[code].name}</strong>`
      : `<a lang="${code}" hreflang="${code}" href="${escapeHtml(linkFor(code))}">${newsLocales[code].name}</a>`
  ).join(' · ')}</p>` : '';
  const image = article.image || DEFAULT_OG_IMAGE;
  const title = escapeHtml(article.title);
  const description = escapeHtml(article.summary || article.description || article.title);
  const authorMeta = article.author ? `<meta name="author" content="${escapeHtml(article.author)}" />` : '';
  const review = article.editor ? `<p class="editor">${ui.editor}: ${escapeHtml(article.editor)}</p>` : '';
  const summaryHtml = article.summary && article.bodyParas.length && !article.bodyParas.includes(article.summary)
    ? `<p class="summary">${escapeHtml(article.summary)}</p>` : '';
  const { body, tags } = splitEditorialTags(article.bodyParas);

  const metaCategory = article.category
    ? `<meta property="article:section" content="${escapeHtml(article.category)}" />`
    : '';
  const metaPublished = article.publishedIso
    ? `<meta property="article:published_time" content="${article.publishedIso}" />`
    : '';

  const figureHtml = article.image
    ? `\n      <figure>\n        <img src="${escapeHtml(article.image)}" alt="${title}" />\n      </figure>`
    : '';

  const bodyHtml = body.length
    ? (lang === 'es' ? renderBody(body, article.category) : body.map(p => `<p>${escapeHtml(p)}</p>`).join('\n'))
    : `      <p>${description}</p>`;

  const sourceHtml = article.source
    ? `\n      <p class="source">${ui.source}: <a href="${escapeHtml(article.source.url)}" rel="noopener noreferrer">${escapeHtml(article.source.label)}</a></p>`
    : '';

  const relatedHtml = related.length
    ? `\n      <section class="related">\n        <h2>${ui.related}</h2>\n        <ul>\n`
      + related
        .map((r) => `          <li><a href="${escapeHtml(`${SITE_URL}/noticias/${encodeURIComponent(r.slug)}`)}">${escapeHtml(r.title)}</a></li>`)
        .join('\n')
      + `\n        </ul>\n      </section>`
    : '';

  return `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${title} — ${escapeHtml(SITE_NAME)}</title>
    <meta name="description" content="${description}" />
    ${authorMeta}
    <link rel="canonical" href="${escapeHtml(webUrl)}" />
    ${hreflang}

    <meta property="og:type" content="article" />
    <meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />
    <meta property="og:title" content="${title}" />
    <meta property="og:description" content="${description}" />
    <meta property="og:url" content="${escapeHtml(webUrl)}" />
    <meta property="og:image" content="${escapeHtml(image)}" />
    <meta property="og:locale" content="${ui.locale}" />
    ${metaPublished}
    ${metaCategory}

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${title}" />
    <meta name="twitter:description" content="${description}" />
    <meta name="twitter:image" content="${escapeHtml(image)}" />
    <meta name="telegram:channel" content="@TodoSobreAllTech" />

    <style>
      body { font-family: -apple-system, system-ui, "PT Sans", Arial, sans-serif; line-height: 1.6; color: #222; max-width: 720px; margin: 0 auto; padding: 24px 16px; }
      h1 { font-size: 1.6rem; line-height: 1.25; margin: 0 0 8px; }
      h2 { font-size: 1.25rem; line-height: 1.3; margin: 28px 0 12px; }
      figure { margin: 0 0 20px; }
      figure img { max-width: 100%; height: auto; display: block; }
      p { margin: 0 0 16px; }
      .source { color: #555; font-size: 0.9rem; }
      .related { margin-top: 28px; padding-top: 16px; border-top: 1px solid #ddd; }
      .related h2 { font-size: 1.1rem; margin: 0 0 12px; }
      .related ul { margin: 0; padding-left: 20px; }
      .related li { margin: 0 0 6px; }
      .original { margin-top: 28px; padding-top: 16px; border-top: 1px solid #ddd; }
      a { color: #1982d1; }
    </style>
  </head>
  <body>
    <article>
      <h1>${title}</h1>${figureHtml}${summaryHtml}
${bodyHtml}${sourceHtml}${review}${renderTagLinks(tags)}
      <p class="original"><a href="${escapeHtml(baseUrl)}">${lang === 'es' ? `Leer en ${escapeHtml(SITE_NAME)}` : ui.back} →</a></p>${languageLinks}${relatedHtml}
    </article>
  </body>
</html>`;
}

function renderNotFoundHtml(slug) {
  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Noticia no encontrada — ${escapeHtml(SITE_NAME)}</title>
    <meta name="robots" content="noindex" />
  </head>
  <body>
    <article>
      <h1>Noticia no encontrada</h1>
      <p>No existe ninguna noticia con el identificador <code>${escapeHtml(slug)}</code>.</p>
      <p><a href="${escapeHtml(`${SITE_URL}/noticias`)}">Volver a noticias →</a></p>
    </article>
  </body>
</html>`;
}

router.get('/:slug', async (req, res) => {
  const { slug } = req.params;
  try {
    const article = await findArticle(slug);
    res.set('Content-Type', 'text/html; charset=utf-8');

    if (!article) {
      res.set('Cache-Control', 'public, max-age=60');
      return res.status(404).send(renderNotFoundHtml(slug));
    }

    const baseUrl = `${SITE_URL}/noticias/${encodeURIComponent(slug)}`;
    const lang = req.query.lang ?? 'es';
    const translations = translationsFor(article.slug);
    if (typeof lang !== 'string' || !Object.hasOwn(newsLocales, lang)
      || (lang !== 'es' && !Object.hasOwn(translations, lang))) {
      res.set('Cache-Control', 'no-store');
      return res.redirect(302, baseUrl);
    }
    const localized = lang === 'es' ? article : {
      ...article, ...translations[lang], summary: '', description: translations[lang].bodyParas[0],
    };
    const related = lang === 'es' ? await findRelated(article.category, article.slug) : [];
    res.set('Content-Language', lang);
    res.set('Cache-Control', 'public, max-age=300');
    return res.send(renderArticleHtml(localized, related, lang, translations));
  } catch {
    res.set('Content-Type', 'text/html; charset=utf-8');
    return res.status(500).send(renderNotFoundHtml(slug));
  }
});

export default router;
