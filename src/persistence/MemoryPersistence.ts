import {Persistence, SyncState} from '../persistence';
import {Injectable} from '@angular/core';
import {DiscDto} from '../app/disc/disc';
import {CollectionDto} from '../app/collection/collection.service';
import {PlaylistDto} from '../app/playlist/playlist-mapper';

@Injectable({providedIn: 'root'})
export class MemoryPersistence extends Persistence {

    public static readonly TITLE = 'Memory';

    private discsById: Record<string, DiscDto> = {};
    private collections: CollectionDto[] = [];
    private playlists: PlaylistDto[] = [];

    get title(): string {
        return MemoryPersistence.TITLE;
    }

    get connectedToGoogleDrive(): boolean {
        return false;
    }

    protected async loadSyncState(): Promise<SyncState> {
        return new SyncState();
    }

    public async saveSyncState(): Promise<void> {
        // Rien à faire en mémoire
    }

    async getDiscs(): Promise<Record<string, DiscDto>> {
        return this.discsById;
    }

    async postDiscs(jsonDiscs: Record<string, DiscDto>): Promise<void> {
        this.discsById = jsonDiscs;
        await this.updateSyncState(jsonDiscs);
    }

    async getCollections(): Promise<CollectionDto[]> {
        return this.collections;
    }

    async postCollections(collections: CollectionDto[]): Promise<void> {
        this.collections = collections;
        await this.updateSyncState(undefined, collections);
    }

    async getPlaylists(): Promise<PlaylistDto[]> {
        return this.playlists;
    }

    async postPlaylists(playlists: PlaylistDto[]): Promise<void> {
        this.playlists = playlists;
        await this.updateSyncState(undefined, undefined, playlists);
    }
}
