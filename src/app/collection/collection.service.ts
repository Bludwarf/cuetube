import Collection from '../../Collection';
import {inject, Injectable} from '@angular/core';
import {PersistenceService} from '../persistence/persistence.service';
import {PersistedService} from '../persistence/persisted-service';
import {NotFoundError} from '../../persistence';

@Injectable({providedIn: 'root'})
export class CollectionService implements PersistedService {

    private collections: Collection[] = [];
    private persistenceService = inject(PersistenceService);

    // Lancé uniquement au démarrage de l'appli
    async load(): Promise<void> {
        const persistence = this.persistenceService.getCurrentPersistence();
        const collectionDtos = await persistence.getCollections();
        this.collections = collectionDtos.map(dto => {
            const collection = new Collection(dto.name);
            collection.pushDiscIds(...dto.discIds);
            return collection;
        });
    }

    reload() {
        for (let i = 0; i < this.collections.length; i++) {
            this.collections[i] = this.collections[i].clone();
        }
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
        const index = this.requireIndexOf(updatedCollection.name);
        this.collections.splice(index, 1, updatedCollection);
    }

    private requireIndexOf(collectionName: string) {
        const index = this.findIndexOf(collectionName);
        if (index === -1) {
            throw new NotFoundError(`Collection introuvable : ${collectionName}`);
        }
        return index;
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
        await persistence.postCollections(collectionsDto);
    }

    changeCollectionName(name: string, newName: string) {
        const existingCollection = this.getCollection(name);
        if (!existingCollection) {
            throw new Error(`Aucun disque à l'ID ${name}`);
        }
        existingCollection.name = newName;
    }

    removeCollection(name: string) {
        const index = this.requireIndexOf(name);
        this.collections.splice(index, 1);
    }

    async getOrCreateCollection(collectionName: string): Promise<Collection> {
        let collection = this.getCollection(collectionName);
        if (!collection) {
            collection = new Collection(collectionName);
            this.collections.push(collection);
            await this.save();
        }
        return collection;
    }

    async saveCollectionDiscIds(collectionName: string, discIds: string[]): Promise<string[]> {
        const collection = await this.getOrCreateCollection(collectionName);
        collection.discIds = discIds;
        await this.save();
        return discIds;
    }

    async deleteCollection(collectionName: string): Promise<void> {
        this.removeCollection(collectionName);
        await this.save();
    }
}

export interface CollectionDto {
    name: string;
    discIds: string[];
}
