import {Component, input, model, output, ViewChild} from '@angular/core';
import {TrackPlayerComponent} from '../../player/track-player-component';
import {AlbumVideoTrackPlayerComponent} from '../album-video-track-player/album-video-track-player.component';
import {SingleVideoTrackPlayerComponent} from '../single-video-track-player/single-video-track-player.component';
import {isAlbumVideoTrack, YouTubeTrack} from '../../../google/youtube/track';
import {TrackEndedAction} from '../../jukebox/jukebox.service';

@Component({
    selector: 'app-youtube-track-player',
    imports: [
        AlbumVideoTrackPlayerComponent,
        SingleVideoTrackPlayerComponent
    ],
    templateUrl: './youtube-track-player.component.html',
    styleUrls: ['./youtube-track-player.component.css']
})
export class YoutubeTrackPlayerComponent implements TrackPlayerComponent {
    currentTrack = model<YouTubeTrack>();
    trackEndedAction = input<TrackEndedAction>();
    isPlayingChange = output<boolean>();
    next = output();

    protected readonly isAlbumVideoTrack = isAlbumVideoTrack;

    @ViewChild(SingleVideoTrackPlayerComponent)
    private singleVideoTrackPlayerComponent: SingleVideoTrackPlayerComponent;

    @ViewChild(AlbumVideoTrackPlayerComponent)
    private albumVideoTrackPlayerComponent: AlbumVideoTrackPlayerComponent;

    play(): void {
        this.trackPlayerComponent.play();
    }

    pause(): void {
        this.trackPlayerComponent.pause();
    }

    private get trackPlayerComponent(): TrackPlayerComponent {
        return this.albumVideoTrackPlayerComponent ?? this.singleVideoTrackPlayerComponent;
    }
}
