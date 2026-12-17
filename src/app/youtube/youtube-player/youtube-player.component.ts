import {Component, effect, inject, input, output} from '@angular/core';
import {YouTubeService} from '../../../google/you-tube.service';
import {PlayerComponent} from '../../player/player-component';

@Component({
    selector: 'app-youtube-player',
    imports: [],
    templateUrl: './youtube-player.component.html',
    styleUrl: './youtube-player.component.css',
})
export class YoutubePlayerComponent implements PlayerComponent {

    videoId = input<string>();
    start = input<number>();
    playing = output();
    paused = output();
    ended = output();

    protected height = 180; // On peut récupérer cette variable a posteriori avec : YT.get("player")
    protected aspectRatio = 16 / 9;

    private player: YT.Player;

    private readonly youTubeService = inject(YouTubeService);

    constructor() {
        effect(() => {
            const videoId = this.videoId();
            if (videoId) {
                // Pas de await ici (effect() ne doit pas être async),
                // mais loadVideo gère l'attente en interne
                this.loadVideo(videoId, this.start());
            }
        });
    }

    async loadVideo(videoId: string, start?: number) {
        try {
            await this.youTubeService.loadApi();
        } catch (err) {
            console.error('Erreur de chargement de l\'API YouTube', err);
            return;
        }

        const timeMessage = start !== undefined ? ` (t=${start})` : '';
        console.log(`Chargement de la vidéo ${videoId}${timeMessage}...`);

        if (!this.player) {
            const component = this;
            this.player = new YT.Player('player', {
                height: this.height,
                width: this.height * this.aspectRatio,
                videoId,
                playerVars: { // https://developers.google.com/youtube/player_parameters?hl=fr
                    autoplay: 1,
                    start,
                    // On ne positionne pas de fin car, si on lance la lecture d'une piste qui dépasse ce temps,
                    // le lecteur déplace sa tête de lecture jusqu'à la fin de la vidéo et déclenche la séquence : 3:BUFFERING -> 0:ENDED
                },
                events: {
                    // 4. The API will call this function when the video player is ready.
                    // onReady: component.onPlayerReady.bind(component), // https://stackoverflow.com/a/38245500/1655155
                    onStateChange: component.onPlayerStateChange.bind(component), // https://stackoverflow.com/a/38245500/1655155
                    // onError: component.onPlayerError.bind(component),
                }
            });
        } else {
            this.player.loadVideoById({
                videoId,
                startSeconds: start,
            });
        }
    }

    // 5. The API calls this function when the player's state changes.
    //    The function indicates that when playing a video (state=1),
    // liste des codes : http://stackoverflow.com/a/8204143/1655155
    /**
     * -1 (unstarted)
     * 0  YT.PlayerState.ENDED
     * 1  YT.PlayerState.PLAYING
     * 2  YT.PlayerState.PAUSED
     * 3  YT.PlayerState.BUFFERING
     * 5  YT.PlayerState.CUED
     */
    private onPlayerStateChange(event: YT.OnStateChangeEvent) {
        // const player = event.target;
        const state = event.data;

        // if (this.lastPlayerStates.length >= 10) {
        //     this.lastPlayerStates.shift();
        // }
        // const lastState = this.lastPlayerStates.length ? this.lastPlayerStates[this.lastPlayerStates.length - 1] : undefined;
        // this.lastPlayerStates.push(state);
        //
        // console.log('%c player state : ' + state + (YT_STATES[state] ? ':' + YT_STATES[state] : ''),
        //     `background: no-repeat left center url(https://youtube.com/favicon.ico); background-size: 16px; padding-left: 20px;`);
        //
        // // N'importe quel évènement après un chrono de deleted video => la supprimée n'est pas supprimée
        // if (this.deletedVideoTimeout) {
        //     window.clearTimeout(this.deletedVideoTimeout);
        //     delete this.deletedVideoTimeout;
        // }

        // Fin de la vidéo
        // On vérifie lastPlayedVideoIndex car cet évènement est souvent appelé deux fois
        // Détail des évènements : 2, 0 => next, -1, 0, -1, 3
        // Quand l'utilisateur scroll après la fin de la cue courante => YT.PlayerState.PAUSED
        if (state === YT.PlayerState.ENDED) {
            // this.isPlaying = false;
            // if (!this.trackIsLoading || this.previousTrack !== this.currentTrack) { // TODO égalité entre YouTubeTrack à tester
            //     // est-ce que la vidéo était en lecture actuellement ?
            //     if (lastState === YT.PlayerState.PLAYING) {
            this.ended.emit();
            //     } else if (lastState === YT.PlayerState.BUFFERING) {
            //         console.log(`Détection du bug qui amène à la fin de la vidéo à la lecture de la 2e piste. `
            //             + `Veuillez vérifier que le paramètre end du lecteur n'a pas été positionné.`);
            //     } else {
            //         console.log('La vidéo ne s\'est pas vraiment arrêtée');
            //     }
            // }
        } else if (state === YT.PlayerState.PLAYING) {
            this.playing.emit();
        } else if (state === YT.PlayerState.PAUSED) {
            this.paused.emit();
        }

        // Détection d'une série de 3 évènements
        // if (this.lastPlayerStates.length >= 3) {
        //     const states = new Array(3);
        //     for (let i = 0; i < 3; ++i) {
        //         states[i] = this.lastPlayerStates[this.lastPlayerStates.length - (3 - i)];
        //     }
        //
        //     if (states[0] === YT.PlayerState.PAUSED &&
        //         states[1] === YT.PlayerState.BUFFERING &&
        //         states[2] === YT.PlayerState.PLAYING) {
        //         this.videoManualSeeked.emit();
        //     }
        //
        //     if (states[0] === -1 &&
        //         states[1] === YT.PlayerState.BUFFERING &&
        //         states[2] === -1) {
        //         this.unstartedVideo.emit();
        //     }
        // } else if (state === -1) {
        //     this.unstartedVideo.emit();
        // }
    }

    play() {
        this.player.playVideo();
    }

    pause() {
        this.player.pauseVideo();
    }

    repeat() {
        this.seekTo(0);
    }

    getCurrentTime(): number {
        return this.player.getCurrentTime();
    }

    private seekTo(seconds: number) {
        this.player.seekTo(seconds, true);
    }
}
