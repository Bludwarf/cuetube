import {CueDisc} from '../../cue-disc';
import {AlbumVideoTrack, SingleVideoTrack, YouTubeTrack} from '../../google/youtube/track';
import {YouTubeVideo} from '../../google/youtube/video';
import {Disc} from './disc';

/**
 * Mapping entre l'ancien modèle CueDisc (format CUE, 2017) et le nouveau modèle Disc.
 * Le CueDisc n'est plus persisté : il n'existe que pour l'application et la rétrocompatibilité
 * avec les composants historiques, alimentés depuis la persistence via ce mapping.
 */

/** Convertit un CueDisc (format CUE) en Disc */
export function cueDiscToDisc(cue: CueDisc): Disc {
    const disc = new Disc(Disc.suggestId(cue.title), cue.title);
    if (cue.performer) {
        disc.performer = cue.performer;
    }
    if (cue.date) {
        disc.date = cue.date;
    }

    for (const file of cue.files) {
        const video = new YouTubeVideo(file.videoId);
        const multiTrackVideo = file.tracks.length > 1;
        for (const track of file.tracks) {
            const newTrack = disc.newTrack(track.title);
            // Un album d'une seule piste peut commencer au milieu de la vidéo.
            const start = getTime(track);
            newTrack.yt = multiTrackVideo || start > 0
                ? new AlbumVideoTrack(video, start)
                : new SingleVideoTrack(video);
        }
    }

    return disc;
}

/** Convertit un Disc en CueDisc (rétrocompatibilité avec les composants historiques) */
export function discToCueDisc(disc: Disc): CueDisc {
    const cue = new CueDisc();
    cue.id = disc.id;
    cue.title = disc.title;
    if (disc.performer) {
        cue.performer = disc.performer;
    }
    if (disc.date) {
        cue.date = disc.date;
    }

    const filesByVideoId = new Map<string, CueDisc.File>();
    for (const track of disc.tracks) {
        const yt: YouTubeTrack | undefined = track.yt;
        if (!yt) {
            continue; // les pistes non YouTube (Internet Archive...) n'ont pas de vidéo dans le player historique
        }
        let file = filesByVideoId.get(yt.video.id);
        if (!file) {
            file = cue.newFile();
            file.videoId = yt.video.id;
            filesByVideoId.set(yt.video.id, file);
        }
        const cueTrack = file.newTrack();
        cueTrack.title = track.title ?? undefined;
        if (yt instanceof AlbumVideoTrack) {
            // Arrondir avant de séparer les secondes pour conserver les 75 images par seconde du CUE.
            const frames = Math.round(yt.startSeconds * 75);
            const seconds = Math.floor(frames / 75);
            cueTrack.indexes[0].time = new cuesheet.Time(Math.floor(seconds / 60), seconds % 60, frames % 75);
        }
    }

    return cue;
}

export function getTime(track: CueDisc.Track): number {
    // INDEX 00 est le prégap, INDEX 02 et suivants sont des sections de la piste.
    const index = track.indexes.find(i => Number(i.number) === 1) ?? track.indexes[0];
    const time = index?.time;
    return time ? time.min * 60 + time.sec + (time.frame ?? 0) / 75 : 0;
}
