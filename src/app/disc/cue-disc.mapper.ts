import {CueDisc} from '../../cue-disc';
import {AlbumVideoTrack, SingleVideoTrack, YouTubeTrack} from '../../google/youtube/track';
import {YouTubeVideo} from '../../google/youtube/video';
import {InternetArchiveTrack} from '../internet-archive/track';
import {Disc, frameAt} from './disc';

/**
 * Mapping entre l'ancien modèle CueDisc (format CUE, 2017) et le nouveau modèle Disc.
 * Le CueDisc n'est plus persisté : il n'existe que pour l'application et la rétrocompatibilité
 * avec les composants historiques, alimentés depuis la persistence via ce mapping.
 */

/** Convertit un CueDisc (format CUE) en Disc */
export function cueDiscToDisc(cue: CueDisc): Disc {
    const first = cue.files[0];
    const id = cue.title?.trim() ? cue.title : cue._id?.trim() || first?.videoId
        || archiveFromName(first?.name)?.folder || first?.tracks[0]?.title?.trim() || 'Untitled';
    const disc = new Disc(Disc.suggestId(id), cue.title ?? '');
    if (cue.performer) {
        disc.performer = cue.performer;
    }
    if (cue.date) {
        disc.date = cue.date;
    }

    for (const file of cue.files) {
        const video = file.videoId ? new YouTubeVideo(file.videoId) : undefined;
        const archive = archiveFromName(file.name);
        for (const track of file.tracks) {
            const newTrack = disc.newTrack(track.title);
            if (video) {
                const start = getTime(track);
                newTrack.yt = file.tracks.length > 1 || start > 0
                    ? new AlbumVideoTrack(video, start)
                    : new SingleVideoTrack(video);
            } else if (archive) {
                newTrack.ia = archive;
            }
        }
    }

    return disc;
}

/** Convertit un Disc en CueDisc (rétrocompatibilité avec les composants historiques) */
export function discToCueDisc(disc: Disc, target: 'player' | 'editor' = 'player'): CueDisc {
    const cue = new CueDisc();
    cue.id = disc.id;
    cue.title = disc.title;
    if (disc.performer) {
        cue.performer = disc.performer;
    }
    if (disc.date) {
        cue.date = disc.date;
    }

    // Les indices historiques du lecteur sont indépendants des segments de lecture.
    const filesBySource = new Map<string, CueDisc.File>();
    const playbackByVideo = new Map<YouTubeVideo, CueDisc.Track[]>();
    let previousVideo: YouTubeVideo;
    let previousFrame: number;
    const legacyFiles = target === 'player' && disc.tracks.some(t => t.yt && (!t.yt.video.id || t.yt.legacyBareId))
        ? new Map<string | null, CueDisc.Track[]>() : undefined;
    for (const track of disc.tracks) {
        const yt: YouTubeTrack | undefined = track.yt;
        if (!yt && target === 'player') {
            continue; // les pistes non YouTube (Internet Archive...) n'ont pas de vidéo dans le player historique
        }
        const id = yt?.video.id;
        const input = yt?.legacyBareId ?? yt?.video.input;
        const frame = yt instanceof AlbumVideoTrack ? frameAt(yt.startSeconds) : 0;
        const source = target === 'player' ? YouTubeVideo.sourceKey(input) : undefined;
        // Un FILE par suite de segments adjacents, jamais de tri ni de fusion de deux morceaux complets.
        const video = id && yt instanceof AlbumVideoTrack ? yt.video : undefined;
        let file = target === 'player' ? filesBySource.get(source)
            : video && previousVideo === video && frame > previousFrame ? cue.files.at(-1) : undefined;
        previousVideo = video;
        previousFrame = frame;
        if (!file) {
            file = cue.newFile();
            file.name = id ? yt.video.url.href : target === 'editor' ? archiveName(track.ia) : '';
            if (target === 'editor' && yt && !id) {
                file.invalidVideoInput = yt.video.input;
                file.archiveFallback = file.name || undefined;
            }
            if (source !== undefined) {
                filesBySource.set(source, file);
            }
        }
        const cueTrack = file.newTrack();
        cueTrack.title = track.title ?? undefined;
        if (target === 'player' && id) {
            if (video && !playbackByVideo.has(video)) {
                playbackByVideo.set(video, []);
            }
            cueTrack.playbackTracks = video ? playbackByVideo.get(video) : [];
            cueTrack.playbackTracks.push(cueTrack);
        }
        if (legacyFiles) {
            const key = YouTubeVideo.legacyId(input);
            if (!legacyFiles.has(key)) {
                legacyFiles.set(key, []);
            }
            legacyFiles.get(key).push(cueTrack);
        }
        if (yt instanceof AlbumVideoTrack && (id || !file.name)) {
            cueTrack.indexes[0].time = new cuesheet.Time(Math.floor(frame / 4500), Math.floor(frame / 75) % 60, frame % 75);
        }
    }

    if (legacyFiles) {
        cue.legacyPlayerFiles = Array.from(legacyFiles.values());
    }
    return cue;
}

function archiveName(archive?: InternetArchiveTrack): string {
    return archive?.playable ? archive.downloadUrl.href : '';
}

/** Ne reconnaître que les liens de téléchargement produits par l'éditeur. */
function archiveFromName(name: string): InternetArchiveTrack | undefined {
    const match = /^https:\/\/archive\.org\/download\/([^/]+)\/([^/]+)$/.exec(name);
    if (match) {
        try {
            const archive = new InternetArchiveTrack(decodeURIComponent(match[1]), decodeURIComponent(match[2]));
            if (archiveName(archive) === name) {
                return archive;
            }
        } catch {
            // Un chemin contenant un échappement invalide reste un simple nom de fichier.
        }
    }
}

export function getTime(track: CueDisc.Track): number {
    const index = track.indexes[0];
    return index.time.min * 60 + index.time.sec + index.time.frame / 75; // TODO à factoriser (3 occurences)
}
