import {Injectable} from '@angular/core';
import {Track} from '../../refacto-2026/track';
import {Disc} from '../../refacto-2026/disc';
import {BehaviorSubject} from 'rxjs';

@Injectable({providedIn: 'root'})
export class JukeboxService {

    // La piste qu'on a demandé de jouer
    private trackToPlay = new BehaviorSubject<Track | undefined>(undefined);
    readonly trackToPlay$ = this.trackToPlay.asObservable();

    // La piste qui est réellement jouée en ce moment
    readonly currentTrack = new BehaviorSubject<Track | undefined>(undefined);

    readonly trackEndedAction = new BehaviorSubject<TrackEndedAction>(TrackEndedAction.NEXT);

    play(target: Disc | Track): void {
        if (target instanceof Disc) {
            return this.playDisc(target);
        }
        if (target instanceof Track) {
            return this.playTrack(target);
        }
    }

    private playDisc(disc: Disc): void {
        const firstTrack = disc.tracks[0];
        if (firstTrack) {
            this.playTrack(firstTrack); // TODO
        }
    }

    private playTrack(track: Track): void {
        this.trackToPlay.next(track);
        this.currentTrack.next(track);
    }

    next(): void {
        const currentTrack = this.currentTrack.getValue();
        this.playNextOf(currentTrack);
    }

    private playNextOf(currentTrack: Track): void {
        if (!currentTrack) {
            throw new Error(`Aucune piste en cours`);
        }
        const nextTrack = currentTrack.next;
        if (!nextTrack) {
            console.error(`Aucune piste suivante`);
            return;
        }
        this.playTrack(nextTrack);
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
