import {MappedDisc} from './mapped-disc';
import {Disc} from './disc';
import {inject, Injectable} from '@angular/core';
import {PersistedService} from './persisted-service';
import {YouTubeMappedDiscService} from './you-tube-mapped-disc.service';
import {InternetArchiveService} from '../app/internet-archive/internet-archive.service';
import {MappedDiscService} from './mapped-disc.service';
import {ExternalTrack} from './external-track';

// TODO on devrait passer par ce service plutôt que par mapped-disc.service.ts qui ne devrait pas être injecté directement
//  dans les composants
@Injectable({providedIn: 'root'})
export class CompoundMappedDiscService implements PersistedService {

    private readonly externalServices: MappedDiscService<ExternalTrack, any>[] = [
        inject(InternetArchiveService),
        inject(YouTubeMappedDiscService),
    ];

    async load(): Promise<void> {
        for (const service of this.externalServices) {
            await service.load();
        }
    }

    async save(): Promise<void> {
        for (const service of this.externalServices) {
            await service.save();
        }
    }

    // TODO où stocker le cache ? ici ou dans les fils ?
    setMappedDisc(discId: string, mappedDisc: MappedDisc) {
        for (const service of this.externalServices) {
            service.setMappedDisc(discId, mappedDisc);
        }
    }

    getMappedDisc(discId: string, disc: Disc): MappedDisc | undefined {
        for (const service of this.externalServices) {
            const mappedDisc = service.getMappedDisc(discId, disc);
            console.log('mappedDisc', mappedDisc);
            if (mappedDisc) {
                return mappedDisc;
            }
        }
    }

    // TODO cache ou service avec cache
    // TODO externalTracks ne devrait pas être seulement les Tracks de YouTube
    // TODO externalTracks devrait être une lambda à n'appeler que si besoin
    // TODO cette méthode ne devrait pas être propre à YouTube, mais à tous les ExternalTrackService
    getDiscImage(mappedDisc: MappedDisc, field: keyof Disc, otherField?: keyof Disc): URL | undefined {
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
            return this.getDiscImage(mappedDisc, otherField);
        }

        return undefined; // TODO renvoyer une image par défaut
    }

}
