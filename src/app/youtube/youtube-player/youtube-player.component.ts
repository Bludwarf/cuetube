import {Component, effect, inject, input, output} from '@angular/core';
import {YouTubeService} from '../../../google/you-tube.service';
import {PlayerComponent} from '../../player/player-component';
import {getVideoIdFromUrl} from '../../../yt-helper';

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
    unstartedVideo = output();

    protected height = 180; // On peut récupérer cette variable a posteriori avec : YT.get("player")
    protected aspectRatio = 16 / 9;

    private player: YT.Player;

    private readonly youTubeService = inject(YouTubeService);

    constructor() {
        effect(() => {
            const videoId = this.videoId();
            if (videoId) {
                const loadedVideoId = this.loadedVideoId;
                if (videoId === loadedVideoId) {
                    this.seekTo(this.start());
                } else {
                    // Pas de await ici (effect() ne doit pas être async),
                    // mais loadVideo gère l'attente en interne
                    this.loadVideo(videoId, this.start());
                }
            }
        });
    }

    private get loadedVideoId(): string | undefined {
        if (!this.player) {
            return undefined;
        }
        return getVideoIdFromUrl(this.player.getVideoUrl());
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
                    onError: component.onPlayerError.bind(component),
                }
            });
        } else {
            this.player.loadVideoById({
                videoId,
                startSeconds: start,
            });
        }
    }

    private onPlayerStateChange(event: YT.OnStateChangeEvent) {
        switch (event.data) {
            case YT.PlayerState.UNSTARTED:
                // Peut également provoquer l'erreur YT.PlayerError.Html5Error.
                // Si cet évènement se produit, essayer de désactiver temporairement l'accélération matérielle.
                // Firefox : about:config puis media.hardware-video-decoding.enabled=false
                this.unstartedVideo.emit();
                break;
            case YT.PlayerState.ENDED:
                this.ended.emit();
                break;
            case YT.PlayerState.PLAYING:
                this.playing.emit();
                break;
            case YT.PlayerState.PAUSED:
                this.paused.emit();
                break;
        }
    }

    private onPlayerError(event: YT.PlayerError) {
        console.error(event);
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

    seekTo(seconds = 0) {
        this.player.seekTo(seconds, true);
    }

    getCurrentTime(): number | undefined {
        return this.player?.getCurrentTime?.();
    }
}
