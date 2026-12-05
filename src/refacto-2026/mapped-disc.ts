import {Disc} from './disc';
import {ExternalTrack} from './external-track';

export type MappedTracks = Array<ExternalTrack>;

export class MappedDisc {

    protected constructor(
        readonly disc: Disc,
        private readonly mappedTracksByTrackIndex = new Map<number, MappedTracks>(),
    ) {
    }

    get icon(): URL {
        return MappedDisc.getImage(this, 'icon', 'cover');
    }

    get cover(): URL {
        return MappedDisc.getImage(this, 'cover', 'icon');
    }

    get allMappedTracks(): MappedTracks[] {
        return Array.from(this.mappedTracksByTrackIndex.values());
    }

    get playable(): boolean {
        const containsNotMappedTrack = this.allMappedTracks.some(mappedTracks => mappedTracks.length === 0);
        return !containsNotMappedTrack;
    }

    static fromExternalTracks(disc: Disc, externalTracks: Array<ExternalTrack>) {
        return this.withMappingBuilder(disc, (trackIndex) => {
            const externalTrack = externalTracks[trackIndex];
            if (!externalTrack) {
                console.error(`Piste externe inconnue pour la piste ${disc.tracks[trackIndex].toString()}`);
                return [];
            }
            return [externalTrack];
        });
    }

    static withoutMappings(disc: Disc) {
        return this.withMappingBuilder(disc, () => []);
    }

    static withMappingBuilder<E extends ExternalTrack>(disc: Disc, mappingBuilder: (trackIndex: number) => E[]) {
        const tracks = disc.tracks;
        const length = tracks.length;
        const mappedTracksByTrackIndex = new Map<number, MappedTracks>();
        for (let trackIndex = 0; trackIndex < length; trackIndex++) {
            mappedTracksByTrackIndex.set(trackIndex, mappingBuilder(trackIndex));
        }
        return new MappedDisc(disc, mappedTracksByTrackIndex);
    }

    // TODO cache ou service avec cache
    // TODO externalTracks ne devrait pas être seulement les Tracks de YouTube
    // TODO externalTracks devrait être une lambda à n'appeler que si besoin
    // TODO cette méthode ne devrait pas être propre à YouTube, mais à tous les ExternalTrackService
    static getImage(mappedDisc: MappedDisc, field: keyof Disc, otherField?: keyof Disc): URL | undefined {
        const discImage = mappedDisc.disc[field];
        if (discImage) {
            return discImage as URL; // TODO typage ?
        }

        const externalTracksWithField = mappedDisc.allMappedTracks
            // TODO filtrer plus simplement sur les YouTubeTrack
            .map(tracks => tracks.filter(track => field in track))
            .map(tracks => tracks[0])
            .filter(Boolean);

        const firstExternalTrackWithImage = externalTracksWithField.find(track => track[field]);
        const firstExternalTrackImage = firstExternalTrackWithImage?.[field];
        if (firstExternalTrackImage) {
            return firstExternalTrackImage;
        }

        if (otherField) {
            return this.getImage(mappedDisc, otherField);
        }

        return undefined; // TODO renvoyer une image par défaut
    }

    [Symbol.iterator]() {
        return this.mappedTracksByTrackIndex[Symbol.iterator]();
    }

    getMappedTracks(trackIndex: number): MappedTracks {
        return this.mappedTracksByTrackIndex.get(trackIndex);
    }

    mapTrack<I extends ExternalTrack>(trackIndex: number, externalTrack: I) {
        const track = this.disc.tracks[trackIndex];
        if (!track) {
            throw new Error(`Piste d'index ${trackIndex} inconnue du disque ${this.disc.title}`);
        }
        const mappedTracks = this.mappedTracksByTrackIndex[trackIndex];
        mappedTracks.push(externalTrack);
    }

    merge(other: MappedDisc): MappedDisc {
        if (this.disc !== other.disc) {
            throw new Error(`Impossible de merger deux disques différents`);
        }

        const mappedTracksByTrackIndex = new Map<number, MappedTracks>();
        const thisSize = this.mappedTracksByTrackIndex.size;
        const otherSize = other.mappedTracksByTrackIndex.size;
        for (let trackIndex = 0; trackIndex < thisSize && trackIndex < otherSize; trackIndex++) {
            mappedTracksByTrackIndex.set(trackIndex, [
                ...this.getMappedTracks(trackIndex),
                ...other.getMappedTracks(trackIndex),
            ]);
        }

        return new MappedDisc(this.disc, mappedTracksByTrackIndex);
    }
}
