import {Component, effect, input, output, ViewChild} from '@angular/core';
import {SingleVideoTrack} from '../../../google/youtube/track';
import {TrackEndedAction} from '../../jukebox/jukebox.service';
import {YoutubePlayerComponent} from '../youtube-player/youtube-player.component';
import {TrackPlayerComponent} from '../../player/track-player-component';

@Component({
    selector: 'app-single-video-track-player',
    imports: [
        YoutubePlayerComponent
    ],
    templateUrl: './single-video-track-player.component.html',
})
export class SingleVideoTrackPlayerComponent implements TrackPlayerComponent {

    trackToPlay = input<SingleVideoTrack>(); // TODO pourrait-on fusionner trackToPlay et model<currentTrack> ?
    trackEndedAction = input<TrackEndedAction>();
    isPlayingChange = output<boolean>();
    next = output();

    protected videoId: string;

    @ViewChild(YoutubePlayerComponent)
    private youtubePlayerComponent: YoutubePlayerComponent;

    constructor() {
        effect(() => {
            const trackToPlay = this.trackToPlay();
            if (trackToPlay) {
                this.videoId = trackToPlay.video.id;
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
