import {Injectable} from '@angular/core';
import {Track} from '../../refacto-2026/track';
import {Disc} from '../../refacto-2026/disc';
import {BehaviorSubject} from 'rxjs';

@Injectable({providedIn: 'root'})
export class JukeboxService {

    // La piste qu'on a demandé de jouer
    private playedTrackSubject = new BehaviorSubject<Track | undefined>(undefined);
    playedTrack$ = this.playedTrackSubject.asObservable();

    // La piste qui est réellement jouée en ce moment
    private currentlyPlayedTrackSubject = new BehaviorSubject<Track | undefined>(undefined);
    currentlyPlayedTrack$ = this.currentlyPlayedTrackSubject.asObservable();

    private repeatModeSubject = new BehaviorSubject<RepeatMode | undefined>(undefined);
    repeatMode$ = this.repeatModeSubject.asObservable();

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
        this.playedTrackSubject.next(track);
        this.currentlyPlayedTrackSubject.next(track);
    }

    setRepeatMode(repeatMode: RepeatMode) {
        this.repeatModeSubject.next(repeatMode);
    }

    getCurrentlyPlayedTrack(): Track {
        return this.currentlyPlayedTrackSubject.getValue();
    }

    setCurrentlyPlayedTrack(track: Track): void {
        console.log('jukebox:setCurrentlyPlayedTrack', track);
        this.currentlyPlayedTrackSubject.next(track);
    }
}

export type RepeatMode = 'track' | 'disc' | null;
