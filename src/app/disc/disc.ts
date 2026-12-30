import {Track, TrackDto, trackFromDto, trackToDto} from '../track/track';
import {MBID} from '../musicbrainz/api';
import {YouTubeVideo} from '../../google/youtube/video';
import {AlbumVideoTrack} from '../../google/youtube/track';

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
    const getOrCreateVideoById = createVideoLookup();
    dto.tracks.forEach((trackDto, index) => {
        disc.tracks.push(trackFromDto(disc, index + 1, trackDto, getOrCreateVideoById));
    });
    linkVideoSegments(disc);
    return disc;
}

export function frameAt(seconds: number): number {
    const frames = seconds * 75;
    // Corriger l'imprécision flottante à la frontière d'une trame avant de tronquer.
    return Math.floor(frames + frames * Number.EPSILON);
}

/** Relier les segments sans modifier les identifiants ni les positions de lecture sauvegardés. */
export function linkVideoSegments(disc: Disc) {
    const groups: Track[][] = [];
    const bySource = new Map<YouTubeVideo, Track[]>();
    for (let i = 0; i < disc.tracks.length;) {
        const first = disc.tracks[i].yt;
        if (!(first instanceof AlbumVideoTrack) || !first.video.id) {
            ++i;
            continue;
        }
        // Un retour en arrière termine la séquence. Des départs simultanés
        // restent ambigus : garder les groupes historiques pour A(0), alias(0), A(80).
        const run: Track[] = [];
        let increasing = true;
        let previous = -1;
        while (i < disc.tracks.length) {
            const yt = disc.tracks[i].yt;
            if (!(yt instanceof AlbumVideoTrack) || yt.video.id !== first.video.id) {
                break;
            }
            const frame = frameAt(yt.startSeconds);
            if (run.length && frame < previous) {
                break;
            }
            increasing &&= frame > previous;
            previous = frame;
            run.push(disc.tracks[i++]);
        }
        if (increasing && run.some(track => track.yt.video !== first.video)) {
            // Ne pas rattacher un segment ultérieur à une lecture précédant ce redémarrage.
            for (const track of run) {
                bySource.delete(track.yt.video);
            }
            groups.push(run);
            continue;
        }
        for (const track of run) {
            const yt = track.yt as AlbumVideoTrack;
            let group = bySource.get(yt.video);
            if (!group || frameAt(yt.startSeconds) <= frameAt((group.at(-1).yt as AlbumVideoTrack).startSeconds)) {
                group = [];
                groups.push(group);
                bySource.set(yt.video, group);
            }
            group.push(track);
        }
    }

    for (const group of groups) {
        const original = group[0].yt.video;
        if (original.tracks.length === group.length && group.every((t, i) => t.yt === original.tracks[i])) {
            continue;
        }
        const video = new YouTubeVideo(original.id);
        for (const track of group) {
            const segment = track.yt as AlbumVideoTrack;
            track.yt = new AlbumVideoTrack(video, segment.startSeconds);
            track.yt.legacyBareId = segment.legacyBareId;
        }
    }
}

/** Partager les segments d'une même vidéo au sein d'un disque et de son groupe historique. */
export function createVideoLookup() {
    const videos = new Map<string, YouTubeVideo>();
    return (input: string) => {
        const key = YouTubeVideo.sourceKey(input);
        if (!videos.has(key)) {
            videos.set(key, new YouTubeVideo(input));
        }
        return videos.get(key);
    };
}

/** Retire les attributs null/undefined d'un objet pour ne pas les écrire dans le JSON */
export function omitNullish<T extends object>(obj: T): T {
    return Object.fromEntries(Object.entries(obj).filter(([, value]) => value !== undefined && value !== null)) as T;
}
