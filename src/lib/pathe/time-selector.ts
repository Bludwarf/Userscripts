import {DatedShowtimes, Showtime} from "./showtime";

/** Heures écoulées entre minuit du jour de la séance et `date` (peut dépasser 24). */
function hoursSinceStartDay(showtime: Showtime, date: Date): number {
    const midnight = new Date(showtime.start);
    midnight.setHours(0, 0, 0, 0);
    return (date.getTime() - midnight.getTime()) / 3_600_000;
}

abstract class TimeSelector {
    input: HTMLInputElement;
    output: HTMLOutputElement;
    /** Heure choisie par l'utilisateur ; undefined = pas de filtre. */
    private choice?: number;

    constructor(
        readonly id: string,
        readonly label: string,
        readonly onChange: () => unknown,
    ) {
    }

    /** Heure de cette séance sur l'échelle du curseur. */
    protected abstract hourOf(showtime: Showtime): number;

    protected abstract accepts(hour: number, limit: number): boolean;

    /** Valeur du curseur quand l'utilisateur n'a rien choisi. */
    protected abstract defaultValue(min: number, max: number): number;

    insertHTML() {
        const picker = document.getElementById('toBarDatePicker')!;
        picker.insertAdjacentHTML("afterend", `
<div id="${this.id}">
    <label>${this.label} :</label><br />
    <input type="range" />
    <output></output>
</div>
    `);
        const div = document.getElementById(this.id)!;
        this.input = div.querySelector('input')!;
        this.output = div.querySelector('output')!;
        this.input.addEventListener("input", () => {
            this.choice = Number(this.input.value);
            this.output.textContent = this.input.value;
            this.onChange();
        });
    }

    /** Ajuste les bornes du curseur aux séances NON filtrées. */
    updateBounds(showtimes: Showtime[]) {
        if (!showtimes.length) return;
        const hours = showtimes.map(s => this.hourOf(s));
        const min = Math.min(...hours);
        const max = Math.max(...hours);
        this.input.min = String(min);
        this.input.max = String(max);
        // Le navigateur ramène la valeur dans les bornes ; le choix reste mémorisé
        this.input.value = String(this.choice ?? this.defaultValue(min, max));
        this.output.textContent = this.input.value;
    }

    matches(showtime: Showtime): boolean {
        return this.choice === undefined
            || this.accepts(this.hourOf(showtime), Number(this.input.value));
    }

    filter(datedShowtimes: DatedShowtimes): DatedShowtimes {
        return datedShowtimes.filter(showtime => this.matches(showtime));
    }
}

export class MinTimeSelector extends TimeSelector {
    constructor(onChange: () => unknown) {
        super('minTime', 'Début', onChange);
    }

    protected hourOf(showtime: Showtime) {
        return Math.floor(hoursSinceStartDay(showtime, showtime.start));
    }

    protected accepts(hour: number, limit: number) {
        return hour >= limit;
    }

    protected defaultValue(min: number) {
        return min;
    }
}

export class MaxTimeSelector extends TimeSelector {
    constructor(onChange: () => unknown) {
        super('maxTime', 'Fin', onChange);
    }

    protected hourOf(showtime: Showtime) {
        return Math.ceil(hoursSinceStartDay(showtime, showtime.end));
    }

    protected accepts(hour: number, limit: number) {
        return hour <= limit;
    }

    protected defaultValue(_min: number, max: number) {
        return max;
    }
}
