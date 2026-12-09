import {Repository} from './repository';
import {mbApi} from './api';
import {IRelease, ITrack} from 'musicbrainz-api';
import {Injectable} from '@angular/core';

@Injectable({providedIn: 'root'})
export class ReleaseRepository extends Repository<string, IRelease> {

    constructor() {
        super('Disque');
    }

    protected search(mbid: string): Promise<IRelease | undefined> {
        return mbApi.lookup('release', mbid, [
            'recordings',
        ]);
    }

    protected getInputTitle(mbid: string): string {
        return mbid;
    }

    protected computeHash(mbid: string): string {
        return mbid;
    }

    async getTracks(releaseId: string): Promise<ITrack[]> {
        // TODO on se base sur le numéros de piste, pour l'instant, mais c'est fragile
        const release = await this.get(releaseId);
        console.debug('release', release);
        const mediaListWithTracks = release.media
            .filter(media => media.tracks?.length);
        return mediaListWithTracks.flatMap(track => {
            const tracks = mediaListWithTracks[0].tracks;
            console.debug('tracks', tracks);
            return tracks;
        });
    }

}
