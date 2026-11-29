import {ExternalTrack} from '../../refacto-2026/external-track';
import {YouTubeVideo} from './video';

export abstract class YouTubeTrack implements ExternalTrack {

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

/**
 * Piste correspondant à une vidéo YouTube contenant un album entier, avec plusieurs pistes / morceaux
 */
export class AlbumVideoTrack extends YouTubeTrack {

    private _endSeconds: number;

    constructor(
        video: YouTubeVideo,
        readonly startSeconds: number,
    ) {
        super(video);
        video.tracks.push(this);
    }

    get endSeconds(): number {
        if (!this._endSeconds) {
            this._endSeconds = this.computeEndSeconds();
        }
        return this._endSeconds;
    }

    private get trackIndex(): number {
        return this.video.tracks.indexOf(this);
    }

    /**
     * @return `undefined` si c'est la dernière piste
     */
    private computeEndSeconds(): number | undefined {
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

export function isAlbumVideoTrack(youtubeTrack: YouTubeTrack): youtubeTrack is AlbumVideoTrack {
    return youtubeTrack instanceof AlbumVideoTrack;
}
