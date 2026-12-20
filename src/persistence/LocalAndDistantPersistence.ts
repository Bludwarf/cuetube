import {Persistence, sync, SyncState} from '../persistence';
import {DiscDto} from '../app/disc/disc';
import {CollectionDto} from '../app/collection/collection.service';
import {PlaylistDto} from '../app/playlist/playlist-mapper';

/**
 * Persistance pour augmenter largement les perfs d'une persistance distante avec une persistance locale.
 * Tout est lu localement.
 * Tout est écrit localement d'abord puis à distance en parallèle.
 */
export class LocalAndDistantPersistence<L extends Persistence,
    D extends Persistence> extends Persistence {

    constructor(public readonly local: L, public readonly distant: D) {
        super();
    }

    get title(): string {
        return `${LocalAndDistantPersistence.TITLE}('${this.local.title}', '${this.distant.title}')`;
    }

    get connectedToGoogleDrive(): boolean {
        return this.local.connectedToGoogleDrive || this.distant.connectedToGoogleDrive;
    }

    public static readonly TITLE = 'LocalAndDistant';

    static persistenceNames(persistenceName: string): { localName: string, distantName: string } {
        const m = /LocalAndDistant\((.+)\)/.exec(persistenceName);
        if (m) {
            const params = m[1].trim().split(/\s*,\s*/);
            return {
                localName: params[0].slice(1, -1),
                distantName: params[1].slice(1, -1),
            };
        } else {
            throw new Error(`Nom de persistence invalide : ${persistenceName}`);
        }
    }

    async init(): Promise<boolean> {
        const distantWasInit = await this.distant.init();
        const localWasInit = await this.local.init();
        await this.setLocalFromDistant();
        return distantWasInit && localWasInit;
    }

    /**
     * Synchronise le local avec le distant.
     * Un seul appel lent vers le distant : son syncState.json ;
     * Disques.json / Collections.json ne sont téléchargés que s'ils ont été modifiés.
     */
    private async setLocalFromDistant(): Promise<void> {
        console.group(`Initialisation locale depuis le distant...`);
        await sync(this.local, this.distant);

        // TODO Tant que sync ne marche pas pourquoi les playlists, on écrase les locales
        await this.local.postPlaylists([]);

        const syncState = await this.local.getSyncState();
        await this.local.saveSyncState(syncState);
        console.log(`Initialisation locale depuis le distant terminée`);
        console.groupEnd();
    }

    getDiscs(): Promise<Record<string, DiscDto>> {
        return this.local.getDiscs();
    }

    async postDiscs(jsonDiscs: Record<string, DiscDto>): Promise<void> {
        await this.distant.postDiscs(jsonDiscs);
        await this.local.postDiscs(jsonDiscs);
    }

    async getCollections(): Promise<CollectionDto[]> {
        return this.getArray(
            p => p.getCollections(),
            (p, distantCollections) => p.postCollections(distantCollections),
        );
    }

    private async getArray<T>(
        get: (persistence: Persistence) => Promise<Array<T>>,
        post: (persistence: Persistence, data: Array<T>) => Promise<any>,
    ): Promise<Array<T>> {
        const localData = await get(this.local);
        if (localData && localData.length) {
            return localData;
        }
        // Lu d'abord en local ; si absent, on récupère du distant et on sauvegarde en local
        const distantData = await get(this.distant);
        if (distantData && distantData.length) {
            await post(this.local, distantData);
        }
        return distantData ?? [];
    }

    async postCollections(collections: CollectionDto[]): Promise<void> {
        await this.distant.postCollections(collections);
        await this.local.postCollections(collections);
    }

    getSyncState(): Promise<SyncState> {
        return this.local.getSyncState();
    }

    saveSyncState(syncState: SyncState): Promise<void> {
        return this.local.saveSyncState(syncState);
    }

    protected loadSyncState(): Promise<SyncState> {
        throw new Error(`Cette persistence ne possède pas d'état de synchro propre`);
    }

    async getPlaylists(): Promise<PlaylistDto[]> {
        return this.getArray(
            p => p.getPlaylists(),
            (p, distantPlaylists) => p.postPlaylists(distantPlaylists),
        );
    }

    async postPlaylists(playlists: PlaylistDto[]): Promise<void> {
        await this.distant.postPlaylists(playlists);
        await this.local.postPlaylists(playlists);
    }
}
