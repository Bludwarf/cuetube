import {Persistence, SyncState} from '../persistence';
import {Injectable} from '@angular/core';
import {PlaylistDto} from '../app/playlist/playlist-mapper';
import {NotImplementedError} from '../utils/utils';

@Injectable({providedIn: 'root'})
export class LocalServerPersistence extends Persistence {

    public static readonly TITLE = 'LocalServer';

    get title(): string {
        return LocalServerPersistence.TITLE;
    }

    get connectedToGoogleDrive(): boolean {
        return false;
    }

    protected async loadSyncState(): Promise<SyncState> {
        throw new Error('LocalServerPersistence.loadSyncState TO IMPLEMENT');
    }

    saveSyncState(): Promise<void> {
        throw new Error('LocalServerPersistence.saveSyncState TO IMPLEMENT');
    }

    getPlaylists(): Promise<PlaylistDto[]> {
        throw new NotImplementedError();
    }

    postPlaylists(_playlists: PlaylistDto[]): Promise<void> {
        throw new NotImplementedError();
    }
}
