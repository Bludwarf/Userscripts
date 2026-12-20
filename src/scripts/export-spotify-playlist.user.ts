// ==UserScript==
// @description  Télécharge une playlist Spotify au format JSON
// @match        https://open.spotify.com/playlist/*
// @run-at       context-menu
// ==/UserScript==

// Source : https://github.com/Doskii/Spotify-playlist-to-JSON/blob/main/export_spotify_playlist_to_json.js

import {hideByQuerySelector, showByQuerySelector} from "../lib/html-utils";

document.querySelector("main").scrollTo(0, 0);
const result = [];
console.log("Starting in 3 sec");
document.body.style.pointerEvents = "none !important";
hideByQuerySelector(".main-view-container div.os-scrollbar.os-scrollbar-vertical");
setTimeout(() => { // small delay to allow browser to scroll to the top
    const totalRows = parseInt(document.querySelector("[data-testid$='list']:not([data-testid='recommended-track'] *):not(svg)").getAttribute("aria-rowcount"));
    if (totalRows > 0) {
        const intervalId = setInterval(() => {
            const lastRow = document.querySelector("[data-testid$='list']:not([data-testid='recommended-track'] *) > div:nth-of-type(2) [role='row']:last-of-type");
            const firstRow = document.querySelector("[data-testid$='list']:not([data-testid='recommended-track'] *) > div:nth-of-type(2) [role='row']:first-of-type");
            if (lastRow != null && firstRow != null) { // sometimes null if browser can't keep up, just skip and wait
                const lastRowNr = parseInt(lastRow.getAttribute("aria-rowindex"));
                if (lastRowNr - 2 > result.length - 1) { // has list updated yet?
                    document.querySelectorAll("[data-testid$='list']:not([data-testid='recommended-track'] *) > div:nth-of-type(2) [role='row']").forEach(row => {
                        const rowindex = +row.getAttribute("aria-rowindex");
                        console.log("Track " + (rowindex - 1) + "/" + (totalRows - 1));
                        const nr: ExportedItem = {
                            title: row.querySelector("div[dir='auto']").textContent,
                            album: row.querySelector("div > div:nth-of-type(3) > span").textContent,
                            dateAdd: row.querySelector("div > div:nth-of-type(4) > span").textContent,
                            artist: [],
                        };
                        row.querySelectorAll("div > div:nth-of-type(2) > div > span.standalone-ellipsis-one-line a").forEach(a => nr.artist.push(a.textContent));
                        result[rowindex - 2] = nr;
                    });
                    lastRow.scrollIntoView();
                }
                if (lastRowNr >= totalRows) { // have we reached final row?
                    // done collecting, download json string as file
                    clearInterval(intervalId);
                    console.log(result);
                    const blob = new Blob([JSON.stringify(result, null, 2)], {type: "json"});
                    const a = document.createElement('a');
                    a.download = "spotify_export.json";
                    a.href = URL.createObjectURL(blob);
                    a.dataset.downloadurl = ["json", a.download, a.href].join(':');
                    a.style.display = "none";
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    setTimeout(function () {
                        URL.revokeObjectURL(a.href);
                    }, 1500);
                    // clean up
                    document.body.style.pointerEvents = "";
                    showByQuerySelector(".main-view-container div.os-scrollbar.os-scrollbar-vertical");
                    return;
                }
            }
        }, 50);
    } else {
        console.log("No tracks found! Empty playlist?")
    }
}, 3000);

interface ExportedItem {
    title: string;
    album: string;
    dateAdd: string;
    artist: string[];
}
