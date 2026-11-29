import {Component, effect, EventEmitter, input, OnInit, Output} from '@angular/core';
import {isAlbumVideoTrack, YouTubeTrack} from '../../../google/youtube/track';
import {getYouTubeEndSeconds, getYouTubeStartSeconds, YT_STATES} from '../../../yt-helper';
import {hideLoader} from '../../app.component';

@Component({
    selector: 'app-youtube-track-player',
    imports: [],
    templateUrl: './youtube-track-player.component.html',
    styleUrl: './youtube-track-player.component.css',
})
export class YoutubeTrackPlayerComponent implements OnInit {

    trackToPlay = input<YouTubeTrack>();

    protected height = 180; // On peut récupérer cette variable a posteriori avec : YT.get("player")
    protected aspectRatio = 16 / 9;

    private player: YT.Player;
    private isInitYT = false;
    private previousTrack: YouTubeTrack;
    private currentTrack: YouTubeTrack;
    private trackIsLoading = false;

    /**
     * Le player YouTube a déjà lu une video après avoir été prêt ?
     */
    private videoPlayingAfterPlayerReady = false;

    /** On souhaite arrêter la vidéo juste après l'avoir chargée ? */
    private pauseAfterVideoIsLoaded = false;

    /** latence si on passe par this.player.getPlayerStat() */
    isPlaying: boolean = undefined;

    @Output() videoStarted: EventEmitter<void> = new EventEmitter();
    @Output() videoPlaying: EventEmitter<void> = new EventEmitter();
    @Output() videoEnded: EventEmitter<void> = new EventEmitter();
    @Output() videoManualSeeked: EventEmitter<void> = new EventEmitter();
    @Output() unstartedVideo: EventEmitter<void> = new EventEmitter();
    @Output() deletedVideo: EventEmitter<void> = new EventEmitter();
    @Output() trackStarted: EventEmitter<void> = new EventEmitter();
    @Output() trackPlaying: EventEmitter<void> = new EventEmitter();

    private lastCheckedTime: number;
    private nextCheckCurrentTime: number;
    /** prochain appel */
    private checkCurrentTimeTimeout: number;
    private deletedVideoTimeout: number;
    private durationsByVideoId = new Map<string, number>();
    protected dontDisableSkippedTrack = false;

    /** @see YT_STATES */
    private lastPlayerStates: number[] = [];

    // FIXME : à remettre dans le constructeur
    private cuetubeConf = {
        debug: false,
        addDisc: {
            autoplay: true
        }
    };

    constructor() {
        effect(() => {
            const trackToPlay = this.trackToPlay();
            console.log('trackToPlay', trackToPlay);
            if (trackToPlay) {
                this.loadTrack(trackToPlay);
            }
        });
    }

    async ngOnInit() {

        /** Temps d'attente avant de déclarer une vidéo supprimée (en secondes) */
        const DELETED_VIDEO_TIMEOUT = 60;

        // TODO doit-on vraiment charger la vidéo, juste pour avoir sa durée ?
        this.setVideoDuration('Dg0IjOzopYU', 2 * 3600 + 6 * 60 + 53);

        await this.init();

        this.videoStarted.subscribe(() => {
            this.trackStarted.emit();
        });

        this.trackStarted.subscribe(() => {
            console.log('on video started');
            const player = this.player;
            const track = this.currentTrack; // loadingTrack vide si manual seeking
            const videoId = track.video.id;

            // On en profite pour renseigner la durée de la vidéo maintenant qu'on la connait
            this.setVideoDuration(videoId, player.getDuration()); // TODO : on pourrait stocker cette information dans la persistence

            this.trackIsLoading = false;

            if (this.pauseAfterVideoIsLoaded) {
                this.pauseAfterVideoIsLoaded = false;
                player.pauseVideo();
            } else {
                this.trackPlaying.emit();
            }
        });

        this.trackPlaying.subscribe(() => {
            this.isPlaying = true;
        });

        this.videoPlaying.subscribe(() => {
            console.log('on video playing');
            this.videoPlayingAfterPlayerReady = true;

            // On vient en fait de démarrer une nouvelle piste ?
            if (this.trackIsLoading) {
                return this.trackStarted.emit();
            } else {
                return this.trackPlaying.emit();
            }
        });

        this.videoEnded.subscribe(() => {
            console.log('on video ended"');
        });

        this.videoManualSeeked.subscribe(() => {
            console.log('on video manual seeked"');
        });

        /** On vient de lancer une vidéo retirée de YouTube */
        this.unstartedVideo.subscribe(() => {
            console.log('on unstarted video', this.videoPlayingAfterPlayerReady);
            if (this.videoPlayingAfterPlayerReady) {
                // On démarre un chrono de 2 seconde pour détecter si la vidéo a été supprimée
                if (!this.deletedVideoTimeout) {
                    console.log(`La vidéo n'a pas encore démarré. On attend ${DELETED_VIDEO_TIMEOUT}`
                        + ` secondes avant de la déclarer comme supprimée de YouTube...`);
                    const thisComponent = this;
                    this.deletedVideoTimeout = window.setTimeout(function () {
                        console.error(`La vidéo n'a toujours pas démarrée depuis ${DELETED_VIDEO_TIMEOUT} secondes. On la déclare supprimée.`);
                        thisComponent.deletedVideo.emit();
                    }, DELETED_VIDEO_TIMEOUT * 1000);
                }
            }
        });

        /** On vient de lancer une vidéo retirée de YouTube */
        this.deletedVideo.subscribe(() => {
            if (!this.currentTrack) {
                return;
            }

            console.error(`La vidéo ${this.currentTrack.video.id} n'existe plus sur YouTube.`
                + ` On DEVRAIT la désactiver et passer à la suivante...`);
            // TODO on devrait reprendre ce mécanisme pour faire le ménage dans les MappedTracks
            // file.disabledByYouTube = true;
            // this.next(true);
        });
    }

    private async init(): Promise<any> {
        this.initYT();
    }

    private initYT() {
        if (!this.isInitYT) {
            // TODO : éviter l'erreur : Uncaught ReferenceError: ytcfg is not defined
            console.log('Initialisation de YouTube');


            // 3. This function creates an <iframe> (and YouTube player)
            //    after the API code downloads.
            // Appelé automatiquement par l'IFRAME YouTube
            const component = this;
            (<any>window).onYouTubeIframeAPIReady = function () {
                component.onYouTubeIframeAPIReady();
            };

            // 2. This code loads the IFrame Player API code asynchronously.
            const tag = document.createElement('script');

            tag.src = 'https://www.youtube.com/iframe_api';
            const firstScriptTag = document.getElementsByTagName('script')[0];
            firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

            this.isInitYT = true;
        }
    }

    private onYouTubeIframeAPIReady() {
        console.log('YouTube initialisé');
        hideLoader();
    }

    loadTrack(track: YouTubeTrack) {

        clearTimeout(this.checkCurrentTimeTimeout); // suppression de tous les timers

        const videoId = track.video.id;

        const start = this.getYouTubeStartSeconds(track); // YouTube n'accèpte que des entiers
        const end = this.getYouTubeEndSeconds(track); // YouTube n'accèpte que des entiers
        if (start || end) {
            // if (time < start || time > end) {
            //     console.error(`Impossible de charger la vidéo YouTube ${videoId} à t=${time} car`
            //         + ` début=${start} et fin =${end}.`, track);
            //     // track = file.getTrackAt(time);
            //     // console.log(`On charge la piste #${track.index} à la place`);
            //     throw new Error(`Temps invalide pour la vidéo YouTube ${videoId}`);
            // }
            console.log(`Chargement de la vidéo ${videoId} (de ${start}s à ${end}s)...`);
        }

        this.previousTrack = this.currentTrack;
        this.currentTrack = track;
        this.trackIsLoading = true;
        if (!this.player) {
            const component = this;
            this.player = new YT.Player('player', {
                height: this.height,
                width: this.height * this.aspectRatio,
                videoId,
                playerVars: { // https://developers.google.com/youtube/player_parameters?hl=fr
                    autoplay: 1,
                    start: start,
                    end: end
                },
                events: {
                    // 4. The API will call this function when the video player is ready.
                    onReady: component.onPlayerReady.bind(component), // https://stackoverflow.com/a/38245500/1655155
                    onStateChange: component.onPlayerStateChange.bind(component) // https://stackoverflow.com/a/38245500/1655155
                }
            });
        } else {

            const player = this.player;

            if (videoId === this.previousTrack?.video?.id) {
                this.seekToTrack(track);
            } else {
                // if (!this.isPlaying && automatic) {
                //     this.pauseAfterVideoIsLoaded = true;
                // }
                // FIXME : graphiquement on ne voit plus les bornes start et end
                console.log(`loadVideoById(${videoId})`);
                player.loadVideoById({
                    videoId,
                    startSeconds: start,
                    endSeconds: end,
                    // suite : KO Angular4
                    // playerVars: { // https://developers.google.com/youtube/player_parameters?hl=fr
                    //   autoplay: 1,
                    //   start: start,
                    //   end: end
                    // }
                });
            }
        }
    }

    private setVideoDuration(videoId: string, duration: number): void {
        this.durationsByVideoId[videoId] = duration;
    }

    private getYouTubeStartSeconds(track: YouTubeTrack): number {
        const multiTrack = isAlbumVideoTrack(track);
        const startSeconds = multiTrack ? track.startSeconds : undefined;
        return getYouTubeStartSeconds(startSeconds, multiTrack);
    }

    private getYouTubeEndSeconds(track: YouTubeTrack): number {
        const multiTrack = isAlbumVideoTrack(track);
        if (multiTrack && !track.video.duration) {
            track.video.duration = this.durationsByVideoId[track.video.id];
        }
        const endSeconds = multiTrack ? track.endSeconds : undefined;
        return getYouTubeEndSeconds(endSeconds, multiTrack);
    }

    private onPlayerReady() {
        console.log('Lecteur YouTube prêt. Veuillez démarrer la lecture manuellement');
        // Il ne semble pas possible de lire automatiquement une vidéo sans interaction utilisateur
        // cf. https://stackoverflow.com/questions/7281765/how-to-embed-an-autoplaying-youtube-video-in-an-iframe
        // Autre piste : https://medium.com/@mihauco/youtube-iframe-api-without-youtube-iframe-api-f0ac5fcf7c74
        this.videoPlayingAfterPlayerReady = false;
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

        if (this.lastPlayerStates.length >= 10) {
            this.lastPlayerStates.shift();
        }
        const lastState = this.lastPlayerStates.length ? this.lastPlayerStates[this.lastPlayerStates.length - 1] : undefined;
        this.lastPlayerStates.push(state);

        console.log('%c player state : ' + state + (YT_STATES[state] ? ':' + YT_STATES[state] : ''),
            `background: no-repeat left center url(https://youtube.com/favicon.ico); background-size: 16px; padding-left: 20px;`);

        // N'importe quel évènement après un chrono de deleted video => la supprimée n'est pas supprimée
        if (this.deletedVideoTimeout) {
            window.clearTimeout(this.deletedVideoTimeout);
            delete this.deletedVideoTimeout;
        }

        // Fin de la vidéo
        // On vérifie lastPlayedVideoIndex car cet évènement est souvent appelé deux fois
        // Détail des évènements : 2, 0 => next, -1, 0, -1, 3
        // Quand l'utilisateur scroll après la fin de la cue courante => YT.PlayerState.PAUSED
        if (state === YT.PlayerState.ENDED && (!this.trackIsLoading || this.previousTrack !== this.currentTrack)) { // TODO égalité entre YouTubeTrack à tester
            // est-ce que la vidéo était en lecture actuellement ?
            if (lastState === YT.PlayerState.PLAYING) {
                this.videoEnded.emit();
            } else {
                console.log('La vidéo ne s\'est pas vraiment arrêtée');
            }
        } else if (state === YT.PlayerState.PLAYING) {
            this.isPlaying = true;
            this.videoPlaying.emit();
        } else if (state === YT.PlayerState.PAUSED) {
            this.isPlaying = false;
        }

        // Détection d'une série de 3 évènements
        if (this.lastPlayerStates.length >= 3) {
            const states = new Array(3);
            for (let i = 0; i < 3; ++i) {
                states[i] = this.lastPlayerStates[this.lastPlayerStates.length - (3 - i)];
            }

            if (states[0] === YT.PlayerState.PAUSED &&
                states[1] === YT.PlayerState.BUFFERING &&
                states[2] === YT.PlayerState.PLAYING) {
                this.videoManualSeeked.emit();
            }

            if (states[0] === -1 &&
                states[1] === YT.PlayerState.BUFFERING &&
                states[2] === -1) {
                this.unstartedVideo.emit();
            }
        } else if (state === -1) {
            this.unstartedVideo.emit();
        }
    }

    /**
     * Charge une piste de la vidéo (file) déjà en cours de lecture
     * @param track piste à charger
     */
    private seekToTrack(track = this.currentTrack) {
        this.trackIsLoading = true;
        const start = this.getYouTubeStartSeconds(track); // YouTube n'accèpte que des entiers
        this.seekTo(start ? start : 0); // start undefined quand video non multitrack
    }

    private seekTo(time: number) {
        if (isNaN(time)) {
            return false;
        }
        if (this.checkCurrentTimeTimeout) {
            clearTimeout(this.checkCurrentTimeTimeout);
        }
        console.log(`seekTo(${time})`);
        this.player.seekTo(time, true);
    }

}
