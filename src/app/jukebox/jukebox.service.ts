import {Injectable} from '@angular/core';
import {Track} from '../../refacto-2026/track';
import {Disc} from '../../refacto-2026/disc';
import {BehaviorSubject, Subject} from 'rxjs';
import {shareReplay} from 'rxjs/internal/operators';

@Injectable({providedIn: 'root'})
export class JukeboxService {

    private playedTrackSubject = new Subject<Track>();
    playedTrack$ = this.playedTrackSubject.asObservable().pipe(shareReplay(1));

    private repeatModeSubject = new BehaviorSubject<RepeatMode>('track');
    repeatMode$ = this.repeatModeSubject.asObservable().pipe(shareReplay(1));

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
            this.playedTrackSubject.next(firstTrack); // TODO
        }
    }

    private playTrack(track: Track): void {
        this.playedTrackSubject.next(track);
    }
}

export type RepeatMode = 'track' | 'disc' | null;
