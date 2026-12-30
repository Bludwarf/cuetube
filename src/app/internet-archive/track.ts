import {ExternalTrack} from '../track/external-track';
import {InternetArchiveService} from './internet-archive.service';

export class InternetArchiveTrack implements ExternalTrack {

    constructor(
        // IDENTIFIER (non encodé)
        readonly folder: string,
        // FILE (non encodé)
        readonly file: string,
    ) {
    }

    get playable(): boolean {
        return [this.folder, this.file].every(part => part?.trim() && part !== '.' && part !== '..');
    }

    get embedUrl(): URL {
        return this.getUrl('embed');
    }

    get downloadUrl(): URL {
        return this.getUrl('download');
    }

    private getUrl(type: string): URL {
        return InternetArchiveService.getUrl(type, this.folder, this.file);
    }

}

export function isInternetArchiveTrack(externalTrack: ExternalTrack): externalTrack is InternetArchiveTrack {
    return externalTrack instanceof InternetArchiveTrack;
}

export type InternetArchiveTrackDto = `${string}/${string}`;

export function internetArchiveTrackToDto(track: InternetArchiveTrack): InternetArchiveTrackDto {
    return `${track.folder}/${track.file}`;
}

export function internetArchiveTrackFromDto(dto: InternetArchiveTrackDto): InternetArchiveTrack {
    const separatorIndex = dto.indexOf('/');
    if (separatorIndex === -1) {
        throw new Error(`DTO Internet Archive invalide (séparateur "/" attendu) : ${dto}`);
    }
    return new InternetArchiveTrack(dto.substring(0, separatorIndex), dto.substring(separatorIndex + 1));
}
