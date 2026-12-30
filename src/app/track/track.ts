import {Disc, omitNullish} from '../disc/disc';
import {
    InternetArchiveTrack,
    InternetArchiveTrackDto,
    internetArchiveTrackFromDto,
    internetArchiveTrackToDto
} from '../internet-archive/track';
import {YouTubeTrack, YouTubeTrackDto, youTubeTrackFromDto, youtubeTrackToDto} from '../../google/youtube/track';
import {Emotions} from './emotion';
import {YouTubeVideo} from '../../google/youtube/video';
import {Item} from '../item/item';
import {JukeboxService} from '../jukebox/jukebox.service';

export class Track {

    ia?: InternetArchiveTrack;
    yt?: YouTubeTrack;

    constructor(
        readonly disc: Disc,
        readonly number: number,
        public title: string | null,
    ) {
    }

    get index(): number {
        return this.number - 1;
    }

    toString() {
        return `${this.number}. ${this.title ?? ''}`;
    }

    get next(): Track | undefined {
        return this.disc.tracks[this.number];
    }

    /** true si la piste est mappée à une source externe (Internet Archive, YouTube, ...) */
    get playable(): boolean {
        return Boolean(this.ia?.playable || this.yt?.video.playable);
    }

    equals(other: Track): boolean {
        return this.disc.equals(other.disc) && this.index === other.index;
    }

}

export interface TrackDto {
    title?: string | null;
    ia?: InternetArchiveTrackDto | null;
    yt?: YouTubeTrackDto | null;
    emotions?: Emotions | null;
}

export function trackToDto(track: Track): TrackDto {
    return omitNullish({
        title: track.title,
        ia: track.ia ? internetArchiveTrackToDto(track.ia) : undefined,
        yt: track.yt ? youtubeTrackToDto(track.yt) : undefined,
    });
}

export function trackFromDto(disc: Disc, number: number, dto: TrackDto, getOrCreateVideoById: (videoId: string) => YouTubeVideo): Track {
    const track = new Track(disc, number, dto.title ?? null);
    if (dto.ia) {
        track.ia = internetArchiveTrackFromDto(dto.ia);
    }
    if (dto.yt) {
        track.yt = youTubeTrackFromDto(dto.yt, getOrCreateVideoById);
    }
    return track;
}

export interface HasTracks {
    tracks: Track[];
}

export abstract class TrackItem implements Item {
    protected constructor(
        readonly track: Track,
    ) {
    }

    get title(): string {
        return this.track.title;
    }

    get subTitle(): string {
        return this.track.disc.performer;
    }

    get disabled(): boolean {
        return !this.track.playable;
    }

    isActive(jukeboxService: JukeboxService): boolean {
        const currentTrack = jukeboxService.currentTrack.getValue();
        return currentTrack?.equals(this.track);
    }

}
