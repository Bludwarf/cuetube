import {Track, TrackDto, trackFromDto, trackToDto} from '../track/track';
import {MBID} from '../musicbrainz/api';
import {YouTubeVideo} from '../../google/youtube/video';

export type ImageField = keyof Disc & ('icon' | 'cover' | 'originalCover');

/**
 * Différence avec la classe Disc créée en 2017 : on modélise un disque indépendamment de YouTube
 */
export class Disc {

    // Autres ID possibles pour ce disque
    public aliases: string[] = [];
    readonly tracks: Track[] = [];
    public performer?: string | null;
    public date?: string | null;

    /** Icône (petite taille, dans une liste) */
    public icon?: URL;

    /** Pochette (grande taille, pour affichage d'un élément principal unique) */
    public cover?: URL;

    /** Pochette originale (taille maximum, utilisé pour visualisation externe) */
    public originalCover?: URL;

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
     * @see https://musicbrainz.org/doc/Cover_Art_Archive/API
     */
    static getImage(disc: Disc, field: ImageField, otherField?: ImageField): URL | undefined {
        const discImage = disc[field];
        if (discImage) {
            return discImage;
        }

        if (disc.releaseId) {
            return this.getCoverArtArchiveImage(field, disc.releaseId);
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

    static getCoverArtArchiveImage(field: ImageField, releaseId: MBID): URL {
        const baseUrl = `https://coverartarchive.org/release/${releaseId}/front`;
        switch (field) {
            case 'originalCover':
                return new URL(baseUrl);
            case 'cover':
                return new URL(`${baseUrl}-1200`);
            case 'icon':
                return new URL(`${baseUrl}-250`);
        }
    }

    get iconOrCover(): URL | undefined {
        return Disc.getImage(this, 'icon', 'cover');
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

    equals(other: Disc): boolean {
        return this.id === other.id;
    }

    clone() {
        const clone = new Disc(this.id, this.title);
        clone.aliases = this.aliases;
        clone.tracks.push(...this.tracks);
        clone.performer = this.performer;
        clone.date = this.date;
        clone.icon = this.icon;
        clone.cover = this.cover;
        clone.originalCover = this.originalCover;
        clone.releaseId = this.releaseId;
        return clone;
    }
}

export interface DiscDto {
    id: string;
    aliases?: string[];
    title: string;
    tracks: TrackDto[];
    performer?: string | null;
    date?: string | null;
    icon?: string | null;
    cover?: string | null;
    originalCover?: string | null;
    releaseId?: MBID;
}

export function discToDto(disc: Disc): DiscDto {
    return omitNullish({
        id: disc.id,
        aliases: disc.aliases?.length ? disc.aliases : undefined,
        title: disc.title,
        tracks: disc.tracks.map(track => trackToDto(track)),
        performer: disc.performer,
        date: disc.date,
        icon: disc.icon?.toString(),
        cover: disc.cover?.toString(),
        originalCover: disc.originalCover?.toString(),
        releaseId: disc.releaseId,
    });
}

export function discFromDto(dto: DiscDto): Disc {
    const disc = new Disc(dto.id, dto.title);
    if (dto.aliases?.length) {
        disc.aliases = dto.aliases;
    }
    disc.performer = dto.performer ?? undefined;
    disc.date = dto.date ?? undefined;
    if (dto.icon) {
        disc.icon = new URL(dto.icon);
    }
    if (dto.cover) {
        disc.cover = new URL(dto.cover);
    }
    if (dto.originalCover) {
        disc.originalCover = new URL(dto.originalCover);
    }
    if (dto.releaseId) {
        disc.releaseId = dto.releaseId;
    }
    const videosById = new Map<string, YouTubeVideo>();
    const getOrCreateVideoById = (videoId: string) => {
        if (!videosById.has(videoId)) {
            videosById.set(videoId, new YouTubeVideo(videoId));
        }
        return videosById.get(videoId);
    };
    dto.tracks.forEach((trackDto, index) => {
        disc.tracks.push(trackFromDto(disc, index + 1, trackDto, getOrCreateVideoById));
    });
    return disc;
}

/** Retire les attributs null/undefined d'un objet pour ne pas les écrire dans le JSON */
export function omitNullish<T extends object>(obj: T): T {
    return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined && value !== null)) as T;
}
