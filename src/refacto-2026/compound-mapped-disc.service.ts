import {MappedDisc} from './mapped-disc';
import {Disc} from './disc';
import {inject, Injectable} from '@angular/core';
import {PersistedService} from './persisted-service';
import {YouTubeMappedDiscService} from './you-tube-mapped-disc.service';
import {InternetArchiveService} from '../app/internet-archive/internet-archive.service';
import {MappedDiscService} from './mapped-disc.service';
import {ExternalTrack} from './external-track';

// TODO on devrait passer par ce service plutôt que par mapped-disc.service.ts qui ne devrait pas être injecté directement
//  dans les composants
@Injectable({providedIn: 'root'})
export class CompoundMappedDiscService implements PersistedService {

    private readonly externalServices: MappedDiscService<ExternalTrack, any>[] = [
        inject(InternetArchiveService),
        inject(YouTubeMappedDiscService),
    ];

    async load(): Promise<void> {
        for (const service of this.externalServices) {
            await service.load();
        }
    }

    async save(): Promise<void> {
        for (const service of this.externalServices) {
            await service.save();
        }
    }

    // TODO où stocker le cache ? ici ou dans les fils ?
    setMappedDisc(discId: string, mappedDisc: MappedDisc) {
        for (const service of this.externalServices) {
            service.setMappedDisc(discId, mappedDisc);
        }
    }

    getMappedDisc(discId: string, disc: Disc): MappedDisc | undefined {
        return this.externalServices
            .map(service => service.getMappedDisc(discId, disc))
            .filter(Boolean)
            .reduce((merged, mappedDisc) => merged.merge(mappedDisc));
    }

}
