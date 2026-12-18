import {Component, computed, effect, input, output, ViewChild} from '@angular/core';
import {AlbumVideoTrack} from '../../../google/youtube/track';
import {TrackEndedAction} from '../../jukebox/jukebox.service';
import {YoutubePlayerComponent} from '../youtube-player/youtube-player.component';
import {TrackPlayerComponent} from '../../player/track-player-component';
import {YouTubeVideo} from '../../../google/youtube/video';

@Component({
    selector: 'app-album-video-track-player',
    imports: [
        YoutubePlayerComponent
    ],
    templateUrl: './album-video-track-player.component.html',
})
export class AlbumVideoTrackPlayerComponent implements TrackPlayerComponent {

    trackToPlay = input<AlbumVideoTrack>(); // TODO pourrait-on fusionner trackToPlay et model<currentTrack> ?
    videoToPlay = computed<YouTubeVideo>(() => this.trackToPlay()?.video);
    trackEndedAction = input<TrackEndedAction>();
    private currentTrack?: AlbumVideoTrack;
    currentTrackChange = output<AlbumVideoTrack>();
    isPlayingChange = output<boolean>();
    next = output();

    protected videoId: string;
    protected start: number;

    @ViewChild(YoutubePlayerComponent)
    private youtubePlayerComponent: YoutubePlayerComponent;

    /** prochain appel */
    private checkCurrentTimeTimeout: number;

    constructor() {
        effect(() => {
            const trackToPlay = this.trackToPlay();
            if (trackToPlay) {
                this.videoId = trackToPlay.video.id;
                this.start = trackToPlay.startSeconds;
                // Pas de await ici (effect() ne doit pas être async),
                // mais loadTrack gère l'attente en interne
                // this.loadTrack(trackToPlay);
            }
        });
    }

    play(): void {
        this.youtubePlayerComponent.play();
    }

    pause(): void {
        this.youtubePlayerComponent.pause();
    }

    /**
     * Actualise l'IHM à chaque changement de seconde ou sur demande (en l'appelant)
     */
    protected checkCurrentTime() {
        // FIXME par moment this.player devient un élément IFRAME au lieu d'un objet
        const time = this.youtubePlayerComponent.getCurrentTime();
        console.log(`time=${time}`);

        const videoToPlay = this.videoToPlay();
        if (videoToPlay) {
            const currentTrack = videoToPlay.getTrackAt(time);
            if (currentTrack !== this.currentTrack) {
                this.currentTrack = currentTrack;
                this.currentTrackChange.emit(currentTrack);
            }
        }

        // TODO on devrait essayer d'avoir un timer de plus en plus fréquent à mesure qu'on se rapproche de la fin du morceau,
        //  pour éviter trop d'appel tout en restant précis sur la fin
        const scheduleNextCheckCurrentTime = () => {
            // on actualise qu'au prochain changement de seconde
            // TODO on pourrait programmer la prochaine vérif qu'au début de la prochaine piste
            const nextCheckCurrentTime = (1 - (time % 1)) * 1000;
            this.checkCurrentTimeTimeout = window.setTimeout(this.checkCurrentTime.bind(this), nextCheckCurrentTime);
        };

        // changement de secondes ?
        // if (this.lastCheckedTime === undefined || Math.floor(time) !== Math.floor(this.lastCheckedTime)) {
        //     this.lastCheckedTime = time;
        //     // Changement de piste ?
        //     const currentTrack = this.getCurrentTrack();
        //     if (currentTrack && isAlbumVideoTrack(currentTrack)) {
        //         const start = currentTrack.startSeconds;
        //         const end = currentTrack.endSeconds;
        //         // TODO comment distinguer si c'est l'utilisateur qui a déplacé la tête de lecture (manual seek) ou la lecture normale ?
        //         if (time < start || time > end) {
        //             this.onTrackEnded();
        //         }
        //     }
        // }

        scheduleNextCheckCurrentTime();
    }

    protected stopCheckingCurrentTime() {
        if (this.checkCurrentTimeTimeout) {
            clearTimeout(this.checkCurrentTimeTimeout);
        }
    }

    protected onVideoEnded() {
        switch (this.trackEndedAction()) {
            case TrackEndedAction.REPEAT:
                return this.youtubePlayerComponent.repeat();
            case TrackEndedAction.NEXT:
                return this.next.emit();
            case TrackEndedAction.PAUSE:
                return this.pause();
        }
    }

}
