import {CollectionDto} from './app/collection/collection.service';
import {PlaylistDto} from './app/playlist/playlist-mapper';

export abstract class Persistence {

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

    abstract getPlaylists(): Promise<PlaylistDto[]>;

    abstract postPlaylists(playlists: PlaylistDto[]): Promise<void>;
}

export class NotFoundError extends Error {
}
