import {ExternalTrack} from '../../app/track/external-track';
import {YouTubeVideo} from './video';

export abstract class YouTubeTrack implements ExternalTrack {

    /** Valeur du DTO si la normaliser change le groupe de lecture historique. */
    legacyBareId?: string;

    protected constructor(
        readonly video: YouTubeVideo,
    ) {
    }

    get icon(): URL {
        return this.video.icon;
    }

    get cover(): URL {
        return this.video.background;
    }
}

export function isYouTubeTrack(externalTrack: ExternalTrack): externalTrack is YouTubeTrack {
    return externalTrack instanceof YouTubeTrack;
}

/**
 * Piste correspondant à une vidéo YouTube ne contenant qu'une seule piste / morceau
 */
export class SingleVideoTrack extends YouTubeTrack {

    constructor(
        video: YouTubeVideo,
    ) {
        super(video);
    }

    toString() {
        return this.video.toString();
    }
}

export type SingleVideoTrackDto = `v=${string}`;

export function singleVideoTrackToDto(track: SingleVideoTrack): SingleVideoTrackDto {
    return `v=${track.legacyBareId ?? track.video.input}`;
}

/**
 * Piste correspondant à une vidéo YouTube contenant un album entier, avec plusieurs pistes / morceaux
 */
export class AlbumVideoTrack extends YouTubeTrack {

    readonly trackIndex: number;

    constructor(
        video: YouTubeVideo,
        readonly startSeconds: number,
    ) {
        super(video);
        video.tracks.push(this);
        this.trackIndex = video.tracks.length - 1;
    }

    get endSeconds(): number {
        const trackIndex = this.trackIndex;
        if (trackIndex === -1) {
            throw new Error(`Impossible de calculer la fin d'une piste qui n'apparaît pas dans les pistes de sa vidéo YouTube`);
        }
        const isLastTrack = trackIndex === this.video.tracks.length - 1;
        if (isLastTrack) {
            return undefined;
        }
        const nextTrack = this.video.tracks[trackIndex + 1];
        if (!nextTrack) {
            throw new Error(`Piste suivante inconnue`);
        }
        return nextTrack?.startSeconds;
    }

    /**
     * @deprecated TODO ne semble plus marcher sur YouTube !?
     */
    get url(): URL {
        const url = new URL(this.video.url);
        url.searchParams.append('t', String(this.startSeconds));
        return url;
    }

    toString() {
        return this.video.toString() + `?t=${this.startSeconds}`;
    }
}

export type AlbumVideoTrackDto = `v=${string}&t=${number}`;

export function albumVideoTrackToDto(track: AlbumVideoTrack): AlbumVideoTrackDto {
    return `v=${track.legacyBareId ?? track.video.input}&t=${track.startSeconds}`;
}

export function isAlbumVideoTrack(youtubeTrack: YouTubeTrack): youtubeTrack is AlbumVideoTrack {
    return youtubeTrack instanceof AlbumVideoTrack;
}

export type YouTubeTrackDto = SingleVideoTrackDto | AlbumVideoTrackDto;

export function youtubeTrackToDto(track: YouTubeTrack): YouTubeTrackDto {
    if (track instanceof SingleVideoTrack) {
        return singleVideoTrackToDto(track);
    }
    if (track instanceof AlbumVideoTrack) {
        return albumVideoTrackToDto(track);
    }
    throw new Error(`Type de piste YouTube non géré`);
}

export function youTubeTrackFromDto(dto: YouTubeTrackDto, getOrCreateVideoById: (videoId: string) => YouTubeVideo): YouTubeTrack {
    const match = /^v=(.*?)(?:&t=(\d+(?:\.\d+)?))?$/.exec(dto);
    if (!match) {
        throw new Error(`DTO YouTube invalide : ${dto}`);
    }
    const video = getOrCreateVideoById(match[1]);
    const startSeconds = match[2] !== undefined ? Number(match[2]) : undefined;
    const track = startSeconds === undefined ? new SingleVideoTrack(video) : new AlbumVideoTrack(video, startSeconds);
    if (video.id && YouTubeVideo.legacyId(match[1]) !== video.id) {
        track.legacyBareId = match[1];
    }
    return track;
}
