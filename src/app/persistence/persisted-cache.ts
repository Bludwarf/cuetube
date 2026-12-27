import {PersistedService} from './persisted-service';
import {inject} from '@angular/core';
import {PersistenceService} from './persistence.service';
import {Mapper} from './mapper';
import {Persistence} from '../../persistence';

export class PersistedCache<T, D> implements PersistedService {

    private cache: T[] = [];
    private persistenceService = inject(PersistenceService);
    private loaded = false;

    constructor(
        private persistenceGet: (persistence: Persistence) => Promise<D[]>,
        private persistencePost: (persistence: Persistence, dtos: D[]) => Promise<any>,
        private mapper: Mapper<T, D>,
        private reloadItem: (item: T) => T
    ) {
    }

    async load(): Promise<void> {
        if (!this.loaded) {
            const persistence = this.persistenceService.getCurrentPersistence();
            const dtoArray = await this.persistenceGet(persistence);
            this.cache = this.mapper.fromDtoArray(dtoArray);
            this.loaded = true;
        }
    }

    async get(): Promise<T[]> {
        await this.load();
        return this.cache;
    }

    async save() {
        const dtoArray = this.mapper.toDtoArray(this.cache);
        const persistence = this.persistenceService.getCurrentPersistence();
        await this.persistencePost(persistence, dtoArray);
        this.reload();
    }

    /**
     * Permet de rafraichir une Ressource Angular avec un simple reload, sans devoir marquer une détection de changement explicite.
     */
    reload() {
        for (let i = 0; i < this.cache.length; i++) {
            this.cache[i] = this.reloadItem(this.cache[i]);
        }
    }
}
