import {HasTracks, Track} from '../track/track';
import {Emotion} from '../track/emotion';
import {findAndRemove} from '../../utils/utils';
import {hashTrack, parseTrackHash, TrackHash} from '../test/elo/types';
import {Item} from '../item/item';
import {JukeboxService} from '../jukebox/jukebox.service';
import {Disc} from '../disc/disc';

export class Playlist implements HasTracks {
    emotion: Emotion;

    constructor(
        public name: string,
        public items: PlaylistItem[] = [],
    ) {
    }

    includes(track: Track): boolean {
        return this.items.some(item => item.references(track));
    }

    add(track: Track) {
        this.items.push(new PlaylistItemWithTrack(track));
    }

    remove(track: Track) {
        findAndRemove(item => item.references(track), this.items);
    }

    get tracks(): Track[] {
        return this.items.filter(isPlaylistItemWithTrack).map(item => item.track);
    }

    clone() {
        const clone = new Playlist(this.name, this.items);
        clone.emotion = this.emotion;
        return clone;
    }
}

export abstract class PlaylistItem implements Item {
    protected constructor(
        public readonly addedDate = new Date(),
    ) {
    }

    abstract get trackHash(): TrackHash;

    abstract references(track: Track): boolean;

    abstract get icon(): URL | undefined;

    abstract get title(): string;

    abstract get subTitle(): string;

    abstract get disabled(): boolean;

    abstract isActive(jukeboxService: JukeboxService): boolean;
}

export class PlaylistItemWithTrack extends PlaylistItem {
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

    get icon(): URL | undefined {
        return Disc.getImage(this.track.disc, 'icon');
    }

    get title() {
        return this.track.title;
    }

    get subTitle() {
        return this.track.disc.title;
    }

    get disabled() {
        return !this.track.playable;
    }

    isActive(jukeboxService: JukeboxService): boolean {
        const currentTrack = jukeboxService.currentTrack.getValue();
        return currentTrack?.equals(this.track);
    }
}

export function isPlaylistItemWithTrack(item: Item): item is PlaylistItemWithTrack {
    return item instanceof PlaylistItemWithTrack;
}

export class PlaylistItemWithoutTrack extends PlaylistItem {
    public readonly discId: string;
    public readonly trackNumber: number;

    constructor(
        public readonly trackHash: TrackHash,
        addedDate = new Date(),
    ) {
        super(addedDate);
        const {discId, trackNumber} = parseTrackHash(trackHash);
        this.discId = discId;
        this.trackNumber = trackNumber;
    }

    references(track: Track): boolean {
        return this.trackHash === hashTrack(track);
    }

    get icon(): undefined {
        return undefined;
    }

    get title(): string {
        return `Piste ${this.trackNumber}`;
    }

    get subTitle(): string {
        return this.discId;
    }

    get disabled() {
        return true;
    }

    isActive(_jukeboxService: JukeboxService): boolean {
        return false;
    }
}

export function isPlaylistItemWithoutTrack(item: Item): item is PlaylistItemWithoutTrack {
    return item instanceof PlaylistItemWithoutTrack;
}
