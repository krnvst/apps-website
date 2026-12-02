import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const dist = root + 'dist/';
const escape = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);
const apps = [];
const slugs = new Set();
for (const file of (await readdir(root + 'data')).filter(name => name.endsWith('.json')).sort()) {
  const app = JSON.parse(await readFile(root + 'data/' + file, 'utf8'));
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(app.slug) || slugs.has(app.slug) || app.slug === 'assets') {
    throw new Error(`Invalid or duplicate slug in ${file}`);
  }
  slugs.add(app.slug);
  apps.push(app);
}

function page(title, description, prefix, content, language = 'uk') {
  return `<!doctype html>
<html lang="${escape(language)}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="${escape(description)}">
<title>${escape(title)}</title>
<link rel="stylesheet" href="${prefix}assets/style.css">
<header><nav aria-label="Навігація"><a href="${prefix}">Застосунки для iPhone</a></nav></header>
<main>${content}</main>
</html>`;
}

async function emit(route, html) {
  await mkdir(dist + route, { recursive: true });
  await writeFile(dist + route + 'index.html', html);
}

async function landing(app, fallback) {
  if (!app.landingTemplate) return fallback;
  const template = await readFile(root + 'templates/' + app.slug + '.html', 'utf8');
  return template.replace(/\{\{(name|description)\}\}/g, (_, key) => escape(app[key]));
}

await mkdir(dist, { recursive: true });
await cp(root + 'assets', dist + 'assets', { recursive: true });
await emit('', page('Застосунки для iPhone', 'Каталог застосунків для iPhone', './', `
  <h1>Застосунки для iPhone</h1>
  <div class="catalog">${apps.map(app => `<a class="tile" href="./${app.slug}/">
    <img class="icon" src="./assets/${app.slug}/${escape(app.icon)}" alt="">
    <div><strong>${escape(app.name)}</strong><p>${escape(app.headline)}</p></div>
  </a>`).join('')}</div>`));

for (const app of apps) {
  const name = escape(app.name);
  const asset = `../assets/${app.slug}/`;
  const links = '<nav class="links" aria-label="Про застосунок"><a href="./support/">Підтримка</a><a href="./privacy/">Конфіденційність</a></nav>';
  const email = `<a href="mailto:${escape(app.supportEmail)}">${escape(app.supportEmail)}</a>`;
  await emit(app.slug + '/', await landing(app, page(app.name, app.description, '../', `
    <section class="hero">
      <img class="icon" src="${asset}${escape(app.icon)}" alt="">
      <h1>${name}</h1>
      <h2>${escape(app.headline)}</h2>
      <p>${escape(app.description)}</p>
      ${app.appStoreUrl ? `<a class="store" href="${escape(app.appStoreUrl)}">Відкрити в App Store</a>` : ''}
      ${links}
    </section>
    <section><h2>Що в застосунку</h2>
      <ul class="features">${app.features.map(item => `<li>${escape(item)}</li>`).join('')}</ul>
      <div class="gallery">${app.screenshots.map(shot => `<figure><img src="${asset}${escape(shot.file)}" alt="${escape(shot.alt)}" width="1206" height="2622"><figcaption>${escape(shot.alt)}</figcaption></figure>`).join('')}</div>
    </section>`, app.language)));

  if (app.landingTemplate) {
    const template = await readFile(root + 'templates/legal.html', 'utf8');
    const sections = items => items.map(({ title, text }) =>
      `<section><h2>${escape(title)}</h2><p>${escape(text)}</p></section>`).join('');
    const legal = (title, label, content) => template.replace(
      /\{\{(title|content)\}\}/g,
      (_, key) => key === 'title' ? escape(title) : `<article class="legal">
        <p class="eyebrow">${name} / ${escape(label)}</p><h1>${escape(title)}</h1>
        ${content}</article>`
    );
    await emit(app.slug + '/support/', legal('Підтримка', 'Підтримка', `
      <p class="lead">${escape(app.support[0])}</p><p>${email}</p>
      <p>${escape(app.support[1])}</p>
      <h2>Поширені запитання</h2>
      <details><summary>Де змінити тему?</summary><p>На головному екрані натисніть шестерню й оберіть світлу або темну тему.</p></details>
      <details><summary>Чи потрібен інтернет?</summary><p>Картки довідника доступні офлайн. Для відкриття зовнішніх посилань потрібне з’єднання.</p></details>`));
    await emit(app.slug + '/privacy/', legal('Політика конфіденційності', 'Конфіденційність', `
      <p class="lead">Як «35 зупинка» поводиться з даними.</p>
      ${sections(app.privacy)}
      <section><h2>Налаштування сайту</h2><p>Сайт зберігає вибір теми у вашому браузері.</p></section>
      <section><h2>Контакт</h2><p>${email}</p></section>`));
    await emit(app.slug + '/terms/', legal('Умови використання', 'Умови', `
      <p class="lead">Ці умови стосуються застосунку «35 зупинка» і його сайту.</p>
      ${sections(app.terms)}
      <section><h2>Контакт</h2><p>${email}</p></section>`));
    continue;
  }

  await emit(app.slug + '/support/', page(`Підтримка — ${app.name}`, 'Допомога із застосунком', '../../', `
    <article><a href="../">${name}</a><h1>Підтримка</h1>
    ${app.support.map(item => `<p>${escape(item)}</p>`).join('')}
    <p>${email}</p></article>`, app.language));

  await emit(app.slug + '/privacy/', page(`Політика конфіденційності — ${app.name}`, 'Як застосунок поводиться з даними', '../../', `
    <article><a href="../">${name}</a><h1>Політика конфіденційності</h1>
    ${app.privacy.map(item => `<h2>${escape(item.title)}</h2><p>${escape(item.text)}</p>`).join('')}
    <h2>Контакт</h2><p>${email}</p></article>`, app.language));
}
