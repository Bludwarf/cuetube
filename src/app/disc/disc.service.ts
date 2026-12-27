import {inject, Injectable} from '@angular/core';
import {Disc, DiscDto, discFromDto, discToDto} from './disc';
import {NotFoundError} from '../../persistence';
import {downloadFile} from '../../utils/file-utils';
import {mapToJson, mapValues} from '../../utils/map-utils';
import {InternetArchiveService} from '../internet-archive/internet-archive.service';
import {GistService} from '../github/gist.service';
import {PersistedService} from '../persistence/persisted-service';
import {NotifyService} from '../notify.service';

@Injectable({providedIn: 'root'})
export class DiscService implements PersistedService {

    private discsById: Map<string, Disc>;
    private gistService = inject(GistService);
    private internetArchiveService = inject(InternetArchiveService);
    private readonly notifyService = inject(NotifyService);

    // Lancé uniquement au démarrage de l'appli
    async load(): Promise<void> {
        const discsJson = await this.gistService.getDiscsJson();
        const discDtosById = JSON.parse(discsJson) as Record<string, DiscDto>;

        if (this.discsById) {
            throw new Error(`load avec que déjà load`);
        }
        this.discsById = new Map();
        for (const discId in discDtosById) {
            const disc = discFromDto(discDtosById[discId]);
            this.internetArchiveService.initDefaultMappings(disc.id, disc);
            this.discsById.set(disc.id, disc);

            for (const alias of disc.aliases) {
                this.discsById.set(alias, disc);
            }
        }
    }

    reload() {
        const discsIds = this.discsById.values();
        for (const disc of discsIds) {
            this.discsById.set(disc.id, disc.clone());
        }
    }

    getDisc(id: string, askToCreate?: boolean, throwError?: true): Disc;
    getDisc(id: string, askToCreate?: boolean, throwError?: false): Disc | undefined;
    getDisc(id: string, askToCreate = false, throwError = true): Disc | undefined {
        if (!this.discsById.has(id)) {
            if (askToCreate) {
                const title = prompt(`Le disque ${id} n'existe pas. Saisis son titre pour le créer.`, id);
                if (title) {
                    const disc = new Disc(id, title);
                    this.discsById.set(id, disc);
                    return disc;
                }
            }
            if (throwError) {
                throw new NotFoundError(`Disque ${id} introuvable`);
            }
        }
        return this.discsById.get(id);
    }

    getDiscIds(): string[] {
        return [...this.discsById.keys()];
    }

    setDisc(disc: Disc, checkIfAlreadyExists = false) {
        if (checkIfAlreadyExists && this.discsById.has(disc.id)) {
            alert(`Le disque ${disc.id} existe déjà.`);
            return;
        }
        this.discsById.set(disc.id, disc);
    }

    /** @return l'id du 1er disque dont une piste est mappée à cette vidéo YouTube */
    getDiscIdByYouTubeVideoId(videoId: string): string | undefined {
        for (const disc of this.discsById.values()) {
            for (const track of disc.tracks) {
                if (track.yt?.video.id === videoId) {
                    return disc.id;
                }
            }
        }
        return undefined;
    }

    async save() {
        const jsonDiscs = mapValues(this.discsById, disc => discToDto(disc));
        await this.gistService.updateDiscsJson(JSON.stringify(jsonDiscs));
        this.notifyService.success('Disques sauvegardés');
    }

    export() {
        downloadFile('discs.json', mapToJson(this.discsById, disc => discToDto(disc)));
    }

    changeDiscId(discId: string, newDiscId: string) {
        const disc = this.discsById.get(discId);
        if (!disc) {
            throw new Error(`Aucun disque à l'ID ${discId}`);
        }
        disc.id = newDiscId;
        this.discsById.set(newDiscId, disc);
        this.removeDisc(discId);
    }

    removeDisc(discId: string) {
        this.discsById.delete(discId);
    }

}
