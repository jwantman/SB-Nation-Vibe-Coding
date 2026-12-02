
'use strict';

// The collector replaces this array with real article media.
const SEED = []; // COLLECTOR_SEED

const $ = id => document.getElementById(id);
let records = SEED;

// Load previously saved archive
try {
    const saved = localStorage.getItem('sbn-media-v1');
    if (saved) records = JSON.parse(saved);
} catch (e) {}

// Validate URLs
const safe = u => {
    try {
        const x = new URL(u);
        return ['https:', 'http:'].includes(x.protocol)
            ? x.href : '';
    } catch {
        return '';
    }
};

// Create HTML elements
const node = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text) e.textContent = text;
    if (cls) e.className = cls;
    return e;
};

const teams = r => Array.isArray(r.teams) ? r.teams : [];

// Populate dropdown menus
function options(id, values, label) {
    let e = $(id);
    let old = e.value;

    e.replaceChildren(new Option(label, ''));

    [...new Set(values.filter(Boolean))]
        .sort()
        .forEach(v => e.add(new Option(v, v)));

    if ([...e.options].some(o => o.value === old)) {
        e.value = old;
    }
}

// Update sport, league and team filters
function facets() {
    options(
        'sport',
        records.map(r => r.sport),
        'All sports'
    );

    let base = records.filter(r =>
        !$('sport').value ||
        r.sport === $('sport').value
    );

    options(
        'league',
        base.map(r => r.league),
        'All leagues'
    );

    base = base.filter(r =>
        !$('league').value ||
        r.league === $('league').value
    );

    options(
        'team',
        base.flatMap(teams),
        'All teams'
    );
}

// Create external links
function link(label, url) {
    let a = node('a', label);
    a.href = safe(url);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
}

// Generate photo and video previews
function preview(r, large = false) {

    if (
        large &&
        r.type === 'Video' &&
        r.directVideo &&
        safe(r.url)
    ) {
        let v = node('video');
        v.src = safe(r.url);
        v.controls = true;
        return v;
    }

    let src = safe(
        r.thumbnail ||
        (r.type === 'Photo' ? r.url : '')
    );

    let fallback = () => node(
        'div',
        r.type === 'Video'
            ? '▶ Video / external source'
            : 'Photo preview unavailable',
        'preview placeholder'
    );

    if (!src) return fallback();

    let img = node('img', null, 'preview');

    img.alt = r.caption || r.title;
    img.loading = 'lazy';
    img.onerror = () => img.replaceWith(fallback());
    img.src = src;

    return img;
}

// Display detailed media information
function details(r) {

    let d = $('detailContent');

    d.replaceChildren(
        preview(r, true),
        node('h2', r.title),

        node(
            'p',
            [r.sport, r.league, ...teams(r)]
                .filter(Boolean)
                .join(' • ')
        ),

        node(
            'p',
            r.caption || 'No caption available'
        ),

        node(
            'p',
            'Credit: ' +
            (r.credit ||
            'Not captured — check original article')
        ),

        node(
            'p',
            'Published: ' + (r.date || 'Unknown')
        )
    );

    if (safe(r.article)) {
        d.append(link('Original article ↗', r.article));
    }

    if (safe(r.url)) {
        d.append(link('Open media source ↗', r.url));
    }

    $('detail').showModal();
}

// Render and filter the media gallery
function render() {

    facets();

    let q = $('search').value.toLowerCase().trim();

    let list = records.filter(r =>

        (!$('sport').value ||
            r.sport === $('sport').value) &&

        (!$('league').value ||
            r.league === $('league').value) &&

        (!$('team').value ||
            teams(r).includes($('team').value)) &&

        (!$('type').value ||
            r.type === $('type').value) &&

        q.split(/\s+/).every(w =>
            [
                r.title,
                r.caption,
                r.credit,
                r.sport,
                r.league,
                ...teams(r)
            ]
            .join(' ')
            .toLowerCase()
            .includes(w)
        )
    );

    // Sort media records
    list.sort((a, b) =>
        $('sort').value === 'title'
            ? a.title.localeCompare(b.title)
            : $('sort').value === 'old'
                ? (a.date || '').localeCompare(b.date || '')
                : (b.date || '').localeCompare(a.date || '')
    );

    // Update result count
    $('count').textContent =
        `${list.length} of ${records.length} assets`;

    $('gallery').replaceChildren();
    $('empty').hidden = !!list.length;

    // Generate media cards
    for (const r of list) {

        let card = node('article', null, 'asset');
        let body = node('div', null, 'assetbody');
        let btn = node('button', 'View details');

        btn.onclick = () => details(r);

        body.append(

            node(
                'div',
                `${r.type} • ${
                    r.league ||
                    r.sport ||
                    'Unclassified'
                }`,
                'tag'
            ),

            node('h3', r.title),

            node(
                'p',
                teams(r).join(' • ') || 'No team tagged'
            ),

            node('p', r.date || 'Date unknown'),

            btn
        );

        if (safe(r.article)) {
            let p = node('p');
            p.append(link('Original article ↗', r.article));
            body.append(p);
        }

        card.append(preview(r), body);
        $('gallery').append(card);
    }
}

// Listen for filter changes
for (const id of [
    'sport',
    'league',
    'team',
    'type',
    'sort'
]) {
    $(id).addEventListener('change', render);
}

// Live search
$('search').addEventListener('input', render);

// Reset all filters
$('reset').onclick = () => {

    for (const id of [
        'sport',
        'league',
        'team',
        'type',
        'search'
    ]) {
        $(id).value = '';
    }

    $('sort').value = 'new';

    render();
};

// Close media details
$('close').onclick = () => $('detail').close();

// Open archive import
$('import').onclick = () => $('file').click();

// Import JSON media archive
$('file').onchange = async () => {

    try {

        let data = JSON.parse(
            await $('file').files[0].text()
        );

        if (
            !Array.isArray(data) ||
            !data.every(r =>
                r &&
                typeof r.title === 'string' &&
                ['Photo', 'Video'].includes(r.type) &&
                safe(r.url) &&
                safe(r.article) &&

                [
                    'sport',
                    'league',
                    'caption',
                    'credit',
                    'date'
                ].every(k =>
                    r[k] == null ||
                    typeof r[k] === 'string'
                ) &&

                (
                    !r.teams ||
                    Array.isArray(r.teams) &&
                    r.teams.every(t =>
                        typeof t === 'string'
                    )
                )
            )
        ) {
            throw Error('Invalid archive format');
        }

        records = data;

        // Save archive in browser
        try {
            localStorage.setItem(
                'sbn-media-v1',
                JSON.stringify(records)
            );
        } catch {}

        $('status').textContent =
            `Imported ${records.length} assets.`;

        render();

    } catch (e) {

        $('status').textContent = e.message;

    } finally {

        $('file').value = '';
    }
};

// Export media archive as JSON
$('export').onclick = () => {

    let u = URL.createObjectURL(
        new Blob(
            [JSON.stringify(records, null, 2)],
            { type: 'application/json' }
        )
    );

    let a = node('a');

    a.href = u;
    a.download = 'archive.json';
    a.click();

    setTimeout(
        () => URL.revokeObjectURL(u),
        1000
    );
};

// Initialize the website
render();

