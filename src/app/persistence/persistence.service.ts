import {inject, Injectable} from '@angular/core';
import {Persistence, sync} from '../../persistence';
import {LocalStoragePersistence} from '../../persistence/LocalStoragePersistence';
import {LocalServerPersistence} from '../../persistence/LocalServerPersistence';
import {LocalAndDistantPersistence} from '../../persistence/LocalAndDistantPersistence';
import {getParameterByName, notify} from '../../utils/utils';
import {LocalStoragePrefsService} from '../local-storage-prefs.service';
import {SingleFilesGoogleDrivePersistence} from '../../google/SingleFilesGoogleDrivePersistence';
import {HttpClient} from '@angular/common/http';

const PERSISTENCE = 'persistence';

@Injectable({providedIn: 'root'})
export class PersistenceService {
    readonly localStoragePersistence = inject(LocalStoragePersistence);
    private readonly googleDrivePersistence = inject(SingleFilesGoogleDrivePersistence);
    private readonly localServerPersistence = inject(LocalServerPersistence);
    private readonly prefsService = inject(LocalStoragePrefsService);
    private readonly httpClient = inject(HttpClient);

    get persistenceName(): string {
        return localStorage.getItem(PERSISTENCE)
            ?? getParameterByName(PERSISTENCE, document.location.search)
            ?? this.localStoragePersistence.title;
    }

    set persistenceName(persistence: string | undefined) {
        if (persistence) {
            localStorage.setItem(PERSISTENCE, persistence);
        } else {
            localStorage.removeItem(PERSISTENCE);
        }
    }

    getCurrentPersistence() {
        return this.getPersistence();
    }

    private get persistences(): Persistence[] {
        return [
            this.googleDrivePersistence,
            this.localStoragePersistence,
            this.localServerPersistence,
        ];
    }

    /**
     * @return {Persistence}
     */
    private getPersistence(persistenceName = this.persistenceName): Persistence {
        for (const persistence of this.persistences) {
            if (persistenceName === persistence.title) {
                return persistence;
            }
        }
        if (persistenceName && persistenceName.startsWith(LocalAndDistantPersistence.TITLE)) {
            const {localName, distantName} = LocalAndDistantPersistence.persistenceNames(persistenceName);
            const local = this.getPersistence(localName);
            const distant = this.getPersistence(distantName);
            if (local !== distant) {
                return new LocalAndDistantPersistence(this.httpClient, local, distant);
            } else {
                return local;
            }
        }

        throw new Error(`Persistence inconnue : ${persistenceName}`);
    }

    async connectToGoogleDrive(connectingCb?: (connecting: boolean) => any) {
        notify(`Connexion à Google Drive...`);
        connectingCb?.(true);
        const googleDrivePersistence = this.googleDrivePersistence;

        const isInit = await this.tryToInit(googleDrivePersistence, connectingCb);

        if (isInit) {
            notify(`Synchro avec ${googleDrivePersistence.title}...`);
            await sync(this.localStoragePersistence, googleDrivePersistence);

            this.prefsService.connectedToGoogleDrive = true;
            const newPersistence = new LocalAndDistantPersistence(this.httpClient, this.localStoragePersistence, googleDrivePersistence);
            this.persistenceName = newPersistence.title;

            const message = `Synchro terminée avec ${googleDrivePersistence.title}`;
            console.log(message);
            notify(message);

            connectingCb?.(false);
        }
    }

    private async tryToInit(googleDrivePersistence: SingleFilesGoogleDrivePersistence,
                            connectingCb?: (connecting: boolean) => any) {
        try {
            return await googleDrivePersistence.init();
        } catch (err) {
            alert('Erreur de connexion à Google Drive');
            console.error(err);
            throw err;
        } finally {
            connectingCb?.(false);
        }
    }

    get connectedToGoogleDrive(): boolean {
        return this.getCurrentPersistence().connectedToGoogleDrive;
    }

    disconnectFromGoogleDrive() {
        this.persistenceName = undefined;
        this.prefsService.connectedToGoogleDrive = false;
    }
}
