import {ExternalTrack} from '../../refacto-2026/external-track';

export class InternetArchiveTrack implements ExternalTrack {

    constructor(
        // IDENTIFIER (non encodé)
        readonly folder: string,
        // FILE (non encodé)
        readonly file: string,
    ) {
    }

    // doc "Permalinks" : https://archive.org/help/audio.php
    // On peut aussi lire les métadonnées avec : https://archive.org/metadata/${track.folder}
    static getUrl(type: string, folder: string, file: string): URL {
        return new URL(`https://archive.org/${type}/${encodeURIComponent((folder))}/${encodeURIComponent(file)}`);
    }

    static getIcon(folder: string): URL {
        return this.getUrl('download', folder, 'folder_thumb.jpg');
    }

    get icon(): URL {
        return InternetArchiveTrack.getIcon(this.folder);
    }

    get embedUrl(): URL {
        return this.getUrl('embed');
    }

    get downloadUrl(): URL {
        return this.getUrl('download');
    }

    private getUrl(type: string): URL {
        return InternetArchiveTrack.getUrl(type, this.folder, this.file);
    }

}

export function isInternetArchiveTrack(externalTrack: ExternalTrack): externalTrack is InternetArchiveTrack {
    return externalTrack instanceof InternetArchiveTrack;
}
