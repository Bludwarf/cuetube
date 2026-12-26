import {inject, Injectable} from '@angular/core';
import {Persistence} from '../../persistence';
import {LocalStoragePersistence} from '../../persistence/LocalStoragePersistence';
import {getParameterByName, notify} from '../../utils/utils';
import {LocalStoragePrefsService} from '../local-storage-prefs.service';
import {SingleFilesGoogleDrivePersistence} from '../../google/SingleFilesGoogleDrivePersistence';

const PERSISTENCE = 'persistence';

@Injectable({providedIn: 'root'})
export class PersistenceService {
    readonly localStoragePersistence = inject(LocalStoragePersistence);
    private readonly googleDrivePersistence = inject(SingleFilesGoogleDrivePersistence);
    private readonly prefsService = inject(LocalStoragePrefsService);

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

        console.warn(`Persistence inconnue : ${persistenceName}. On bascule sur celle par défaut : ${this.localStoragePersistence.title}`);
        this.persistenceName = this.localStoragePersistence.title;
        return this.localStoragePersistence;
    }

    async connectToGoogleDrive() {
        notify(`Connexion à Google Drive...`);
        const googleDrivePersistence = this.googleDrivePersistence;

        const isInit = await this.tryToInit(googleDrivePersistence);

        if (isInit) {
            this.persistenceName = googleDrivePersistence.title;
            window.location.reload();
        }
    }

    private async tryToInit(googleDrivePersistence: SingleFilesGoogleDrivePersistence) {
        try {
            return await googleDrivePersistence.init();
        } catch (err) {
            alert('Erreur de connexion à Google Drive');
            console.error(err);
            throw err;
        }
    }

    get connectedToGoogleDrive(): boolean {
        return this.getCurrentPersistence().connectedToGoogleDrive;
    }

    async disconnectFromGoogleDrive() {
        const currentPersistence = this.getCurrentPersistence();
        await this.localStoragePersistence.postCollections(await currentPersistence.getCollections());
        await this.localStoragePersistence.postPlaylists(await currentPersistence.getPlaylists());

        this.persistenceName = undefined;
        window.location.reload();
    }
}
