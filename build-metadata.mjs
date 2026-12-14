import { readFile, mkdir, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const INDEX_PATH = path.join(ROOT, 'index.html');
const MAIN_JS_PATH = path.join(ROOT, 'main.js');
const SITE_ORIGIN = 'https://tyronemoreno.com';
const DEFAULT_SITE_IMAGE = `${SITE_ORIGIN}/random/logo.webp`;
const DEFAULT_SITE_DESCRIPTION = 'Explore mixed-media artworks by Tyrone Moreno, spanning painting, collage, sculpture and experimental digital work.';
const STORE_DESCRIPTION = 'Shop signed limited-edition art prints, original artworks, apparel and objects by Tyrone Moreno, with certificates of authenticity and worldwide delivery.';

function storeEnabledFromHtml(documentHtml) {
    const value = documentHtml.match(/<html\b[^>]*\bdata-display-store=["']([^"']+)["']/i)?.[1];
    return String(value || 'yes').trim().toLowerCase() === 'yes';
}

const html = await readFile(INDEX_PATH, 'utf8');
const mainJs = await readFile(MAIN_JS_PATH, 'utf8');
const STORE_ENABLED = storeEnabledFromHtml(html);
const NAV_ROUTE_SEO = {"gallery":{"title":"Original Mixed Media Artworks | Tyrone Moreno","heading":"Original mixed-media artworks by Tyrone Moreno","description":"Explore original mixed-media artworks by Tyrone Moreno, including painting, collage, sculpture and works on paper, wood, skateboards and found objects.","index":true},"about":{"title":"About | Tyrone Moreno","heading":"About Tyrone Moreno","description":"Learn about Tyrone Moreno, a mixed-media artist whose practice embraces mistakes, imperfections and the process of creating across physical and digital media.","index":true},"contact":{"title":"Contact | Tyrone Moreno","heading":"Contact Tyrone Moreno","description":"Contact Tyrone Moreno for artwork enquiries, acquisitions and creative collaborations. Use the enquiry form or email the artist directly.","index":true},"notes":{"title":"Notes | Tyrone Moreno","heading":"Notes by Tyrone Moreno","description":"Explore Tyrone Moreno’s notes, sketches and works on paper: a collection of observations, drawings and ideas from his mixed-media practice.","index":true},"digital":{"title":"Digital Work | Tyrone Moreno","heading":"Digital work by Tyrone Moreno","description":"Explore experimental digital work and moving-image pieces by Tyrone Moreno, alongside his broader practice in painting, collage and mixed media.","index":true},"studies":{"title":"Digital Studies | Tyrone Moreno","heading":"Digital studies by Tyrone Moreno","description":"A collection of experimental digital image studies by Tyrone Moreno, exploring visual ideas and composition.","index":true},"play":{"title":"Play | Tyrone Moreno","heading":"Interactive painting by Tyrone Moreno","description":"An interactive painting space on Tyrone Moreno’s website. Experiment with brushes, colour and composition in your browser.","index":false,"canonical":"/"},"exhibitions":{"title":"Exhibitions | Tyrone Moreno","heading":"Exhibitions","description":"Exhibition archive by Tyrone Moreno.","index":false},"press":{"title":"Press | Tyrone Moreno","heading":"Press","description":"Press archive by Tyrone Moreno.","index":false},"time":{"title":"Time | Tyrone Moreno","heading":"Global screen-time accrual","description":"An interactive work exploring the accumulation of human screen time.","index":false}};

function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function decodeHtml(value) {
    return String(value ?? '')
        .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
        .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&amp;/gi, '&');
}

function decodeJsSingleQuoted(value) {
    return decodeHtml(String(value ?? ''))
        .replace(/\\'/g, "'")
        .replace(/\\n/g, '\n')
        .replace(/\\r/g, '\r')
        .replace(/\\t/g, '\t')
        .replace(/\\\\/g, '\\');
}

function plainText(value) {
    return decodeHtml(String(value ?? ''))
        .replace(/<br\s*\/?\s*>/gi, ' ')
        .replace(/<[^>]*>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function trimMetaDescription(value, maxLength = 160) {
    const text = String(value || '').replace(/\s+/g, ' ').trim();
    if (text.length <= maxLength) return text;
    const clipped = text.slice(0, maxLength - 1).replace(/\s+\S*$/, '').trim();
    return `${clipped || text.slice(0, maxLength - 1)}…`;
}

function absoluteUrl(value) {
    try {
        return new URL(value || DEFAULT_SITE_IMAGE, SITE_ORIGIN).href;
    } catch {
        return DEFAULT_SITE_IMAGE;
    }
}

function setMetaTag(documentHtml, attributeName, key, content) {
    const pattern = new RegExp(
        `<meta\\b(?=[^>]*\\b${attributeName}=["']${escapeRegExp(key)}["'])[^>]*>`,
        'i'
    );
    const replacement = `<meta ${attributeName}="${escapeHtml(key)}" content="${escapeHtml(content)}">`;
    return pattern.test(documentHtml)
        ? documentHtml.replace(pattern, replacement)
        : documentHtml.replace('</head>', `${replacement}\n</head>`);
}

function injectRouteMetadata(documentHtml, { title, description, canonical, image, ogType, structuredData }) {
    let output = documentHtml;
    output = output.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title || 'Tyrone Moreno')}</title>`);

    const canonicalTag = `<link rel="canonical" href="${escapeHtml(canonical)}">`;
    const canonicalPattern = /<link\b(?=[^>]*\brel=["']canonical["'])[^>]*>/i;
    output = canonicalPattern.test(output)
        ? output.replace(canonicalPattern, canonicalTag)
        : output.replace('</head>', `${canonicalTag}\n</head>`);

    output = setMetaTag(output, 'name', 'description', description);
    output = setMetaTag(output, 'property', 'og:type', ogType);
    output = setMetaTag(output, 'property', 'og:url', canonical);
    output = setMetaTag(output, 'property', 'og:title', title);
    output = setMetaTag(output, 'property', 'og:description', description);
    output = setMetaTag(output, 'property', 'og:image', image);
    output = setMetaTag(output, 'name', 'twitter:title', title);
    output = setMetaTag(output, 'name', 'twitter:description', description);
    output = setMetaTag(output, 'name', 'twitter:image', image);

    const safeJson = JSON.stringify(structuredData).replace(/</g, '\\u003c');
    const script = `<script id="server-route-structured-data" type="application/ld+json">${safeJson}</script>`;
    output = output.replace('</head>', `${script}\n</head>`);
    return output;
}

function parseGalleryItems(documentHtml) {
    const slugs = [...documentHtml.matchAll(/\bdata-slug="([^"]+)"/gi)].map((match) => match[1]);
    const items = [];

    for (const slug of [...new Set(slugs)]) {
        const blockPattern = new RegExp(
            `<a\\b[^>]*\\bdata-slug="${escapeRegExp(slug)}"[^>]*>[\\s\\S]*?<\\/a>`,
            'i'
        );
        const block = documentHtml.match(blockPattern)?.[0];
        if (!block) continue;

        const onclick = block.match(/\bonclick="([^"]*)"/i)?.[1] || '';
        const args = onclick.match(
            /openLightbox\(\s*'((?:\\.|[^'])*)'\s*,\s*'((?:\\.|[^'])*)'\s*,\s*'((?:\\.|[^'])*)'\s*,\s*'((?:\\.|[^'])*)'\s*,\s*'((?:\\.|[^'])*)'/i
        );
        if (!args) {
            console.warn(`Skipping gallery metadata for ${slug}: could not parse openLightbox arguments.`);
            continue;
        }

        const source = decodeJsSingleQuoted(args[1]);
        const title = decodeJsSingleQuoted(args[2]);
        const year = decodeJsSingleQuoted(args[3]);
        const specs = decodeJsSingleQuoted(args[4]);
        const rawDescription = decodeJsSingleQuoted(args[5]);
        const sold = /,\s*true\s*\)\s*;?/i.test(onclick);

        const fallbackImage = block.match(/<img\b[^>]*(?:data-src|src)="([^"]+)"/i)?.[1] || DEFAULT_SITE_IMAGE;
        const image = /\.(?:glb|gltf)(?:$|\?)/i.test(source) ? fallbackImage : source;

        const cleanDescription = plainText(rawDescription)
            .replace(/For acquisition enquiries, please contact\s+[^\s]+/gi, '')
            .replace(/\s+/g, ' ')
            .trim();

        const datedTitle = year ? `${title} (${year})` : title;
        const description = trimMetaDescription(
            [
                `${datedTitle} is an original artwork by mixed-media artist Tyrone Moreno.`,
                specs,
                cleanDescription,
                sold ? 'This artwork is sold.' : ''
            ].filter(Boolean).join(' ')
        );
        const canonical = `${SITE_ORIGIN}/gallery/${encodeURIComponent(slug)}/`;
        const absoluteImage = absoluteUrl(image);
        const fullArtworkTitle = `${title}${year ? ` (${year})` : ''} | Original Artwork by Tyrone Moreno`;
    const pageTitle = fullArtworkTitle.length > 60 ? fullArtworkTitle.replace(' | Original Artwork by Tyrone Moreno', ' | Tyrone Moreno') : fullArtworkTitle;

        const structuredData = {
            '@context': 'https://schema.org',
            '@type': 'VisualArtwork',
            name: title,
            description,
            url: canonical,
            image: absoluteImage,
            creator: {
                '@type': 'Person',
                name: 'Tyrone Moreno',
                url: `${SITE_ORIGIN}/`
            },
            copyrightHolder: {
                '@type': 'Person',
                name: 'Tyrone Moreno'
            }
        };
        if (year) structuredData.dateCreated = String(year);
        if (specs) structuredData.artMedium = specs;

        items.push({ slug, pageTitle, title, year, specs, cleanDescription, description, canonical, image: absoluteImage, structuredData });
    }

    return items;
}

async function writeRoute(relativeParts, documentHtml) {
    const directory = path.join(ROOT, ...relativeParts);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, 'index.html'), documentHtml, 'utf8');
}

async function generateGalleryPages() {
    const galleryItems = parseGalleryItems(html);
    for (const item of galleryItems) {
        const page = injectRouteMetadata(html, {
            title: item.pageTitle,
            description: item.description,
            canonical: item.canonical,
            image: item.image,
            ogType: 'article',
            structuredData: item.structuredData
        });
        let detail = page.replace(/(<h1\b[^>]*id="route-heading"[^>]*>)[\s\S]*?<\/h1>/, (_, opening) => opening + escapeHtml(item.title + ' — Tyrone Moreno') + '</h1>');
        detail = detail.replace('<h2 id="lb-title"></h2>', '<h2 id="lb-title">' + escapeHtml(item.title) + '</h2>');
        detail = detail.replace('<span id="lb-specs"></span>', '<span id="lb-specs">' + escapeHtml(item.specs) + '</span>');
        detail = detail.replace('<span id="lb-year"></span>', '<span id="lb-year">' + escapeHtml(item.year) + '</span>');
        detail = detail.replace('<p id="lb-desc"></p>', '<p id="lb-desc">' + escapeHtml(item.cleanDescription || item.description) + '</p>');
        detail = detail.replace('<img id="lb-img" src="" alt="Artwork">', '<img id="lb-img" src="' + escapeHtml(item.image) + '" alt="' + escapeHtml(item.title + ', artwork by Tyrone Moreno') + '">');
        await writeRoute(['gallery', item.slug], detail);
    }
    return galleryItems;
}

function parseShopifyConfig(source) {
    const domain = source.match(/const\s+SHOPIFY_DOMAIN\s*=\s*['"]([^'"]+)['"]/i)?.[1];
    const token = source.match(/const\s+SHOPIFY_TOKEN\s*=\s*['"]([^'"]+)['"]/i)?.[1];
    if (!domain || !token) {
        throw new Error('Could not read SHOPIFY_DOMAIN / SHOPIFY_TOKEN from main.js.');
    }
    return { domain, token };
}

const PRODUCT_METADATA_QUERY = `
query getCollectionMetadata($handle: String!) {
  collectionByHandle(handle: $handle) {
    products(first: 100) {
      edges {
        node {
          handle
          title
          productType
          description
          seo { title description }
          images(first: 1) {
            edges {
              node {
                highres: url(transform: {maxWidth: 1200, preferredContentType: WEBP})
              }
            }
          }
          variants(first: 100) {
            edges {
              node {
                price { amount currencyCode }
                availableForSale
              }
            }
          }
        }
      }
    }
  }
}`;

async function shopifyGraphQL(domain, token, query, variables) {
    const retryDelays = [350, 900];

    for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
        try {
            const response = await fetch(domain, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Shopify-Storefront-Access-Token': token
                },
                body: JSON.stringify({ query, variables })
            });

            const payload = await response.json();
            const errors = Array.isArray(payload?.errors) ? payload.errors : [];
            if (!response.ok || errors.length) {
                throw new Error(
                    errors.map((error) => error.message).filter(Boolean).join('; ') ||
                    `Shopify metadata request failed (${response.status})`
                );
            }
            return payload;
        } catch (error) {
            if (attempt >= retryDelays.length) throw error;
            await new Promise((resolve) => setTimeout(resolve, retryDelays[attempt]));
        }
    }
    throw new Error('Shopify metadata request failed.');
}

async function fetchStoreProducts() {
    const { domain, token } = parseShopifyConfig(mainJs);
    const byHandle = new Map();

    for (const collectionHandle of ['editions', 'apparel']) {
        const payload = await shopifyGraphQL(domain, token, PRODUCT_METADATA_QUERY, { handle: collectionHandle });
        const products = payload?.data?.collectionByHandle?.products?.edges || [];
        for (const edge of products) {
            const product = edge?.node;
            if (product?.handle) byHandle.set(product.handle, product);
        }
    }

    return [...byHandle.values()];
}

async function generateStorePages() {
    const products = await fetchStoreProducts();

    for (const product of products) {
        const canonical = `${SITE_ORIGIN}/store/${encodeURIComponent(product.handle)}/`;
        const image = absoluteUrl(product.images?.edges?.[0]?.node?.highres || DEFAULT_SITE_IMAGE);
        const description = trimMetaDescription(
            product.seo?.description || product.description || STORE_DESCRIPTION
        );
        const title = product.seo?.title?.trim() || `${product.title} | Tyrone Moreno`;
        const offers = (product.variants?.edges || []).map(({ node: variant }) => ({
            '@type': 'Offer',
            url: canonical,
            price: variant.price.amount,
            priceCurrency: variant.price.currencyCode || 'GBP',
            availability: variant.availableForSale
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition'
        }));

        const structuredData = {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.title,
            description,
            image: [image],
            url: canonical,
            brand: {
                '@type': 'Brand',
                name: 'Tyrone Moreno'
            },
            offers
        };

        const page = injectRouteMetadata(html, {
            title,
            description,
            canonical,
            image,
            ogType: 'product',
            structuredData
        });
        await writeRoute(['store', product.handle], page);
    }

    return products.map((product) => product.handle);
}


async function generateNavigationPages(){
    for(const [slug,item] of Object.entries(NAV_ROUTE_SEO)){
        const canonical=SITE_ORIGIN+(item.canonical||'/'+slug+'/');
        const structuredData={'@context':'https://schema.org','@type':'WebPage',name:item.title,description:item.description,url:canonical,isPartOf:{'@type':'WebSite',name:'Tyrone Moreno',url:SITE_ORIGIN+'/'}};
        let page=injectRouteMetadata(html,{title:item.title,description:item.description,canonical,image:DEFAULT_SITE_IMAGE,ogType:'website',structuredData});
        page=page.replace(/(<h1\b[^>]*id="route-heading"[^>]*>)[\s\S]*?<\/h1>/,(_,opening)=>opening+escapeHtml(item.heading)+'</h1>');
        page=setMetaTag(page,'name','robots',item.index||item.canonical?'index, follow, max-image-preview:large':'noindex, follow');
        await writeRoute([slug],page);
    }
    for(const [oldSlug,newSlug] of [['paint','play'],['motion','digital'],['sketches','notes']]){
        const target='/'+newSlug+'/';
        await writeRoute([oldSlug],'<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex, follow"><meta http-equiv="refresh" content="0;url='+target+'"><link rel="canonical" href="'+SITE_ORIGIN+target+'"><title>Redirecting — Tyrone Moreno</title></head><body><script>location.replace('+JSON.stringify(target)+'+location.search+location.hash);</script><a href="'+target+'">Continue</a></body></html>');
    }
}

async function generateSitemap(galleryItems, storeHandles = []) {
    const entries = [
        { loc: `${SITE_ORIGIN}/` },
        ...Object.entries(NAV_ROUTE_SEO).filter(([slug,item])=>item.index).map(([slug])=>({loc:SITE_ORIGIN+'/'+slug+'/'})),
        ...galleryItems.map((item) => ({
            loc: item.canonical,
            image: item.image,
            title: item.structuredData?.name || item.pageTitle
        }))
    ];

    if (STORE_ENABLED && storeHandles.length) {
        entries.push({ loc: `${SITE_ORIGIN}/store/` });
        for (const handle of storeHandles) {
            entries.push({ loc: `${SITE_ORIGIN}/store/${encodeURIComponent(handle)}/` });
        }
    }

    const urlEntries = entries.map((entry) => {
        const imageXml = entry.image
            ? `\n    <image:image>\n      <image:loc>${escapeHtml(entry.image)}</image:loc>\n      <image:title>${escapeHtml(entry.title || 'Tyrone Moreno artwork')}</image:title>\n    </image:image>`
            : '';
        return `  <url>\n    <loc>${escapeHtml(entry.loc)}</loc>${imageXml}\n  </url>`;
    }).join('\n');

    const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urlEntries}\n</urlset>\n`;
    await writeFile(path.join(ROOT, 'sitemap.xml'), sitemap, 'utf8');
    await writeFile(
        path.join(ROOT, 'robots.txt'),
        `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`,
        'utf8'
    );
    return entries.length;
}

const galleryItems = await generateGalleryPages();
await generateNavigationPages();
let storeHandles = [];

if (process.argv.includes('--gallery-only')) {
    console.log(`Generated ${galleryItems.length} gallery metadata pages (gallery-only test mode).`);
} else if (!STORE_ENABLED) {
    // Remove any product metadata pages left behind by an earlier store-enabled build.
    await rm(path.join(ROOT, 'store'), { recursive: true, force: true });
    console.log(`Generated ${galleryItems.length} gallery pages. Store routes removed/skipped because data-display-store="no".`);
} else {
    storeHandles = await generateStorePages();
    console.log(`Generated ${galleryItems.length} gallery pages and ${storeHandles.length} store product pages with route-specific metadata.`);
}

const sitemapCount = await generateSitemap(galleryItems, storeHandles);
console.log(`Generated sitemap.xml with ${sitemapCount} canonical URLs and robots.txt.`);
