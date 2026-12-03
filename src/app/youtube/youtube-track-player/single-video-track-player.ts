import {SingleVideoTrack} from '../../../google/youtube/track';
import {YoutubeTrackPlayer} from './youtube-track-player.component';
import {getYouTubeEndSeconds, getYouTubeStartSeconds} from '../../../yt-helper';

export class SingleVideoTrackPlayer implements YoutubeTrackPlayer<SingleVideoTrack> {

    getYouTubeStartSeconds(_track: SingleVideoTrack): number {
        return getYouTubeStartSeconds(undefined, false);
    }

    getYouTubeEndSeconds(_track: SingleVideoTrack): number {
        return getYouTubeEndSeconds(undefined, false);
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
