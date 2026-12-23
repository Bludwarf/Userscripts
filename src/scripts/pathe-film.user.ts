// ==UserScript==
// @description  Ajout de filtre pour la liste des films du cinéma Pathé
// @match        https://www.pathe.fr/films/*
// @match        https://www.pathe.fr/films/*/filters/date-*
// @icon         https://www.pathe.fr/assets/custom/icons/favicon-32.png
// ==/UserScript==

// Les films sont chargés au démarrage
// Les séances sont chargés (async) lorsqu'un film est visible

import {DatedShowtimes, ShowId, Showtime, ShowtimeDto} from "../lib/pathe/showtime";
import {Api, Endpoint} from "../lib/fetch-interceptor";
import {CINEMA_PATHE_RENNES} from "../lib/pathe/cinema";
import * as d3 from 'd3';
import {onUrlChange} from "../lib/window-utils";
import {ISODateString} from "../lib/date-utils";
import {MaxTimeSelector, MinTimeSelector} from "../lib/pathe/time-selector";

const LOCATION_REGEXP = new RegExp(`/films/([^/]+)(?:/filters/date-(.+))?`);
/** Un host (et son shadow root) par film et par date. */
const timelines = new Map<string, HTMLElement>();
const formatTime = d3.timeFormat('%H:%M');

/** Annule la mise en valeur en cours. */
let highLightRestore: Array<() => void> = [];
/** Séances retenues par les filtres, et l'URL à laquelle elles correspondent. */
let filtered: { pathname: string, showtimes: Showtime[] } | undefined;

const api = new Api('www.pathe.fr');
const showtimesEndpoint = new Endpoint<ShowtimeParams, ShowtimeDto[], DatedShowtimes>(api,
    '/api/show/{showId}/showtimes/{cinema}/{date}',
    (params, data) => new DatedShowtimes(params.showId, params.date, data.map(dto => new Showtime(dto))));

const minTimeSelector = new MinTimeSelector(refresh);
const maxTimeSelector = new MaxTimeSelector(refresh);

interface ShowtimeParams {
    showId: ShowId;
    cinema: string;
    date: ISODateString;
}

(async function main() {
    maxTimeSelector.insertHTML();
    minTimeSelector.insertHTML();
    onUrlChange(() => refresh());
    observePage();
    await refresh();
})();

/** Point d'entrée unique : changement d'URL ou de filtre. */
async function refresh() {
    const pathname = window.location.pathname;
    const [, urlShowId, urlDate] = LOCATION_REGEXP.exec(pathname) ?? [];
    showTimeline(timelineKey(urlShowId, urlDate)); // masque les autres sans attendre l'API

    const all = await getCurrentShowtimesExchange();
    // L'URL a changé pendant l'attente : on ignore cette réponse
    if (window.location.pathname !== pathname) return;

    minTimeSelector.updateBounds(all.showtimes);
    maxTimeSelector.updateBounds(all.showtimes);

    const result = maxTimeSelector.filter(minTimeSelector.filter(all));
    filtered = {pathname, showtimes: result.showtimes};
    renderTimeline(result);
    applyDownlight();
}

async function getCurrentShowtimesExchange(): Promise<DatedShowtimes> {
    const [, showId, date] = LOCATION_REGEXP.exec(window.location.pathname) as any as [string, ShowId, string];
    return await showtimesEndpoint.get({
        showId,
        cinema: CINEMA_PATHE_RENNES,
        date,
    })
}

function timelineKey(showId: string, date?: string): string {
    return `${showId}|${date ?? ''}`;
}

/** Affiche la timeline demandée, masque les autres. Retourne false si elle n'existe pas. */
function showTimeline(key: string): boolean {
    clearHighlight();
    timelines.forEach((host, k) => host.style.display = k === key ? '' : 'none');
    return timelines.has(key);
}

function renderTimeline(datedShowtimes: DatedShowtimes): void {
    const {showId, date, showtimes} = datedShowtimes;
    const sessions = showtimes
        .filter(s => !isNaN(+s.start) && +s.end > +s.start);
    const panel = getOrCreatePanel(timelineKey(showId, date));
    d3.select(panel).select('h2').text(date ?? '');

    // Aucune séance après filtrage : on vide le graphique
    if (!sessions.length) {
        clearHighlight();
        d3.select(panel).select('svg').attr('height', 0)
            .selectAll('g.grid > *, g.rooms > *, g.bars > *').remove();
        return;
    }

    // Tri « naturel » : 2 avant 10, puis les salles nommées
    const rooms = Array.from(new Set(sessions.map(s => s.auditoriumName)))
        .sort((a, b) => a.localeCompare(b, 'fr', {numeric: true}));

    const margin = {top: 28, right: 16, bottom: 8, left: 120};
    const rowHeight = 32;
    const width = Math.max(800, panel.clientWidth - 24);
    const height = margin.top + rooms.length * rowHeight + margin.bottom;

    const x = d3.scaleTime()
        .domain([
            d3.timeHour.floor(d3.min(sessions, s => s.start)!),
            d3.timeHour.ceil(d3.max(sessions, s => s.end)!),
        ])
        .range([margin.left, width - margin.right]);

    const y = d3.scaleBand<string>()
        .domain(rooms)
        .range([margin.top, height - margin.bottom])
        .padding(0.2);

    const svg = d3.select(panel).select<SVGSVGElement>('svg')
        .attr('width', width)
        .attr('height', height);

    // Heures en haut + lignes verticales
    svg.select<SVGGElement>('g.grid')
        .attr('transform', `translate(0,${margin.top})`)
        .call(d3.axisTop<Date>(x)
            .ticks(d3.timeHour.every(1))
            .tickFormat(formatTime)
            .tickSize(-(height - margin.top - margin.bottom)));

    // Noms des salles
    svg.select('g.rooms')
        .selectAll<SVGTextElement, string>('text')
        .data(rooms, room => room)
        .join('text')
        .attr('x', 0)
        .attr('y', room => y(room)! + y.bandwidth() / 2)
        .attr('dominant-baseline', 'central')
        .text(room => /^\d+$/.test(room) ? `Salle ${room}` : room);

    // Séances : on ne crée que les nouvelles, on retire les disparues
    clearHighlight();
    const bars = svg.select('g.bars')
        .selectAll<SVGGElement, Showtime>('g')
        .data(sessions, s => `${s.auditoriumName}|${+s.start}`)
        .join(enter => {
            const group = enter.append('g');
            group.append('rect')
                .attr('class', 'session')
                .attr('rx', 3)
                .on('mouseenter', (_event, showtime) => {
                    highLightRestore = findShowtimeElements(showtime).map(highlightShowtimeElement);
                })
                .on('mouseleave', clearHighlight)
                .append('title');
            group.append('text')
                .attr('class', 'label')
                .attr('x', 6)
                .attr('dominant-baseline', 'central');
            return group;
        });

    // Mise à jour des séances nouvelles et existantes
    bars.attr('transform', s => `translate(${x(s.start)},${y(s.auditoriumName)})`);

    bars.select('rect')
        .attr('width', s => x(s.end) - x(s.start))
        .attr('height', y.bandwidth())
        .select('title')
        .text(s => `${s.auditoriumName} : ${formatTime(s.start)} à ${formatTime(s.end)}`);

    // Texte dans la barre seulement s'il y tient
    bars.select('text')
        .attr('y', y.bandwidth() / 2)
        .attr('display', s => x(s.end) - x(s.start) >= 90 ? null : 'none')
        .text(s => `${formatTime(s.start)} – ${formatTime(s.end)}`);
}

function clearHighlight(): void {
    highLightRestore.forEach(undo => undo());
    highLightRestore = [];
}

/** Retourne le panneau existant, ou le crée au premier appel. */
function getOrCreatePanel(key: string): HTMLDivElement {
    const existing = timelines.get(key);
    if (existing) {
        return existing.shadowRoot!.querySelector<HTMLDivElement>('.panel')!;
    }

    const host = document.createElement('div');
    timelines.set(key, host);
    const root = host.attachShadow({mode: 'open'});
    const style = `
.panel {
    position: fixed;
    inset: auto 16px 16px 16px;
    max-height: 60vh;
    overflow: auto;
    z-index: 2147483647;
    background: #171a2b;
    color: #f2f0ea;
    padding: 12px;
    border-radius: 6px;
    font: 13px system-ui, sans-serif;
}

button {
    position: sticky;
    left: 100%;
    background: none;
    border: 1px solid #5a5f7a;
    color: inherit;
    border-radius: 4px;
    cursor: pointer;
}

svg {
    display: block;
}

svg text {
    fill: #f2f0ea;
    font: 12px system-ui, sans-serif;
}

.grid line {
    stroke: #353a55;
}

.domain {
    display: none;
}

rect.session {
    fill: #f0b429;
}

rect.session:hover {
    fill: #ffd166;
}

svg text.label {
    fill: #171a2b;
    font-weight: 600;
    pointer-events: none;
}
            `;
    root.innerHTML = `
        <style>${style}</style>
        <div class="panel">
            <h2></h2>
            <button type="button">Fermer</button>
            <svg>
                <g class="grid"></g>
                <g class="rooms"></g>
                <g class="bars"></g>
            </svg>
        </div>`;
    root.querySelector('button')!.addEventListener('click', () => {
        clearHighlight();
        host.style.display = 'none'; // masqué, mais conservé
    });
    document.body.append(host);

    return root.querySelector<HTMLDivElement>('.panel')!;
}

function findAllShowtimeElements(): HTMLElement[] {
    return Array.from(document.querySelectorAll<HTMLElement>('cgp-showtime-card'));
}

/** Cherche le ou les éléments de la page qui affichent cette séance. */
function findShowtimeElements(showtime: Showtime): HTMLElement[] {
    const candidates = findAllShowtimeElements();
    const withStart = candidates.filter(el => el.textContent?.includes(formatTime(showtime.start)));
    // Affine avec l'heure de fin si le site l'affiche
    const withBoth = withStart.filter(el => el.textContent?.includes(formatTime(showtime.end)));
    return withBoth.length ? withBoth : withStart;
}

function highlightShowtimeElement(el: HTMLElement): () => void {
    el.style.setProperty('outline', '4px solid #f0b429', 'important');
    el.style.setProperty('outline-offset', '2px', 'important');
    el.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    return () => {
        el.style.removeProperty('outline');
        el.style.removeProperty('outline-offset');
    };
}

GM_addStyle(`
input[type="range"] {
  width: 200px;
}
    `)

/** Assombrit les cartes hors filtres. Peut être rappelée autant de fois que nécessaire. */
function applyDownlight(): void {
    // Données d'une autre URL : on n'assombrit rien en attendant les nouvelles
    const current = filtered?.pathname === window.location.pathname ? filtered : undefined;
    const matching = new Set(current?.showtimes.flatMap(findShowtimeElements));

    for (const el of findAllShowtimeElements()) {
        if (current && !matching.has(el)) {
            el.style.setProperty('opacity', '0.2');
        } else {
            el.style.removeProperty('opacity');
        }
    }
}

/** Réapplique le downlight quand le site ajoute des cartes ou change leur texte. */
function observePage(): void {
    let scheduled = false;
    new MutationObserver(() => {
        if (scheduled) return;
        scheduled = true;
        requestAnimationFrame(() => {
            scheduled = false;
            applyDownlight();
        });
        // Pas d'option "attributes" : nos changements de style ne relancent pas l'observer
    }).observe(document.body, {childList: true, subtree: true, characterData: true});
}
