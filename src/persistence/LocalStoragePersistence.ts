import {Persistence, SyncState} from '../persistence';
import {Injectable} from '@angular/core';
import {DiscDto} from '../app/disc/disc';
import {CollectionDto} from '../app/collection/collection.service';
import {PlaylistDto} from '../app/playlist/playlist-mapper';

@Injectable({providedIn: 'root'})
export class LocalStoragePersistence extends Persistence {

    get title(): string {
        return LocalStoragePersistence.TITLE;
    }

    get connectedToGoogleDrive(): boolean {
        return false;
    }

    public static readonly TITLE = 'LocalStorage';

    static getDiscId(key: string): string {
        const m = key.match(/^disc\.([^.]+)\.cuesheet$/);
        return m ? m[1] : undefined;
    }

    /**
     * @param {string} key
     * @return undefined si item inconnu
     */
    public getItem<T>(key: string): T {
        const item = localStorage.getItem(key);
        if (item) {
            return JSON.parse(item);
        } else {
            return undefined;
        }
    }

    /**
     * @param {string} key
     * @param value si null alors supprime l'item
     */
    public setItem<T>(key: string, value: T) {
        if (value) {
            localStorage.setItem(key, JSON.stringify(value));
        } else {
            localStorage.removeItem(key);
        }
    }

    protected async loadSyncState(): Promise<SyncState> {
        return SyncState.load(localStorage.getItem('syncState'));
    }

    async saveSyncState(syncState: SyncState): Promise<void> {
        localStorage.setItem('syncState', JSON.stringify(syncState));
    }

    getDiscs(): Promise<Record<string, DiscDto>> {
        return this.getItem('discs');
    }

    async postDiscs(jsonDiscs: Record<string, DiscDto>): Promise<void> {
        this.setItem('discs', jsonDiscs);
        await this.updateSyncState(jsonDiscs);
    }

    async getCollections(): Promise<CollectionDto[]> {
        return this.getItem('collections') ?? [];
    }

    async postCollections(collections: CollectionDto[]): Promise<void> {
        this.setItem('collections', collections);
        await this.updateSyncState(undefined, collections);
    }

    async getPlaylists(): Promise<PlaylistDto[]> {
        return this.getItem('playlists') ?? [];
    }

    async postPlaylists(playlists: PlaylistDto[]): Promise<void> {
        this.setItem('playlists', playlists);
        await this.updateSyncState(undefined, undefined, playlists);
    }

}
