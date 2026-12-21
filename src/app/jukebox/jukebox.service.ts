import {Injectable} from '@angular/core';
import {HasTracks, Track} from '../track/track';
import {Disc} from '../disc/disc';
import {BehaviorSubject} from 'rxjs';
import {weightedRandom} from '../../utils/utils';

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
        const firstTrack = disc.tracks[0];
        if (firstTrack) {
            this.playTrack(firstTrack, currentTrackContext); // TODO
        }
    }

    private playTrack(track: Track, currentTrackContext?: HasTracks | undefined): void {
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
                return weightedRandom(tracks, track => track === currentTrack ? 0 : 1);
            } else {
                return tracks[trackIndex + 1];
            }
        } else {
            if (this.shuffle) {
                console.warn(`Impossible de faire de la lecture aléatoire sans contexte. On prend la piste suivante.`);
            }
            return currentTrack.next;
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
