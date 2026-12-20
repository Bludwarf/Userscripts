// ==UserScript==
// @description  Télécharge une playlist Spotify au format JSON
// @match        https://open.spotify.com/playlist/*
// @match        https://open.spotify.com/collection/tracks
// ==/UserScript==

import {isPlaylist, PlaylistItem} from "../lib/spotify";
import {downloadFile} from "../lib/file-utils";
import {Disc, ItemDto, PlaylistDto} from "../lib/cuetube";
import {pad2} from "../lib/number-utils";

const origFetch = unsafeWindow.fetch;

let playlistName: string;
const allItems: PlaylistItem[] = [];
let downloadedPlaylistName: string;

unsafeWindow.fetch = async function (...args) {
    // Exécute la requête originale
    const response = await origFetch.apply(this, args);

    // Vérifie si l'URL correspond à l'API recherchée
    const url = response.url;
    if (url.includes('/pathfinder/v2/query')) {
        // IMPORTANT : cloner la réponse avant de la lire (le flux ne peut être lu qu'une fois)
        response.clone().json()
            .then(data => {
                // console.log('Données JSON interceptées (Fetch) :', data);

                const playlistV2 = data.data.playlistV2;
                if (playlistV2) {
                    // console.log("data.data.playlistV2", data.data.playlistV2);

                    if (isPlaylist(playlistV2)) {
                        if (playlistV2.name) {
                            playlistName = playlistV2.name;
                        }

                        const pagingInfo = playlistV2.content?.pagingInfo;
                        if (pagingInfo) {
                            console.debug("pagingInfo", playlistV2.content.pagingInfo);
                            for (let i = 0; i < pagingInfo.limit; ++i) {
                                const item = playlistV2.content.items[i];
                                if (item) {
                                    allItems[pagingInfo.offset + i] = item;
                                }
                            }
                            console.debug("allItems", allItems);

                            if (allItems.length >= playlistV2.content.totalCount && playlistName !== downloadedPlaylistName) {
                                const playlistDto = convert(playlistName, allItems);
                                downloadFile(`${playlistName}.json`, JSON.stringify(playlistDto, null, 4));
                                downloadedPlaylistName = playlistName;
                            }
                        }
                    }
                }
            })
            .catch(err => console.error('Erreur de parsing JSON :', err));
    }

    // Retourne la réponse intacte au site web
    return response;
};

function convert(playlistName: string, allItems: PlaylistItem[]): PlaylistDto {
    return {
        name: playlistName,
        items: allItems.map(track => convertItem(track)),
    }
}

function convertItem(item: PlaylistItem): ItemDto {
    const discId = Disc.normalizeId(item.itemV2.data.albumOfTrack.name)
    const trackNumber = pad2(item.itemV2.data.trackNumber);
    return {
        track: `${discId}:${trackNumber}`,
        added: item.addedAt.isoString,
    };
}
