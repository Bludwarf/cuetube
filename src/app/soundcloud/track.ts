import {ExternalTrack} from '../../refacto-2026/external-track';

export class SoundCloudTrack implements ExternalTrack {
    constructor(
        readonly downloadUrl: URL,
    ) {
    }

    get icon(): URL {
        return new URL('https://i1.sndcdn.com/artworks-LqwgppkytCpooJLR-Jhd5Dw-t500x500.jpg'); // TODO
    }
}
