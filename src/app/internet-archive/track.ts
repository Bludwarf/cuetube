import {ExternalTrack} from '../../refacto-2026/external-track';

export class InternetArchiveTrack implements ExternalTrack {

    constructor(
        // IDENTIFIER
        readonly folder: string,
        // FILE
        readonly file: string,
    ) {
    }

    get icon(): URL {
        return new URL(`https://dn801701.us.archive.org/0/items/gs_c418-minecraft-volume-alpha/folder.jpg?cnt=0`); // TODO
    }

    get embedUrl(): URL {
        return this.getUrl('embed');
    }

    get downloadUrl(): URL {
        return this.getUrl('download');
    }

    // doc "Permalinks" : https://archive.org/help/audio.php
    // On peut aussi lire les métadonnées avec : https://archive.org/metadata/${track.folder}
    private getUrl(type: string): URL {
        const identifier = encodeURIComponent(this.folder);
        const file = encodeURIComponent(this.file);
        return new URL(`https://archive.org/${type}/${identifier}/${file}`);
    }

}

export function isInternetArchiveTrack(externalTrack: ExternalTrack): externalTrack is InternetArchiveTrack {
    return externalTrack instanceof InternetArchiveTrack;
}
