import {Track, TrackItem} from '../track';

export class StandaloneTrackItem extends TrackItem {
    constructor(
        track: Track,
        readonly liked: boolean,
    ) {
        super(track);
    }

    get icon(): URL {
        return this.track.disc.iconOrCover;
    }
}
