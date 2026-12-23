// ==UserScript==
// @description  Ajout de filtre pour la liste des films du cinéma Pathé
// @match        https://www.pathe.fr/films/*
// @match        https://www.pathe.fr/films/*/filters/date-*
// @icon         https://www.pathe.fr/assets/custom/icons/favicon-32.png
// @grant        GM_addStyle
// ==/UserScript==

// Les films sont chargés au démarrage
// Les séances sont chargés (async) lorsqu'un film est visible

import {ShowId, ShowtimeJson} from "../lib/pathe/showtime";
import {interceptFetch} from "../lib/fetch-interceptor";
import {CINEMA_PATHE_RENNES} from "../lib/pathe/cinema";
import * as d3 from 'd3';

const LOCATION_REGEXP = new RegExp(`/films/([^/]+)(?:/filters/date-(.+))?`);
const HOST_ID = 'showtimes-timeline';
const formatTime = d3.timeFormat('%H:%M');
const showtimesByDateString = new Map<string, ShowtimeJson[]>(); // TODO

(async function main() {

    const [, showId, dateString] = LOCATION_REGEXP.exec(window.location.pathname) as any as [string, ShowId, string];

    interceptFetch(url => !!url.includes(`/api/show/${showId}/showtimes/${CINEMA_PATHE_RENNES}/`), handleShowtimesFetch)

    // const allShowtimes = await fetchShowtimesOf(showId);
    // console.log(allShowtimes);

})();

function handleShowtimesFetch(showtimes: ShowtimeJson[]) {
    // sortShowtimesByTime(showtimes);
    // SHOWTIMES = showtimes;
    // const showtimesByAuditoriumName = groupBy<string, ShowtimeJson>(showtimes, 'auditoriumName');
    // console.log(showtimesByAuditoriumName)
    renderTimeline(showtimes);
}

interface ShowtimeData {
    room: string,
    start: Date,
    end: Date,
}

function renderTimeline(showtimes: ShowtimeJson[]): void {
    const sessions = showtimes
        .map(s => ({
            room: s.auditoriumName,
            start: new Date(s.time),
            end: new Date(s.endTime)
        }))
        .filter(s => !isNaN(+s.start) && +s.end > +s.start);
    if (!sessions.length) return;

    // Shadow DOM : le CSS du site et le nôtre ne se mélangent pas
    const panel = getOrCreatePanel();
    d3.select(panel).select('svg').remove(); // efface l'ancien graphique

    // Tri « naturel » : 2 avant 10, puis les salles nommées
    const rooms = Array.from(new Set(sessions.map(s => s.room)))
        .sort((a, b) => a.localeCompare(b, 'fr', {numeric: true}));

    const margin = {top: 28, right: 16, bottom: 8, left: 120};
    const rowHeight = 32;
    const width = Math.max(800, panel.clientWidth - 24);
    const height = margin.top + rooms.length * rowHeight + margin.bottom;

    let restore: Array<() => void> = [];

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

    const svg = d3.select(panel).append('svg')
        .attr('width', width)
        .attr('height', height);

    // Heures en haut + lignes verticales
    svg.append('g')
        .attr('class', 'grid')
        .attr('transform', `translate(0,${margin.top})`)
        .call(d3.axisTop<Date>(x)
            .ticks(d3.timeHour.every(1))
            .tickFormat(formatTime)
            .tickSize(-(height - margin.top - margin.bottom)));

    // Noms des salles
    svg.append('g')
        .selectAll('text')
        .data(rooms)
        .join('text')
        .attr('x', 0)
        .attr('y', room => y(room)! + y.bandwidth() / 2)
        .attr('dominant-baseline', 'central')
        .text(room => /^\d+$/.test(room) ? `Salle ${room}` : room);

    const bars = svg.append('g')
        .selectAll('g')
        .data(sessions)
        .join('g')
        .attr('transform', s => `translate(${x(s.start)},${y(s.room)})`);

    bars.append('rect')
        .attr('class', 'session')
        .attr('width', s => x(s.end) - x(s.start))
        .attr('height', y.bandwidth())
        .attr('rx', 3)
        .on('mouseenter', (_event, showtime) => {
            restore = findShowtimeElements(showtime).map(highlightShowtimeElement);
        })
        .on('mouseleave', () => {
            restore.forEach(undo => undo());
            restore = [];
        })
        .append('title')
        .text(s => `${s.room} : ${formatTime(s.start)} à ${formatTime(s.end)}`)
    ;

    // Texte dans la barre seulement s'il y tient
    bars.filter(s => x(s.end) - x(s.start) >= 90)
        .append('text')
        .attr('class', 'label')
        .attr('x', 6)
        .attr('y', y.bandwidth() / 2)
        .attr('dominant-baseline', 'central')
        .text(s => `${formatTime(s.start)} – ${formatTime(s.end)}`);
}

/** Retourne le panneau existant, ou le crée au premier appel. */
function getOrCreatePanel(): HTMLDivElement {
    const existing = document.getElementById(HOST_ID);
    if (existing) {
        return existing.shadowRoot!.querySelector<HTMLDivElement>('.panel')!;
    }

    const host = document.createElement('div');
    host.id = HOST_ID;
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
            <button type="button">Fermer</button>
        </div>`;
    root.querySelector('button')!.addEventListener('click', () => host.remove());
    document.body.append(host);

    return root.querySelector<HTMLDivElement>('.panel')!;
}

/** Cherche le ou les éléments de la page qui affichent cette séance. */
function findShowtimeElements(showtime: ShowtimeData): HTMLElement[] {
    const candidates = Array.from(document.querySelectorAll<HTMLElement>('cgp-showtime-card'));
    const withStart = candidates.filter(el => el.textContent?.includes(formatTime(showtime.start)));
    // Affine avec l'heure de fin si le site l'affiche
    const withBoth = withStart.filter(el => el.textContent?.includes(formatTime(showtime.end)));
    return withBoth.length ? withBoth : withStart;
}

function highlightShowtimeElement(el: HTMLElement): () => void {
    const previous = el.style.cssText;
    el.style.setProperty('outline', '4px solid #f0b429', 'important');
    el.style.setProperty('outline-offset', '2px', 'important');
    el.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    return () => {
        el.style.cssText = previous;
    }; // restaure le style d'origine
}
