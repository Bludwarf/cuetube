import {inject, Injectable} from '@angular/core';
import {Disc as Disc2026, Disc} from './disc';
import {NotFoundError} from '../persistence';
import {downloadFile} from '../utils/file-utils';
import {mapToJson, mapValues} from '../utils/map-utils';
import {PersistenceService} from '../app/persistence/persistence.service';
import {PersistedService} from './persisted-service';

@Injectable({providedIn: 'root'})
export class DiscService implements PersistedService {

    private discsById: Map<string, Disc>;
    private persistenceService = inject(PersistenceService);

    // Lancé uniquement au démarrage de l'appli
    async load(): Promise<void> {
        const persistence = this.persistenceService.getCurrentPersistence();
        const discDtosById = await persistence.getDiscs2026();

        if (this.discsById) {
            throw new Error(`load avec que déjà load`);
        }
        this.discsById = new Map();
        for (const discId in discDtosById) {
            const discDto = discDtosById[discId];
            const disc = this.createDisc(discDto);
            this.discsById.set(discId, disc);
        }
    }

    private createDisc(jsonDisc: DiscDto): Disc {
        const disc = new Disc2026(jsonDisc.title);
        disc.performer = jsonDisc.performer;
        disc.date = jsonDisc.date;
        if (jsonDisc.icon) {
            disc.icon = new URL(jsonDisc.icon);
        }
        if (jsonDisc.cover) {
            disc.cover = new URL(jsonDisc.cover);
        }
        for (const trackTitle of jsonDisc.tracks) {
            disc.newTrack(trackTitle);
        }
        return disc;
    }

    getDisc(id: string, askToCreate = false): Disc {
        if (!this.discsById.has(id)) {
            if (askToCreate) {
                const title = prompt(`Le disque ${id} n'existe pas. Saisis son titre pour le créer.`, id);
                if (title) {
                    const disc = new Disc(title);
                    this.discsById.set(id, disc);
                    return disc;
                }
            }
            throw new NotFoundError(`Disque ${id} introuvable`);
        }
        return this.discsById.get(id);
    }

    getDiscIds(): string[] {
        return [...this.discsById.keys()];
    }

    // TODO c'est embêtant d'avoir à faire cette méthode, juste parce qu'on ne veut pas mettre d'id dans Disc => comment faire autrement ?
    getDiscId(searchedDisc: Disc) {
        for (const [discId, disc] of this.discsById) {
            if (disc === searchedDisc) {
                return discId;
            }
        }
        throw new NotFoundError(`Disque introuvable`);
    }

    setDisc(discId: string, disc: Disc) {
        if (!discId) {
            throw new Error(`discId obligatoire`);
        }
        // TODO confirmer si remplacement ?
        this.discsById.set(discId, disc);
    }

    async save() {
        const persistence = this.persistenceService.getCurrentPersistence();
        const jsonDiscs = mapValues(this.discsById, disc => this.toDto(disc));
        await persistence.postDiscs2026(jsonDiscs);
    }

    private toDto(disc: Disc): DiscDto {
        return {
            title: disc.title,
            performer: disc.performer,
            date: disc.date,
            icon: disc.icon?.toString(),
            cover: disc.cover?.toString(),
            tracks: disc.tracks.map(track => track.title),
        };
    }

    export() {
        downloadFile('discs.json', mapToJson(this.discsById, disc => this.toDto(disc)));
    }

    changeDiscId(discId: string, newDiscId: string) {
        if (!this.discsById.has(discId)) {
            throw new Error(`Aucun disque à l'ID ${discId}`);
        }
        this.discsById.set(newDiscId, this.discsById.get(discId));
        this.removeDisc(discId);
    }

    removeDisc(discId: string) {
        this.discsById.delete(discId);
    }
}

export interface DiscDto {
    title: string;
    performer?: string;
    date?: string;
    icon?: string;
    cover?: string;
    tracks: Array<string | null>; // null si piste sans titre
}
