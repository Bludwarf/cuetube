import {Injectable} from '@angular/core';
import {InternetArchiveTrack} from './track';
import {Metadata} from './metadata';
import {Disc} from '../disc/disc';

@Injectable({providedIn: 'root'})
export class InternetArchiveService {

    async getMetadata(folder: string): Promise<Metadata> {
        const url = InternetArchiveService.getUrl('metadata', folder);
        const response = await fetch(url);
        if (response.status !== 200) {
            throw new Error('HTTP ' + response.status);
        }

        return await response.json();
    }

    // doc "Permalinks" : https://archive.org/help/audio.php
    // On peut aussi lire les métadonnées avec : https://archive.org/metadata/${track.folder}
    static getUrl(type: string, folder: string, file?: string): URL {
        let url = `https://archive.org/${type}/${encodeURIComponent(folder)}`;
        if (file) {
            url += `/${encodeURIComponent(file)}`;
        }
        return new URL(url);
    }

    /**
     * Initialise les mappings Internet Archive par défaut, pour les pistes d'un disque qui n'en ont pas encore
     */
    initDefaultMappings(discId: string, disc: Disc): void {
        const defaultTracks = InternetArchiveService.getDefaultTracks(discId);
        for (const track of disc.tracks) {
            if (!track.ia && defaultTracks[track.index]) {
                track.ia = defaultTracks[track.index];
            }
        }
    }

    private static getDefaultTracks(discId: string): InternetArchiveTrack[] {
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

}
