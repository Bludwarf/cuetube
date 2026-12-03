import {MappedDisc} from './mapped-disc';
import {Disc} from './disc';
import {Injectable} from '@angular/core';

// TODO on devrait passer par ce service plutôt que par mapped-disc.service.ts qui ne devrait pas être injecté directement
//  dans les composants
@Injectable({providedIn: 'root'})
export class CompoundMappedDiscService {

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
