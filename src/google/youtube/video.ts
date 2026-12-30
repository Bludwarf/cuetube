import {getParameterByName} from '../../utils/utils';
import {AlbumVideoTrack} from './track';

// TODO vérifier ce qu'on peut déplacer de /src/yt-helper.ts vers ici

export class YouTubeVideo {

    readonly id: string;
    /** Conserver les anciennes valeurs invalides pour les corriger sans les écraser à la sauvegarde. */
    readonly input: string;

    constructor(value: string) {
        this.id = YouTubeVideo.normalizeId(value) ?? '';
        this.input = this.id || value || '';
    }

    get playable(): boolean {
        return !!this.id && !this.disabledByYouTube;
    }

    get url(): URL {
        return new URL(`https://www.youtube.com/watch?v=${this.id}`);
    }

    /**
     * @see background
     */
    get icon(): URL {
        return YouTubeVideo.getIcon(this.id);
    }

    /**
     * L'image de la vidéo en grande taille pour un fond d'écran
     * @return {string}
     * @see icon
     */
    get background(): URL {
        return this.getImgUrl('hqdefault');
    }

    disabledByYouTube: boolean;

    /** Fixé dès qu'on a trouvé la vidéo sur YouTube */
    duration: number;

    readonly tracks: AlbumVideoTrack[] = [];

    static sourceUrl(value: string): URL | undefined {
        if (!value || !URL.canParse(value)) {
            return;
        }
        const url = new URL(value);
        if (!/^https?:$/.test(url.protocol)) {
            return;
        }
        if (/(^|\.)youtube\.com$/.test(url.hostname) && /^\/watch\/?$/.test(url.pathname)) {
            return url;
        }
        // Les anciennes versions ont parfois utilisé l'adresse de l'éditeur comme source.
        if (/\/edit-cue\/?$/.test(url.pathname) && url.searchParams.get('id') && url.searchParams.has('v')) {
            const watch = new URL('https://www.youtube.com/watch');
            for (const id of url.searchParams.getAll('v')) {
                watch.searchParams.append('v', id);
            }
            return watch;
        }
    }

    private static isId(value: string): boolean {
        return !!value && value !== 'null' && value !== 'undefined' && /^[\w-]+$/.test(value);
    }

    static getVideoIdFromUrl(url: string): string | null {
        const ids = this.sourceUrl(url)?.searchParams.getAll('v');
        return ids?.length === 1 && this.isId(ids[0]) ? ids[0] : null;
    }

    static normalizeId(value: string): string | null {
        const input = value?.trim();
        return this.isId(input) ? input : this.getVideoIdFromUrl(input);
    }

    /** Clé de regroupement de l'ancien lecteur, jamais utilisée comme ID de lecture. */
    static legacyId(input: string): string | null {
        if (input?.includes('://')) {
            try {
                return getParameterByName('v', input);
            } catch {
                // Un échappement invalide reste un groupe distinct.
            }
        }
        return input;
    }

    /** Séparer aussi les liens qui partageaient une clé historique mais désignent des vidéos différentes. */
    static sourceKey(input: string): string {
        return JSON.stringify([this.legacyId(input), this.normalizeId(input) ?? input]);
    }

    static getIcon(videoId: string): URL {
        return YouTubeVideo.getImgUrl(videoId, 'default');
    }

    private static getImgUrl(videoId: string, name: string): URL {
        return new URL(`https://img.youtube.com/vi/${videoId}/${name}.jpg`);
    }

    private getImgUrl(name: string): URL {
        return YouTubeVideo.getImgUrl(this.id, name);
    }

    toString() {
        return `v=${this.id}`;
    }

    /**
     * Par défaut : 1ère piste si avant disque, dernière si après
     */
    getTrackAt(time: number): AlbumVideoTrack {
        for (const track of this.tracks) {
            if (time <= track.endSeconds) {
                return track;
            }
        }
        return this.tracks[this.tracks.length - 1];
    }

}

