import {Component, computed, effect, input, OnDestroy, output, signal, ViewChild} from '@angular/core';
import {AlbumVideoTrack} from '../../../google/youtube/track';
import {TrackEndedAction} from '../../jukebox/jukebox.service';
import {YoutubePlayerComponent} from '../youtube-player/youtube-player.component';
import {TrackPlayerComponent} from '../../player/track-player-component';
import {YouTubeVideo} from '../../../google/youtube/video';
import {SliderComponent} from '../../slider/slider.component';

@Component({
    selector: 'app-album-video-track-player',
    imports: [
        YoutubePlayerComponent,
        SliderComponent
    ],
    templateUrl: './album-video-track-player.component.html',
})
export class AlbumVideoTrackPlayerComponent implements TrackPlayerComponent, OnDestroy {

    currentTrack = input<AlbumVideoTrack>();
    trackEndedAction = input<TrackEndedAction>();
    isPlayingChange = output<boolean>();
    next = output();

    protected videoId: string;
    protected start: number;

    private readonly videoToPlay = computed<YouTubeVideo>(() => this.currentTrack()?.video);

    @ViewChild(YoutubePlayerComponent)
    private youtubePlayerComponent: YoutubePlayerComponent;

    /** prochain appel */
    private checkCurrentTimeTimeout: number;

    /** Signal utilisé par le template pour éviter l'erreur ExpressionChangedAfterItHasBeenCheckedError */
    protected readonly currentTime = signal<number>(0);

    constructor() {
        effect(() => {
            const currentTrack = this.currentTrack();
            if (currentTrack) {
                this.videoId = currentTrack.video.id;
                this.start = currentTrack.startSeconds;
                this.currentTime.set(this.start);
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
        this.stopCheckingCurrentTime();

        const time = this.youtubePlayerComponent?.getCurrentTime?.();
        // console.debug(`time=${time}`);

        if (time !== undefined) {
            this.currentTime.set(time);

            const videoToPlay = this.videoToPlay();
            if (videoToPlay) {
                const currentTrack = videoToPlay.getTrackAt(time);
                if (currentTrack !== this.currentTrack()) {
                    return this.onVideoEnded();
                }
            }
        }

        const scheduleNextCheckCurrentTime = () => {
            // on actualise qu'au prochain changement de seconde
            // TODO on pourrait programmer la prochaine vérif qu'au début de la prochaine piste
            const nextCheckCurrentTime = (1 - (time % 1)) * 1000;
            this.checkCurrentTimeTimeout = window.setTimeout(this.checkCurrentTime.bind(this), nextCheckCurrentTime);
        };

        scheduleNextCheckCurrentTime();
    }

    protected stopCheckingCurrentTime() {
        if (this.checkCurrentTimeTimeout) {
            clearTimeout(this.checkCurrentTimeTimeout);
        }
    }

    protected seekTo(time: number): void {
        this.youtubePlayerComponent?.seekTo(time);
        this.currentTime.set(time);
    }

    protected onVideoEnded() {
        switch (this.trackEndedAction()) {
            case TrackEndedAction.REPEAT:
                return this.youtubePlayerComponent.seekTo(this.currentTrack().startSeconds);
            case TrackEndedAction.NEXT:
                return this.next.emit();
            case TrackEndedAction.PAUSE:
                return this.pause();
        }
    }

    ngOnDestroy() {
        this.stopCheckingCurrentTime();
    }

}
