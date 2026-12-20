export interface Playlist {
    __typename: "Playlist",
    content?: {
        items: PlaylistItem[];
        pagingInfo: {
            limit: number;
            offset: number;
        };
        totalCount: number;
    };
    // Rempli uniquement si offset == 0
    name?: string;
}

export interface PlaylistItem {
    addedAt: {
        isoString: string;
    },
    itemV2: TrackResponseWrapper;
}

export interface TrackResponseWrapper {
    __typename: "TrackResponseWrapper";
    data: {
        albumOfTrack: {
            name: string;
        }
        trackNumber: number;
    }
}

export function isPlaylist(playlistV2: any): playlistV2 is Playlist {
    return playlistV2.__typename === "Playlist";
}
