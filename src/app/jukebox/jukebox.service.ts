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

    private repeatModeSubject = new BehaviorSubject<RepeatMode | undefined>(undefined);
    readonly repeatMode$ = this.repeatModeSubject.asObservable();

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

    setRepeatMode(repeatMode: RepeatMode) {
        this.repeatModeSubject.next(repeatMode);
    }

}

export type RepeatMode = 'track' | 'disc' | null;
