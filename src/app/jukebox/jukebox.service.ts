import {Injectable} from '@angular/core';
import {HasTracks, Track} from '../track/track';
import {Disc} from '../disc/disc';
import {BehaviorSubject} from 'rxjs';

@Injectable({providedIn: 'root'})
export class JukeboxService {

    readonly currentTrack = new BehaviorSubject<Track | undefined>(undefined);

    readonly trackEndedAction = new BehaviorSubject<TrackEndedAction>(TrackEndedAction.NEXT);

    shuffle = false;

    private currentTrackContext: HasTracks | undefined = undefined;

    play(target: Disc | Track, currentTrackContext?: HasTracks | undefined): void {
        if (target instanceof Disc) {
            return this.playDisc(target, currentTrackContext);
        }
        if (target instanceof Track) {
            return this.playTrack(target, currentTrackContext);
        }
    }

    private playDisc(disc: Disc, currentTrackContext?: HasTracks | undefined): void {
        const firstTrack = disc.tracks.find(track => track.playable);
        if (firstTrack) {
            this.playTrack(firstTrack, currentTrackContext); // TODO
        }
    }

    private playTrack(track: Track, currentTrackContext?: HasTracks | undefined): void {
        if (!track.playable) {
            return;
        }
        this.currentTrack.next(track);
        this.currentTrackContext = currentTrackContext;
    }

    next(): void {
        const currentTrack = this.currentTrack.getValue();
        this.playNextOf(currentTrack);
    }

    private playNextOf(currentTrack: Track): void {
        const nextTrack = this.getNextOf(currentTrack);
        if (!nextTrack) {
            console.error(`Aucune piste suivante`);
            return;
        }
        this.playTrack(nextTrack, this.currentTrackContext);
    }

    private getNextOf(currentTrack: Track): Track | undefined {
        if (!currentTrack) {
            throw new Error(`Aucune piste en cours`);
        }
        if (this.currentTrackContext) {
            const tracks = this.currentTrackContext.tracks;
            const trackIndex = tracks.findIndex(track => track.equals(currentTrack));
            if (trackIndex === -1) {
                console.error(`Piste en cours introuvable dans son contexte`, currentTrack);
                return undefined;
            }
            if (this.shuffle) {
                const choices = tracks.filter(track => track.playable && !track.equals(currentTrack));
                if (!choices.length) {
                    return tracks[trackIndex].playable ? tracks[trackIndex] : undefined;
                }
                return choices[Math.floor(Math.random() * choices.length)];
            }
            return tracks.find((track, index) => index > trackIndex && track.playable);
        } else {
            if (this.shuffle) {
                console.warn(`Impossible de faire de la lecture aléatoire sans contexte. On prend la piste suivante.`);
            }
            let next = currentTrack.next;
            while (next && !next.playable) {
                next = next.next;
            }
            return next;
        }
    }

    trackCannotBePlayed(trackToPlay: Track): void {
        console.warn(`Impossible de lire la piste ${trackToPlay}. On passe à la suivante...`);
        this.playNextOf(trackToPlay);
    }
}

export enum TrackEndedAction {
    PAUSE,
    NEXT,
    REPEAT
}
