import {Injectable} from '@angular/core';
import {MappedDiscService} from '../../refacto-2026/mapped-disc.service';
import {InternetArchiveTrack} from './track';
import {MappedDisc} from '../../refacto-2026/mapped-disc';
import {Persistence} from '../../persistence';

@Injectable({providedIn: 'root'}) // TODO ligne à supprimer (cf. Compound...)
export class InternetArchiveService extends MappedDiscService<InternetArchiveTrack, JsonDiscMapping> {

    // Uniquement les mappings chargés, pas ceux modifiés par la suite
    private jsonDiscMappings: Record<string, JsonDiscMapping>;

    async load(): Promise<void> {
        const persistence = this.persistenceService.getCurrentPersistence();
        this.jsonDiscMappings = await persistence.getInternetArchiveDiscMappings();
        console.log(this.jsonDiscMappings);
    }

    protected getExternalTracks(discId: string): InternetArchiveTrack[] {

        // TODO revoir le format des données : on peut avoir des trous => utiliser plutôt Map dans le code et Record en JSON
        const jsonDiscMapping: JsonDiscMapping = this.jsonDiscMappings[discId];
        console.log('JSON missed');
        if (jsonDiscMapping) {
            return this.mapToInternetArchiveTracks(jsonDiscMapping);
        }

        if (discId === 'Minecraft_Volume_Alpha') {
            const folder = 'gs_c418-minecraft-volume-alpha';
            // Noms de fichier non encodés
            const files = [
                '1-01 Key.mp3',
                '1-02 Door.mp3',
                '1-03 Subwoofer Lullaby.mp3',
                '1-04 Death.mp3',
                '1-05 Living Mice.mp3',
                '1-06 Moog City.mp3',
                '1-07 Haggstrom.mp3',
                '1-08 Minecraft.mp3',
                '1-09 Oxygène.mp3',
                '1-10 Équinoxe.mp3',
                '1-11 Mice on Venus.mp3',
            ];
            return files.map(file => new InternetArchiveTrack(folder, file));
        }
        // TODO Pour démons et manants, on n'a pas l'audio, mais la pochette : https://archive.org/details/demonsetmanantspc/
        // TODO idem les Sims (thumb) : https://dn720309.ca.archive.org/0/items/the-sims-complete-soundtrack-collection-20210822-t-072554-z-001/The%20Sims%20Complete%20Soundtrack%20Collection_thumb.jpg
        // TODO idem les Sims (cover) : https://dn720309.ca.archive.org/0/items/the-sims-complete-soundtrack-collection-20210822-t-072554-z-001/The%20Sims%20Complete%20Soundtrack%20Collection.jpg

        if (discId === 'The_Sims') {
            const folder = 'simsmusic';
            // Noms de fichier non encodés
            const files = [
                // Tableau Internet Archive : Track 	File Name 	Title 	Artist 	Game Section
                '001build1.mp3', // 1 	build1 	Under Construction (New Beginnings) 	Jerry Martin 	Build mode
                '002build2.mp3', // 2 	build2 	Buying Lumber (Bittersweet) 	Jerry Martin 	Build mode
            ];
            return files.map(file => new InternetArchiveTrack(folder, file));
        }

        return [];
    }

    protected toJson(mappedDisc: MappedDisc): JsonDiscMapping {
        const jsonDiscMapping: JsonDiscMapping = [];
        for (let trackIndex = 0; trackIndex < mappedDisc.mappedTracksByTrackIndex.length; trackIndex++) {
            const mappedTracks = mappedDisc.mappedTracksByTrackIndex[trackIndex];
            for (const mappedTrack of mappedTracks) {
                if (mappedTrack instanceof InternetArchiveTrack) {
                    jsonDiscMapping.push({
                        folder: mappedTrack.folder,
                        file: mappedTrack.file,
                    });
                }
            }
        }
        return jsonDiscMapping;
    }

    protected async saveValues(jsonDiscMappings: Record<string, JsonDiscMapping>, persistence: Persistence): Promise<void> {
        // TODO attention c'est chaud comme gestion : il en faut pas avoir plusieurs onglets ouverts avec des données différentes; il faudrait plutôt relire la persistence avec de sauvegarder => tout simplement faire un patch ?
        const allJsonDiscMappings = {
            ...this.jsonDiscMappings,
            ...jsonDiscMappings,
        };
        await persistence.postInternetArchiveDiscMappings(allJsonDiscMappings);
    }

    private mapToInternetArchiveTracks(jsonDiscMapping: JsonDiscMapping) {
        return jsonDiscMapping.map(({file, folder}) => new InternetArchiveTrack(folder, file));
    }
}

export type JsonDiscMapping = Array<{ folder: string, file: string }>;
