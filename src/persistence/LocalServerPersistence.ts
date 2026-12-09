import {Persistence, SyncState} from '../persistence';
import {Injectable} from '@angular/core';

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
        // FIXME implement
        throw new Error('LocalServerPersistence.loadSyncState TO IMPLEMENT');
    }

    saveSyncState(): Promise<void> {
        // FIXME implement
        throw new Error('LocalServerPersistence.saveSyncState TO IMPLEMENT');
    }
}
