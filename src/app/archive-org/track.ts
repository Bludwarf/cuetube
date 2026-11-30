import {ExternalTrack} from '../../refacto-2026/external-track';

export class InternetArchiveTrack implements ExternalTrack {

    constructor(
        readonly folder: string,
        readonly file: string,
    ) {
    }

    get icon(): URL {
        return new URL(`https://dn801701.us.archive.org/0/items/gs_c418-minecraft-volume-alpha/folder.jpg?cnt=0`); // TODO
    }
}
