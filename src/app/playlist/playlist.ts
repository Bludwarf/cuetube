import {HasTracks, Track} from '../track/track';
import {Emotion} from '../track/emotion';
import {findAndRemove} from '../../utils/utils';

export class Playlist implements HasTracks {
    emotion: Emotion;

    constructor(
        public name: string,
        public items: Item[] = [],
    ) {
    }

    includes(track: Track): boolean {
        return this.items.some(item => item.track.equals(track));
    }

    add(track: Track) {
        this.items.push(new Item(track));
    }

    remove(track: Track) {
        findAndRemove(item => item.track.equals(track), this.items);
    }

    get tracks(): Track[] {
        return this.items.map(item => item.track);
    }
}

export class Item {
    constructor(
        public readonly track: Track,
        public readonly addedDate = new Date(),
    ) {
    }
}
