import {Persistence} from '../persistence';
import {Injectable} from '@angular/core';
import {CollectionDto} from '../app/collection/collection.service';
import {PlaylistDto} from '../app/playlist/playlist-mapper';

@Injectable({providedIn: 'root'})
export class MemoryPersistence extends Persistence {

    public static readonly TITLE = 'Memory';

    private collections: CollectionDto[] = [];
    private playlists: PlaylistDto[] = [];

    get title(): string {
        return MemoryPersistence.TITLE;
    }

    get connectedToGoogleDrive(): boolean {
        return false;
    }

    async getCollections(): Promise<CollectionDto[]> {
        return this.collections;
    }

    async postCollections(collections: CollectionDto[]): Promise<void> {
        this.collections = collections;
    }

    async getPlaylists(): Promise<PlaylistDto[]> {
        return this.playlists;
    }

    async postPlaylists(playlists: PlaylistDto[]): Promise<void> {
        this.playlists = playlists;
    }
}
