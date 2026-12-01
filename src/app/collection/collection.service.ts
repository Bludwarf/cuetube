import Collection from '../../Collection';
import {inject, Injectable} from '@angular/core';
import {PersistenceService} from '../persistence/persistence.service';
import {PersistedService} from '../../refacto-2026/persisted-service';
import {NotFoundError} from '../../persistence';

@Injectable({providedIn: 'root'})
export class CollectionService implements PersistedService {

    private collections: Collection[] = [];
    private persistenceService = inject(PersistenceService);

    // Lancé uniquement au démarrage de l'appli
    async load(): Promise<void> {
        const persistence = this.persistenceService.getCurrentPersistence();
        const collectionDtos = await persistence.getCollections2026();
        this.collections = collectionDtos.map(dto => {
            const collection = new Collection(dto.name);
            collection.pushDiscIds(...dto.discIds);
            return collection;
        });
    }

    getCollections() {
        return this.collections;
    }

    getCollection(collectionName: string) {
        return this.collections.find(collection => collection.name === collectionName); // TODO cache
    }

    setCollections(collections: Collection[]) {
        this.collections = collections;
    }

    updateCollection(updatedCollection: Collection) {
        const index = this.findIndexOf(updatedCollection.name);
        if (index === -1) {
            throw new NotFoundError(`Collection introuvable : ${updatedCollection.name}`);
        }
        this.collections.splice(index, 1, updatedCollection);
    }

    private findIndexOf(collectionName: string): number {
        for (let i = 0; i < this.collections.length; i++) {
            const collection = this.collections[i];
            if (collection.name === collectionName) {
                return i;
            }
        }
        return -1;
    }

    async save() {
        const collectionsDto = this.collections.map(collection => ({
            name: collection.name,
            discIds: collection.discIds,
        }));
        const persistence = this.persistenceService.getCurrentPersistence();
        await persistence.postCollections2026(collectionsDto);
    }
}

export interface CollectionDto {
    name: string;
    discIds: string[];
}
