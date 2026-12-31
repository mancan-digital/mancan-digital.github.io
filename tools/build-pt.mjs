#!/usr/bin/env node
// Generates the static Portuguese (pt-BR) pages under /pt/ from the English pages,
// adds hreflang alternates to both versions, and rewrites sitemap.xml.
//
// Usage (from the repo root):  node tools/build-pt.mjs
//
// The English pages and the dictionaries in app.js are the source of truth.
// Never edit files under /pt/ by hand: edit the EN page or app.js and re-run.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://mancan.digital/';

// EN path -> PT meta (title / description) and sitemap settings.
const PAGES = {
    'index.html': {
        title: 'mancan.digital — Consultoria em tecnologia, automação e software sob medida',
        description:
            'Consultoria em tecnologia para pequenas e médias empresas em todo o Brasil: automação de processos, IA, integração de sistemas e software sob medida.',
        changefreq: 'monthly',
        priority: '1.0',
    },
    'products/sp2.html': {
        titleKey: 's2-meta-title',
        description:
            'Guarde os documentos da empresa em um só lugar, pergunte do seu jeito e acompanhe os prazos. 7 dias grátis, sem cartão.',
        changefreq: 'monthly',
        priority: '0.9',
    },
    'products/casonauta.html': {
        titleKey: 'cs-meta-title',
        description:
            'O Casonauta reúne conversas de WhatsApp, Telegram, site e e-mail em um só caso, com responsável e prazo, até a solução.',
        changefreq: 'monthly',
        priority: '0.9',
    },
    'products/eilara.html': {
        titleKey: 'el-meta-title',
        description:
            'O Ei, Lara! é um aplicativo para casais, famílias e quem mora junto dividir as contas da casa de forma justa. Em teste fechado, com calculadora aberta.',
        changefreq: 'monthly',
        priority: '0.8',
    },
    'products/soundlock.html': {
        titleKey: 'sl-meta-title',
        description:
            'SoundLock é um app leve da barra de menus do macOS que trava a prioridade dos seus dispositivos de áudio para que a saída e a entrada certas estejam sempre selecionadas.',
        changefreq: 'monthly',
        priority: '0.8',
    },
    'products/cenna.html': {
        titleKey: 'cn-meta-title',
        description:
            'Cenna é um app leve da barra de menus do macOS para capturas de tela e gravação de tela, com captura nativa, comportamento configurável e baixo uso de memória.',
        changefreq: 'monthly',
        priority: '0.8',
    },
    'pricing.html': {
        title: 'Preços — mancan.digital',
        description: 'Preços dos produtos da mancan.digital e dos projetos de consultoria em tecnologia.',
        changefreq: 'monthly',
        priority: '0.6',
    },
    'compliance.html': {
        title: 'Compliance digital — mancan.digital',
        description:
            'Serviços de compliance digital e gestão de riscos para seguradoras e empresas de pequeno, médio e grande porte: LGPD/GDPR, segurança da informação, requisitos da SUSEP e DORA, e automação de compliance.',
        changefreq: 'monthly',
        priority: '0.8',
    },
    'agendar.html': {
        title: 'Solicite uma conversa de 30 minutos — mancan.digital',
        description:
            'Solicite uma conversa de diagnóstico gratuita de 30 minutos com a mancan.digital: automação de processos, integração com IA e software sob medida para pequenas e médias empresas em todo o Brasil.',
        changefreq: 'monthly',
        priority: '0.9',
    },
    'terms.html': {
        title: 'Termos de Serviço — mancan.digital',
        description: 'Termos de Serviço dos produtos e serviços da mancan.digital.',
        changefreq: 'yearly',
        priority: '0.3',
    },
    'privacy.html': {
        title: 'Política de Privacidade — mancan.digital',
        description:
            'Política de Privacidade da mancan.digital: como coletamos, usamos e protegemos seus dados conforme a LGPD.',
        changefreq: 'yearly',
        priority: '0.3',
    },
    'refunds.html': {
        title: 'Política de Reembolso — mancan.digital',
        description: 'Política de Reembolso da mancan.digital, com garantia de reembolso em 14 dias nos produtos.',
        changefreq: 'yearly',
        priority: '0.3',
    },
};

// English attribute texts (not covered by data-i18n) -> Portuguese.
const ATTR_PT = {
    'Open menu': 'Abrir menu',
    'Automation pipeline diagram': 'Diagrama de pipeline de automação',
    'SP2 answering a question about the rent, showing the passage from the contract': 'O SP2 respondendo a uma pergunta sobre o aluguel, com o trecho do contrato',
    'Casonauta conversation screen': 'Tela de conversas do Casonauta',
    'Casonauta overview screen for coordinators': 'Tela de visão geral do Casonauta para quem coordena',
    'Ei, Lara! month screen': 'Tela do mês no Ei, Lara!',
    'Ei, Lara! month screen on a phone': 'Tela do mês no Ei, Lara! no celular',
    'Ei, Lara! spending screen': 'Tela de gastos do Ei, Lara!',
    'Lara, the cat, lying on her cushion': 'Lara, a gata, deitada na almofada',
    'Cenna app icon': 'Ícone do app Cenna',
    'Cenna settings and capture workflow': 'Configurações e fluxo de captura do Cenna',
    'SoundLock app icon': 'Ícone do app SoundLock',
};

// ---------------------------------------------------------------------------

function loadTranslations() {
    const src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
    const start = src.indexOf('const translations = {');
    const end = src.indexOf('\n        };', start);
    if (start < 0 || end < 0) throw new Error('Could not find the translations object in app.js');
    const literal = src.slice(start + 'const translations = '.length, end + '\n        }'.length);
    return vm.runInNewContext('(' + literal + ')');
}

const urlFor = (p) => SITE + (p === 'index.html' ? '' : p);
const ptUrlFor = (p) => SITE + 'pt/' + (p === 'index.html' ? '' : p);
const escAttr = (s) => s.replace(/&(?!(?:[a-z]+|#\d+);)/g, '&amp;').replace(/"/g, '&quot;');
const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Replace the inner HTML of every element carrying data-i18n="key" with dict[key].
function applyI18n(html, dict) {
    const openRe = /<([a-zA-Z][\w-]*)\b[^>]*\bdata-i18n="([^"]+)"[^>]*>/g;
    let out = '';
    let pos = 0;
    let m;
    while ((m = openRe.exec(html))) {
        const [openTag, tag, key] = m;
        const innerStart = m.index + openTag.length;
        // Find the matching close tag, accounting for nested tags of the same name.
        const tagRe = new RegExp(`<${tag}\\b[^>]*>|</${tag}\\s*>`, 'gi');
        tagRe.lastIndex = innerStart;
        let depth = 1;
        let t;
        let innerEnd = -1;
        while ((t = tagRe.exec(html))) {
            if (t[0][1] === '/') depth -= 1;
            else if (!t[0].endsWith('/>')) depth += 1;
            if (depth === 0) {
                innerEnd = t.index;
                break;
            }
        }
        if (innerEnd < 0) throw new Error(`Unclosed <${tag} data-i18n="${key}">`);
        if (Object.prototype.hasOwnProperty.call(dict, key)) {
            out += html.slice(pos, innerStart) + dict[key];
            pos = innerEnd;
            openRe.lastIndex = innerEnd; // skip nested data-i18n inside a replaced element (same as the JS)
        }
    }
    return out + html.slice(pos);
}

function setMeta(html, attr, name, value) {
    const re = new RegExp(`(<meta\\s+${attr}="${escRe(name)}"\\s+content=")[^"]*(")`);
    return html.replace(re, `$1${escAttr(value)}$2`);
}

function setHreflang(html, enPath) {
    html = html.replace(/[ \t]*<link rel="alternate" hreflang="[^"]*" href="[^"]*" \/>\n/g, '');
    const block =
        `    <link rel="alternate" hreflang="en" href="${urlFor(enPath)}" />\n` +
        `    <link rel="alternate" hreflang="pt-BR" href="${ptUrlFor(enPath)}" />\n` +
        `    <link rel="alternate" hreflang="x-default" href="${urlFor(enPath)}" />\n`;
    const canon = /(<link rel="canonical" href="[^"]*" \/>\n)/;
    if (!canon.test(html)) throw new Error('No canonical link to anchor hreflang');
    return html.replace(canon, `$1${block}`);
}

// Rewrite relative href/src so a page moved to /pt/ still loads shared assets
// and links to the Portuguese version of other pages.
function rewriteLinks(html, enPath) {
    const ptPath = 'pt/' + enPath;
    const ptDir = path.posix.dirname(ptPath);
    return html.replace(/\b(href|src)="([^"]*)"/g, (all, attr, val) => {
        if (!val || /^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(val)) return all;
        const u = new URL(val, 'https://x.invalid/' + enPath);
        let target = decodeURIComponent(u.pathname.slice(1));
        if (target === '' || target.endsWith('/')) target += 'index.html';
        const dest = PAGES[target] ? 'pt/' + target : target;
        let rel = path.posix.relative(ptDir, dest) || path.posix.basename(dest);
        return `${attr}="${rel}${u.search}${u.hash}"`;
    });
}

function buildPt(enPath, enHtml, pt) {
    const meta = PAGES[enPath];
    const title = meta.title || pt[meta.titleKey].replace(/&amp;/g, '&');
    let html = applyI18n(enHtml, pt);

    html = html.replace(/<html lang="[^"]*"/, '<html lang="pt-BR"');
    html = html.replace(/<title\b([^>]*)>[\s\S]*?<\/title>/, `<title$1>${title}</title>`);
    html = html.replace(
        /(<meta\s+name="description"\s+content=")[^"]*(")/,
        `$1${escAttr(meta.description)}$2`
    );
    html = setMeta(html, 'property', 'og:title', title);
    html = setMeta(html, 'property', 'og:description', meta.description);
    html = setMeta(html, 'property', 'og:url', ptUrlFor(enPath));
    html = setMeta(html, 'name', 'twitter:title', title);
    html = setMeta(html, 'name', 'twitter:description', meta.description);
    if (/property="og:locale"/.test(html)) {
        html = setMeta(html, 'property', 'og:locale', 'pt_BR');
        html = setMeta(html, 'property', 'og:locale:alternate', 'en_US');
    } else {
        html = html.replace(
            /(<meta property="og:url" content="[^"]*" \/>\n)/,
            `$1    <meta property="og:locale" content="pt_BR" />\n    <meta property="og:locale:alternate" content="en_US" />\n`
        );
    }
    html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, `$1${ptUrlFor(enPath)}$2`);

    // JSON-LD: Portuguese top-level description; translated service catalog on the home page.
    html = html.replace(/^(\s{6}"description": ")[^"]*(")/m, `$1${meta.description.replace(/"/g, '\\"')}$2`);
    if (enPath === 'index.html') {
        const plain = (s) => s.replace(/&amp;/g, '&');
        const services = [
            ['Consulting & Strategy', 1],
            ['Automation & AI', 2],
            ['Software Delivery', 3],
            ['Compliance & Risk', 4],
        ];
        html = html.replace('"name": "Services",', '"name": "Serviços",');
        for (const [enName, n] of services) {
            const items = [1, 2, 3].map((i) => plain(pt[`cap-${n}-item-${i}`])).join(', ') + '.';
            html = html.replace(
                new RegExp(`("name": ")${escRe(enName)}(", "description": ")[^"]*(")`),
                `$1${plain(pt[`cap-${n}-title`])}$2${items}$3`
            );
        }
    }

    for (const [en, ptText] of Object.entries(ATTR_PT)) {
        html = html.replace(new RegExp(`\\b(aria-label|alt)="${escRe(en)}"`, 'g'), `$1="${ptText}"`);
    }

    html = rewriteLinks(html, enPath);
    html = setHreflang(html, enPath);
    html = html.replace(
        /^<!DOCTYPE html>\n/i,
        `<!DOCTYPE html>\n<!-- Generated by tools/build-pt.mjs from /${enPath}. Do not edit by hand: edit the English page or app.js and re-run the script. -->\n`
    );
    return html;
}

function buildSitemap() {
    const entries = [];
    for (const [p, meta] of Object.entries(PAGES)) {
        const alts =
            `    <xhtml:link rel="alternate" hreflang="en" href="${urlFor(p)}" />\n` +
            `    <xhtml:link rel="alternate" hreflang="pt-BR" href="${ptUrlFor(p)}" />\n` +
            `    <xhtml:link rel="alternate" hreflang="x-default" href="${urlFor(p)}" />\n`;
        for (const loc of [urlFor(p), ptUrlFor(p)]) {
            entries.push(
                `  <url>\n    <loc>${loc}</loc>\n${alts}    <changefreq>${meta.changefreq}</changefreq>\n    <priority>${meta.priority}</priority>\n  </url>`
            );
        }
    }
    // Portuguese-only blog pages (built by tools/build-blog.mjs): no alternates.
    const blogDir = path.join(ROOT, 'pt', 'blog');
    if (fs.existsSync(blogDir)) {
        const files = fs.readdirSync(blogDir).filter((f) => f.endsWith('.html')).sort();
        for (const f of files) {
            const loc = SITE + 'pt/blog/' + (f === 'index.html' ? '' : f);
            const freq = f === 'index.html' ? 'weekly' : 'monthly';
            entries.push(`  <url>\n    <loc>${loc}</loc>\n    <changefreq>${freq}</changefreq>\n    <priority>0.7</priority>\n  </url>`);
        }
    }
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n' +
        '        xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' +
        entries.join('\n') +
        '\n</urlset>\n'
    );
}

// ---------------------------------------------------------------------------

const { pt } = loadTranslations();
for (const enPath of Object.keys(PAGES)) {
    const enFile = path.join(ROOT, enPath);
    const enHtml = setHreflang(fs.readFileSync(enFile, 'utf8'), enPath);
    fs.writeFileSync(enFile, enHtml);

    const ptFile = path.join(ROOT, 'pt', enPath);
    fs.mkdirSync(path.dirname(ptFile), { recursive: true });
    fs.writeFileSync(ptFile, buildPt(enPath, enHtml, pt));
    console.log(`pt/${enPath}`);
}
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), buildSitemap());
console.log('sitemap.xml');
