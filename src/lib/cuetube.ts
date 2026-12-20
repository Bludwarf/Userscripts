export interface PlaylistDto {
    name: string;
    items: ItemDto[];
    emotion?: keyof Emotions;
}

export interface ItemDto {
    track: TrackHash;
    // TODO typeof Date.toISOString()
    added: string;
}

export type TrackHash = `${string}:${number}${number}`;

export class Emotions {
    calm?: boolean;
    happy?: boolean;
    focused?: boolean;
    motivated?: boolean;
    amused?: boolean;
    sad?: boolean;
    anxious?: boolean;
}

export namespace Disc {

    export function normalizeId(id: string): string {
        return id.replace(/ +/g, '_');
    }

}
