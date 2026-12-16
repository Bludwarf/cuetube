import {SingleVideoTrack} from '../../../google/youtube/track';
import {YoutubeTrackPlayer} from './youtube-track-player.component';

export class SingleVideoTrackPlayer implements YoutubeTrackPlayer<SingleVideoTrack> {

    getYouTubeStartSeconds(_track: SingleVideoTrack): undefined {
        return undefined;
    }

    onSeek() {
    }

    onTrackPlaying() {
    }

    onLoadTrack() {
    }

    onTrackPaused() {
    }

    checkCurrentTrack(_currentTrack: SingleVideoTrack) {
    }

    onDestroy() {
    }

    onVideoEnded() {
    }

}
