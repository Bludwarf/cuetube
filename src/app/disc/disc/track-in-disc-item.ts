import {Track, TrackItem} from '../../track/track';

export class TrackInDiscItem extends TrackItem {
    constructor(
        track: Track,
        readonly liked: boolean,
    ) {
        super(track);
    }

    get number(): number {
        return this.track.number;
    }
}
