import {CueDisc} from '../../cue-disc';
import {copyToClipboard, remove} from '../../utils/utils';
import {CollectionRepository} from '../musicbrainz/collection-repository';
import {RecordingRepository} from '../musicbrainz/recording-repository';
import {DiscService} from '../disc/disc.service';
import {discToCueDisc} from '../disc/cue-disc.mapper';
import {hashTrack, splitTrackHash, TrackHash} from '../test/elo/types';
import Track = CueDisc.Track;

export interface TrackFilter {
    // On évite de renvoyer undefined, car ça perturbe le filtrage des pistes dans le lecteur
    accepts(track: Track): boolean;
}

export interface EditableTrackFilter extends TrackFilter {
    toggle(track: Track): void;

    export(discService: DiscService): Promise<void>;
}

export function isEditableTrackFilter(trackFilter: TrackFilter): trackFilter is EditableTrackFilter {
    const key: keyof EditableTrackFilter = 'toggle';
    return key in trackFilter;
}

export class TrackTitleContainingFilter implements TrackFilter {

    constructor(
        private readonly titles: string[],
    ) {
    }

    accepts(track: Track): boolean {
        if (!track.title) {
            return false;
        }
        return this.titles.some(title => track.title.includes(title));
    }
}

export class DiscTitleCFilter implements TrackFilter {

    constructor(
        private readonly titles: string[],
    ) {
    }

    accepts(track: Track): boolean {
        const discTitle = track.disc.title;
        return this.titles.some(title => discTitle === title);
    }
}

export class AllTracksFilter implements TrackFilter {
    accepts(_track: CueDisc.Track): boolean {
        return true;
    }
}

export class OrTrackFilter implements TrackFilter {
    private readonly filters: TrackFilter[];

    constructor(
        ...filters: TrackFilter[]
    ) {
        this.filters = filters;
    }

    accepts(track: CueDisc.Track): boolean {
        return this.filters.some(filter => filter.accepts(track));
    }
}

export class MusicBrainzTrackFilter implements TrackFilter {
    constructor(
        public readonly mbid: string,
        /** @deprecated TODO en attendant de brancher l'API MusicBrainz */
        public readonly title: string,
        private readonly collectionRepository: CollectionRepository,
        private readonly recordingRepository: RecordingRepository,
    ) {
    }

    accepts(track: CueDisc.Track): boolean {
        // TODO charger les données à la création, plutôt qu'à chaque appel à accepts()
        // const tracksMbids = await this.collectionRepository.get(this);
        // if (!tracksMbids) {
        //     return false;
        // }
        //
        // const trackMbid = await this.getTrackMbid(track);
        // if (!trackMbid) {
        //     return false;
        // }
        //
        // return tracksMbids.includes(trackMbid);
        return false;
    }

    private getTrackMbid(track: CueDisc.Track): Promise<string | undefined> {
        return this.recordingRepository.get(track);
    }

}

export class HashTrackFilter implements EditableTrackFilter {
    constructor(
        private readonly hashes: TrackHash[],
    ) {
    }

    static computeHash(track: CueDisc.Track): TrackHash {
        return hashTrack(track);
    }

    static async parseHash(hash: TrackHash, discService: DiscService): Promise<CueDisc.Track> {
        const {discId, trackNumber} = splitTrackHash(hash);
        const disc = discToCueDisc(discService.getDisc(discId));
        return disc.getTrackByNumber(trackNumber);
    }

    static fromJson(json: string): HashTrackFilter {
        const parsed = JSON.parse(json);
        const hashes = parsed?.hashes ?? [];
        return new HashTrackFilter(hashes);
    }

    static hashesToJson(hashes: TrackHash[]): string {
        return JSON.stringify({
            hashes,
        });
    }

    accepts(track: CueDisc.Track): boolean {
        const trackHash = HashTrackFilter.computeHash(track);
        return this.hashes.includes(trackHash);
    }

    toggle(track: CueDisc.Track) {
        const trackHash = HashTrackFilter.computeHash(track);
        if (this.hashes.includes(trackHash)) {
            remove(trackHash, this.hashes);
        } else {
            this.hashes.push(trackHash);
        }
    }

    async export(discService: DiscService): Promise<void> {
        const lines: string[] = [];

        const sortedHashes = [...this.hashes];
        sortedHashes.sort();

        for (const hash of sortedHashes) {
            const track = await HashTrackFilter.parseHash(hash, discService);
            lines.push(`'${hash}', // ${track.disc.title} - ${track.number}. ${track.title}`);
        }

        await copyToClipboard(lines.join('\r\n'));
    }
}
