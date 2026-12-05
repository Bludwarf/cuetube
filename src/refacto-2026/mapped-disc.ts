import {Disc} from './disc';
import {ExternalTrack} from './external-track';

export type MappedTracks = Array<ExternalTrack>;

export class MappedDisc {

    protected constructor(
        readonly disc: Disc,
        readonly mappedTracksByTrackIndex: Array<MappedTracks> = Array(disc.tracks.length),
    ) {
    }

    get icon(): URL {
        return MappedDisc.getImage(this, 'icon', 'cover');
    }

    get cover(): URL {
        return MappedDisc.getImage(this, 'cover', 'icon');
    }

    get playable(): boolean {
        const containsNotMappedTrack = this.mappedTracksByTrackIndex.some(mappedTracks => mappedTracks.length === 0);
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
        const mappedTracksByTrackIndex = Array(disc.tracks.length);
        for (let trackIndex = 0; trackIndex < length; trackIndex++) {
            mappedTracksByTrackIndex[trackIndex] = mappingBuilder(trackIndex);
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

        const externalTracksWithField = mappedDisc.mappedTracksByTrackIndex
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

        const mappedTracksByTrackIndex: Array<MappedTracks> = [];
        const thisLength = this.mappedTracksByTrackIndex.length;
        const otherLength = other.mappedTracksByTrackIndex.length;
        for (let trackIndex = 0; trackIndex < thisLength && trackIndex < otherLength; trackIndex++) {
            mappedTracksByTrackIndex[trackIndex] = [
                ...this.mappedTracksByTrackIndex[trackIndex],
                ...other.mappedTracksByTrackIndex[trackIndex],
            ];
        }

        return new MappedDisc(this.disc, mappedTracksByTrackIndex);
    }
}
