import {AlbumVideoTrack, isAlbumVideoTrack} from '../../../google/youtube/track';
import {YoutubeTrackPlayer} from './youtube-track-player.component';
import {getYouTubeEndSeconds, getYouTubeStartSeconds} from '../../../yt-helper';

export class AlbumVideoTrackPlayer implements YoutubeTrackPlayer<AlbumVideoTrack> {

    private lastCheckedTime: number;
    private nextCheckCurrentTime: number;
    /** prochain appel */
    private checkCurrentTimeTimeout: number;

    constructor(
        private readonly getYTPlayer: () => YT.Player,
        private readonly getCurrentTrack: () => AlbumVideoTrack,
        private readonly setCurrentTrack: (currentTrack: AlbumVideoTrack) => void,
        private readonly onTrackEnded: () => void,
    ) {
    }

    getYouTubeStartSeconds(track: AlbumVideoTrack): number {
        return getYouTubeStartSeconds(track.startSeconds, true);
    }

    getYouTubeEndSeconds(track: AlbumVideoTrack): number {
        return getYouTubeEndSeconds(track.endSeconds, true);
    }

    /**
     * Actualise l'IHM à chaque changement de seconde ou sur demande (en l'appelant)
     */
    private checkCurrentTime() {

        if (this.checkCurrentTimeTimeout) {
            clearTimeout(this.checkCurrentTimeTimeout); // TODO il faudrait clear quand le player est en pause
        }
        // FIXME par moment this.player devient un élément IFRAME au lieu d'un objet
        const ytPlayer = this.getYTPlayer();
        const time = ytPlayer && ytPlayer.getCurrentTime ? ytPlayer.getCurrentTime() : undefined;
        console.log(`time=${time}`);

        const component = this;

        // TODO on devrait essayer d'avoir un timer de plus en plus fréquent à mesure qu'on se rapproche de la fin du morceau,
        //  pour éviter trop d'appel tout en restant précis sur la fin
        function scheduleNextCheckCurrentTime() {
            // on actualise qu'au prochain changement de seconde
            component.nextCheckCurrentTime = (1 - (ytPlayer.getCurrentTime() % 1)) * 1000;
            component.checkCurrentTimeTimeout =
                window.setTimeout(component.checkCurrentTime.bind(component), component.nextCheckCurrentTime); // boucle
        }

        // changement de secondes ?
        if (this.lastCheckedTime === undefined || Math.floor(time) !== Math.floor(this.lastCheckedTime)) {
            this.lastCheckedTime = time;
            // Changement de piste ?
            const currentTrack = this.getCurrentTrack();
            if (currentTrack && isAlbumVideoTrack(currentTrack)) {
                const start = currentTrack.startSeconds;
                const end = currentTrack.endSeconds;
                // TODO comment distinguer si c'est l'utilisateur qui a déplacé la tête de lecture (manual seek) ou la lecture normale ?
                if (time < start || time > end) {
                    this.onTrackEnded();
                }
            }
        }

        scheduleNextCheckCurrentTime();
    }

    checkCurrentTrack(oldCurrentTrack: AlbumVideoTrack): void {
        const currentTrack = oldCurrentTrack.video.getTrackAt(this.getYTPlayer().getCurrentTime());
        if (currentTrack && currentTrack !== oldCurrentTrack) {
            console.log(`On est passé à la piste d'index ${currentTrack.trackIndex}`);
            this.setCurrentTrack(currentTrack);
            // this.currentTrackSubject.next(currentTrack);
            // this.videoStarted.emit();
        }
    }

    onSeek() {
        if (this.checkCurrentTimeTimeout) {
            clearTimeout(this.checkCurrentTimeTimeout);
        }
    }

    onTrackPlaying() {
        this.checkCurrentTime();
    }

    onLoadTrack() {
        clearTimeout(this.checkCurrentTimeTimeout); // suppression de tous les timers
    }

    onTrackPaused() {
        clearTimeout(this.checkCurrentTimeTimeout);
    }

    onDestroy(): void {
        clearTimeout(this.checkCurrentTimeTimeout);
    }

    onVideoEnded(): void {
        clearTimeout(this.checkCurrentTimeTimeout);
    }

}
