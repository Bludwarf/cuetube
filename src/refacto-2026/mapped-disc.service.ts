import {MappedDisc} from './mapped-disc';
import {ExternalTrack} from './external-track';
import {downloadFile} from '../utils/file-utils';
import {mapToJson, mapValues} from '../utils/map-utils';
import {Disc} from './disc';
import {inject} from '@angular/core';
import {PersistenceService} from '../app/persistence/persistence.service';
import {Persistence} from '../persistence';
import {PersistedService} from './persisted-service';

export abstract class MappedDiscService<E extends ExternalTrack, J> implements PersistedService {

    private readonly mappedDiscsByIdCache: Map<string, MappedDisc> = new Map();
    protected readonly persistenceService = inject(PersistenceService);

    // Lancé uniquement au démarrage de l'appli
    abstract load(): Promise<void>;

    getMappedDisc(discId: string, disc: Disc): MappedDisc | undefined {
        if (!this.mappedDiscsByIdCache.has(discId)) {
            const mappedDisc = this.mapDisc(discId, disc);
            this.mappedDiscsByIdCache.set(discId, mappedDisc);
        }
        return this.mappedDiscsByIdCache.get(discId);
    }

    private mapDisc(discId: string, disc: Disc): MappedDisc {
        const externalTracks = this.getExternalTracks(discId);
        if (externalTracks.length) {
            return MappedDisc.fromExternalTracks(disc, externalTracks);
        } else {
            return MappedDisc.withoutMappings(disc);
        }
    }

    protected abstract getExternalTracks(discId: string): E[];

    setMappedDisc(discId: string, mappedDisc: MappedDisc) {
        this.mappedDiscsByIdCache.set(discId, mappedDisc);
    }

    protected toJson(mappedDisc: MappedDisc): J[] {
        const jsonDiscMapping: J[] = [];
        let notMappedFound = false;
        for (const track of mappedDisc.disc.tracks) {
            const mappedTracks = mappedDisc.getMappedTracks(track.index);
            for (const mappedTrack of mappedTracks) {
                const jArray = this.mappedTrackToJson(mappedTrack);
                if (jArray.length === 0) {
                    notMappedFound = true;
                } else if (notMappedFound) {
                    throw new Error(`TODO : il faudrait stocker un Record plutôt qu'un Array pour éviter cette erreur`); // TODO
                }
                jsonDiscMapping.push(...jArray);
            }
        }
        return jsonDiscMapping;
    }

    protected abstract mappedTrackToJson(mappedTrack: ExternalTrack): J[];

    async save(): Promise<void> {
        const persistence = this.persistenceService.getCurrentPersistence();
        const jsonValues = mapValues(this.mappedDiscsByIdCache, mappedDisc => this.toJson(mappedDisc));
        await this.saveValues(jsonValues, persistence);
    }

    changeDiscId(discId: string, newDiscId: string) {
        if (this.mappedDiscsByIdCache.has(discId)) { // On ne fait rien si absent, car c'est juste un cache
            this.mappedDiscsByIdCache.set(newDiscId, this.mappedDiscsByIdCache.get(discId));
            this.removeDisc(discId);
        }
    }

    removeDisc(discId: string) {
        this.mappedDiscsByIdCache.delete(discId);
    }

    protected abstract saveValues(jsonValues: Record<string, J[]>, persistence: Persistence): Promise<void>;

    export() {
        downloadFile('disc-mappings.json', mapToJson(this.mappedDiscsByIdCache, mappedDisc => this.toJson(mappedDisc)));
    }
}
