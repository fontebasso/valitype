import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const BASE_URL = 'https://valitype.js.org/'
const SITE_TITLE =
  'valitype: strict, type-safe parsing for JavaScript and TypeScript'
const SITE_DESCRIPTION =
  'Trust your values. valitype parses strings from environment variables, CLI arguments, query parameters and headers into typed values, with strict rules, structured errors and zero dependencies.'

const outDir = process.argv[2] ?? 'docs'

const escape = (text) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

function pageUrl(file) {
  const path = relative(outDir, file).split(sep).join('/')
  return path === 'index.html' ? BASE_URL : BASE_URL + path
}

function postprocess(file) {
  const html = readFileSync(file, 'utf8')
  const url = pageUrl(file)
  const isHome = url === BASE_URL
  const pageTitle = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? 'valitype'
  const title = isHome ? SITE_TITLE : pageTitle
  const description = isHome
    ? SITE_DESCRIPTION
    : `API reference for ${pageTitle.split(' | ')[0]} in valitype, strict and type-safe parsing for JavaScript and TypeScript.`
  const meta = [
    `<link rel="canonical" href="${escape(url)}"/>`,
    `<meta name="description" content="${escape(description)}"/>`,
    '<meta property="og:type" content="website"/>',
    '<meta property="og:site_name" content="valitype"/>',
    `<meta property="og:title" content="${escape(title)}"/>`,
    `<meta property="og:description" content="${escape(description)}"/>`,
    `<meta property="og:url" content="${escape(url)}"/>`,
  ].join('')
  const updated = html
    .replace(/<link rel="canonical"[^>]*>/, '')
    .replace(/<meta name="description"[^>]*>/, '')
    .replace(/<title>[^<]*<\/title>/, `<title>${escape(title)}</title>${meta}`)
  writeFileSync(file, updated)
}

const pages = readdirSync(outDir, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && entry.name.endsWith('.html'))
  .map((entry) => join(entry.parentPath, entry.name))
pages.forEach(postprocess)

const sitemapPath = join(outDir, 'sitemap.xml')
writeFileSync(
  sitemapPath,
  readFileSync(sitemapPath, 'utf8').replace(
    `<loc>${BASE_URL}index.html</loc>`,
    `<loc>${BASE_URL}</loc>`
  )
)

writeFileSync(
  join(outDir, 'robots.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${BASE_URL}sitemap.xml\n`
)

console.log(`postprocessed ${pages.length} pages in ${outDir}`)
