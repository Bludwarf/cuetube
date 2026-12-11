import {Track, TrackDto, trackFromDto, trackToDto} from '../track/track';
import {MBID} from '../musicbrainz/api';

/**
 * Différence avec la classe Disc créée en 2017 : on modélise un disque indépendamment de YouTube
 */
export class Disc {

    readonly tracks: Track[] = [];
    public performer?: string | null;
    public date?: string | null;
    /** Icône (petite taille) */
    public icon?: URL;
    /** Pochette (grande taille) */
    public cover?: URL;
    /** ID de la parution MusicBrainz */
    public releaseId?: MBID;

    constructor(
        public id: string,
        public title: string,
    ) {
    }

    static suggestId(title: string): string {
        return this.normalizeId(title);
    }

    static normalizeId(id: string): string {
        return id.replace(/ +/g, '_');
    }

    /**
     * Image du disque : le champ demandé, ou à défaut celui de la 1ère piste YouTube mappée, ou à défaut l'autre champ
     */
    static getImage(disc: Disc, field: 'icon' | 'cover', otherField?: 'icon' | 'cover'): URL | undefined {
        const discImage = disc[field];
        if (discImage) {
            return discImage;
        }

        if (disc.releaseId) {
            const baseUrl = `https://coverartarchive.org/release/${disc.releaseId}/front`;
            switch (field) {
                case 'cover':
                    return new URL(baseUrl);
                case 'icon':
                    return new URL(`${baseUrl}-250`);
            }
        }

        const firstYouTubeTrack = disc.tracks.find(track => track.yt)?.yt;
        const trackImage = firstYouTubeTrack?.[field];
        if (trackImage) {
            return trackImage;
        }

        if (otherField) {
            return Disc.getImage(disc, otherField);
        }

        return undefined; // TODO renvoyer une image par défaut
    }

    /** true si toutes les pistes sont mappées à une source externe (Internet Archive, YouTube, ...) */
    get playable(): boolean {
        return this.tracks.every(track => track.playable);
    }

    [Symbol.iterator]() {
        return this.tracks[Symbol.iterator]();
    }

    getTrackByNumber(trackNumber: number): Track {
        const found = this.tracks[trackNumber - 1];
        if (!found) {
            throw new Error(`Piste #${trackNumber} introuvable dans le disque ${this.title}`);
        }
        return found;
    }

    newTrack(title: string | null): Track {
        const track = new Track(this, this.tracks.length + 1, title);
        this.tracks.push(track);
        return track;
    }

}

export interface DiscDto {
    id: string;
    title: string;
    tracks: TrackDto[];
    performer?: string | null;
    date?: string | null;
    icon?: string | null;
    cover?: string | null;
    releaseId?: MBID;
}

export function discToDto(disc: Disc): DiscDto {
    return omitNullish({
        id: disc.id,
        title: disc.title,
        tracks: disc.tracks.map(track => trackToDto(track)),
        performer: disc.performer,
        date: disc.date,
        icon: disc.icon?.toString(),
        cover: disc.cover?.toString(),
        releaseId: disc.releaseId,
    });
}

export function discFromDto(dto: DiscDto): Disc {
    const disc = new Disc(dto.id, dto.title);
    disc.performer = dto.performer ?? undefined;
    disc.date = dto.date ?? undefined;
    if (dto.icon) {
        disc.icon = new URL(dto.icon);
    }
    if (dto.cover) {
        disc.cover = new URL(dto.cover);
    }
    if (dto.releaseId) {
        disc.releaseId = dto.releaseId;
    }
    dto.tracks.forEach((trackDto, index) => {
        disc.tracks.push(trackFromDto(disc, index + 1, trackDto));
    });
    return disc;
}

/** Retire les attributs null/undefined d'un objet pour ne pas les écrire dans le JSON */
export function omitNullish<T extends object>(obj: T): T {
    return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined && value !== null)) as T;
}
