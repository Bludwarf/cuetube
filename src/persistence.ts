import {DiscDto} from './app/disc/disc';
import {CollectionDto} from './app/collection/collection.service';
import {PlaylistDto} from './app/playlist/playlist-mapper';
import {HttpClient} from '@angular/common/http';

const DISCS_GIST = 'https://gist.githubusercontent.com/Bludwarf/0f9b813f1dca9ffba7a1c5d1139a30c7/raw/discs.json';

export abstract class Persistence {

    constructor(
        private readonly httpClient: HttpClient,
    ) {
    }

    /**
     * Titre de cette persistance dans les logs
     * @return {string}
     */
    abstract get title(): string;

    /**
     * @return {Promise<boolean>} true si init OK, false sinon
     */
    public async init(): Promise<boolean> {
        return true;
    }

    abstract get connectedToGoogleDrive(): boolean;

    async getCollections(): Promise<CollectionDto[]> {
        console.error(`Pas encore implémenté`);
        return [];
    }

    async postCollections(_collections: CollectionDto[]): Promise<void> {
        throw new Error(`non implémenté`);
    }

    getDiscs(): Promise<Record<string, DiscDto>> {
        return this.httpClient.get(DISCS_GIST, {
            params: {t: Date.now()} // désactivation du cache de 5 minutes de Gist
        }).toPromise() as Promise<Record<string, DiscDto>>;
    }

    abstract getPlaylists(): Promise<PlaylistDto[]>;

    abstract postPlaylists(playlists: PlaylistDto[]): Promise<void>;
}

export class NotFoundError extends Error {
}
