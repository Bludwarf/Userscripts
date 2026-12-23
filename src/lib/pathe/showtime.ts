/* Exemple :
{
  "time": "2026-10-25 17:10:00",
  "version": "vost",
  "tags": [
  	"DEFAULT",
  	"GRETA",
  	"pmr"
  ],
  "status": "available",
  "reservabilityStart": "2025-09-22T09:52:44+02:00",
  "reservabilityEnd": "2026-10-25T17:30:00+01:00",
  "isMovie": true,
  "refCmd": "https://s.pathe.fr/fr/V3351S159729/booking",
  "auditoriumName": "8",
  "auditoriumCapacity": "130",
  "endTime": "2026-10-25 19:03:00",
  "specialShowtimeDetails": null
}
 */
import {CINEMA_PATHE_RENNES} from "./cinema";
import {ISODateString} from "../date-utils";

export interface ShowtimeJson {
    time: ISODateString;

    /**
     * Peut servir d'ID
     * @example 'https://s.pathe.fr/fr/V3351S163488/booking'
     */
    refCmd: string;

    /**
     * @example 'DOLBY CINEMA'
     * @example '3'
     * @example '4DX'
     */
    auditoriumName: string;

    endTime: ISODateString;

}

export type ShowId = `${string}-${number}`;

export async function fetchShowtimesOf(showId: ShowId): Promise<ShowtimeJson[]> {
    const response = await fetch(`https://www.pathe.fr/api/show/${showId}/showtimes/${CINEMA_PATHE_RENNES}/2026-10-25?language=fr`)
    if (response.ok) {
        return await response.json() as ShowtimeJson[];
    } else {
        return [];
    }
}

export function getShowId(filmDiv: Element): ShowId {
    const link = filmDiv.querySelector("h2").parentElement as HTMLAnchorElement;
    return link.href.substring(link.href.lastIndexOf("/") + 1) as ShowId;
}

export function sortShowtimesByTime(showtimes: ShowtimeJson[]) {
    showtimes.sort((showtimeA, showtimeB) => showtimeA.time.localeCompare(showtimeB.time))
}
