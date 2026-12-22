import {CueDisc} from '../../cue-disc';
import {copyToClipboard, remove} from '../../utils/utils';
import {CollectionRepository} from '../musicbrainz/collection-repository';
import {RecordingRepository} from '../musicbrainz/recording-repository';
import {DiscService} from '../disc/disc.service';
import {discToCueDisc} from '../disc/cue-disc.mapper';
import {hashTrack, parseTrackHash, TrackHash} from '../test/elo/types';
import Track = CueDisc.Track;

export interface TrackFilter {
    accepts(track: Track): boolean | undefined;
}

export interface EditableTrackFilter extends TrackFilter {
    toggle(track: Track): void;

    export(): Promise<void>;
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
    accepts(_track: Track): boolean {
        return true;
    }
}

export class UndefinedTrackFilter implements TrackFilter {
    accepts(_track: Track): undefined {
        return undefined;
    }

}

export class NoTrackFilter implements TrackFilter {
    accepts(_track: Track): boolean {
        return false;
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
        private readonly inclusions: TrackHash[],
        private readonly exclusions: TrackHash[] = [],
    ) {
        for (const exclusion of this.exclusions) {
            if (this.inclusions.includes(exclusion)) {
                throw new Error(`Impossible d'inclure et d'exclure à la fois : ${exclusion}`);
            }
        }
    }

    static computeHash(track: CueDisc.Track): TrackHash {
        return hashTrack(track);
    }

    static async parseHash(hash: TrackHash, discService: DiscService): Promise<CueDisc.Track> {
        const {discId, trackNumber} = parseTrackHash(hash);
        const disc = discToCueDisc(discService.getDisc(discId));
        return disc.getTrackByNumber(trackNumber);
    }

    static fromJson(json: string): HashTrackFilter {
        const parsed = JSON.parse(json) as HashTrackFilterDto;
        return new HashTrackFilter(parsed.inclusions, parsed.exclusions);
    }

    private toDto(): HashTrackFilterDto {
        return {
            inclusions: this.inclusions,
            exclusions: this.exclusions,
        };
    }

    toJson(): string {
        return JSON.stringify(this.toDto());
    }

    /**
     * @deprecated TODO à supprimer
     */
    static hashesToJson(hashes: TrackHash[]): string {
        return JSON.stringify({
            hashes,
        });
    }

    accepts(track: CueDisc.Track): boolean | undefined {
        const trackHash = HashTrackFilter.computeHash(track);

        if (this.inclusions.includes(trackHash)) {
            return true;
        }

        if (this.exclusions.includes(trackHash)) {
            return false;
        }

        return undefined;
    }

    toggle(track: CueDisc.Track) {
        const trackHash = HashTrackFilter.computeHash(track);
        if (this.inclusions.includes(trackHash)) {
            remove(trackHash, this.inclusions);
        } else {
            this.inclusions.push(trackHash);
        }
    }

    async export(): Promise<void> {
        await copyToClipboard(this.toJson());
    }

    static fromTracks(includedTracks: Track[], excludedTracks: Track[]) {
        return new this(
            includedTracks.map(track => this.computeHash(track)),
            excludedTracks.map(track => this.computeHash(track)),
        );
    }
}

interface HashTrackFilterDto {
    inclusions: TrackHash[];
    exclusions: TrackHash[];
}
