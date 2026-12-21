import {HasTracks, Track} from '../track/track';
import {Emotion} from '../track/emotion';
import {findAndRemove} from '../../utils/utils';
import {hashTrack, splitTrackHash, TrackHash} from '../test/elo/types';

export class Playlist implements HasTracks {
    emotion: Emotion;

    constructor(
        public name: string,
        public items: Item[] = [],
    ) {
    }

    includes(track: Track): boolean {
        return this.items.some(item => item.references(track));
    }

    add(track: Track) {
        this.items.push(new ItemWithTrack(track));
    }

    remove(track: Track) {
        findAndRemove(item => item.references(track), this.items);
    }

    get tracks(): Track[] {
        return this.items.filter(isItemWithTrack).map(item => item.track);
    }
}

export abstract class Item {
    protected constructor(
        public readonly addedDate = new Date(),
    ) {
    }

    abstract get trackHash(): TrackHash;

    abstract references(track: Track): boolean;

    abstract get trackTitle(): string;

    abstract get discTitle(): string;
}

export class ItemWithTrack extends Item {
    public readonly trackHash: TrackHash;

    constructor(
        public readonly track: Track,
        addedDate = new Date(),
    ) {
        super(addedDate);
        this.trackHash = hashTrack(this.track);
    }

    references(track: Track): boolean {
        return this.track.equals(track);
    }

    get trackTitle() {
        return this.track.title;
    }

    get discTitle() {
        return this.track.disc.title;
    }
}

export function isItemWithTrack(item: Item): item is ItemWithTrack {
    return item instanceof ItemWithTrack;
}

export class ItemWithoutTrack extends Item {
    public readonly discId: string;
    public readonly trackNumber: number;

    constructor(
        public readonly trackHash: TrackHash,
        addedDate = new Date(),
    ) {
        super(addedDate);
        const {discId, trackNumber} = splitTrackHash(trackHash);
        this.discId = discId;
        this.trackNumber = trackNumber;
    }

    references(track: Track): boolean {
        return this.trackHash === hashTrack(track);
    }

    get trackTitle(): string {
        return `Piste ${this.trackNumber}`;
    }

    get discTitle(): string {
        return this.discId;
    }
}

export function isItemWithoutTrack(item: Item): item is ItemWithoutTrack {
    return item instanceof ItemWithoutTrack;
}
