import {afterNextRender, Component, computed, inject, Injector, OnInit, ViewChild} from '@angular/core';
import {YoutubeTrackPlayerComponent} from '../youtube/youtube-track-player/youtube-track-player.component';
import {JukeboxService, TrackEndedAction} from './jukebox.service';
import {isAlbumVideoTrack, YouTubeTrack} from '../../google/youtube/track';
import {
    InternetArchiveTrackPlayerComponent
} from '../internet-archive/internet-archive-track-player/internet-archive-track-player.component';
import {InternetArchiveTrack} from '../internet-archive/track';
import {Track} from '../track/track';
import {SoundCloudTrack} from '../soundcloud/track';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {Glyphicon} from '../../styles/bootstrap-types';
import {ExternalTrack} from '../track/external-track';
import {Disc} from '../disc/disc';
import {SingleVideoTrackPlayerComponent} from '../youtube/album-video-track-player/single-video-track-player.component';
import {TrackPlayerComponent} from '../player/track-player-component';

@Component({
    selector: 'app-jukebox',
    imports: [
        InternetArchiveTrackPlayerComponent,
        FormsModule,
        SingleVideoTrackPlayerComponent,
        YoutubeTrackPlayerComponent
    ],
    templateUrl: './jukebox.component.html',
    styleUrl: './jukebox.component.css',
    standalone: true,
})
export class JukeboxComponent implements OnInit {

    protected internetArchiveTrack: InternetArchiveTrack;
    protected youtubeTrack: YouTubeTrack;
    private discToPlay: Disc | undefined;

    private readonly jukeboxService = inject(JukeboxService);
    private readonly injector = inject(Injector);

    protected trackEndedAction = toSignal(this.jukeboxService.trackEndedAction);
    protected trackEndedActionData = computed<ButtonData>(() => {
        switch (this.trackEndedAction()) {
            case TrackEndedAction.PAUSE:
                return {
                    title: `Met en pause la lecture à la fin de la piste actuelle.`,
                    icon: 'glyphicon-pause',
                    inactive: false,
                    badge: 'T',
                    click: () => this.setTrackEnded(TrackEndedAction.NEXT),
                };
            case TrackEndedAction.NEXT:
                return {
                    title: `Continue le lecture à la piste suivante.`,
                    icon: 'glyphicon-step-forward',
                    inactive: false,
                    badge: 'T',
                    click: () => this.setTrackEnded(TrackEndedAction.REPEAT),
                };
            case TrackEndedAction.REPEAT:
                return {
                    title: `Répéter la lecture de la piste actuelle.`,
                    icon: 'glyphicon-repeat',
                    inactive: false,
                    badge: 'T',
                    click: () => this.setTrackEnded(TrackEndedAction.PAUSE),
                };
        }
    });

    protected isPlaying: boolean;

    @ViewChild(InternetArchiveTrackPlayerComponent)
    private internetArchivePlayer: InternetArchiveTrackPlayerComponent;

    @ViewChild(YoutubeTrackPlayerComponent)
    private youtubePlayer: YoutubeTrackPlayerComponent;

    @ViewChild(SingleVideoTrackPlayerComponent)
    private singleVideoTrackPlayerComponent: SingleVideoTrackPlayerComponent;

    private get player(): TrackPlayerComponent | undefined {
        if (this.internetArchiveTrack) {
            return this.internetArchivePlayer;
        } else if (this.youtubeTrack) {
            if (this.isAlbumVideoTrack(this.youtubeTrack)) {
                // TODO migration vers albumVideoTrackPlayerComponent
                return this.youtubePlayer;
            } else {
                return this.singleVideoTrackPlayerComponent;
            }
        }
        return undefined;
    }

    ngOnInit() {
        this.jukeboxService.trackToPlay$.subscribe(trackToPlay => {
            if (trackToPlay) {
                this.discToPlay = trackToPlay.disc;
                this.internetArchiveTrack = trackToPlay.ia;
                this.youtubeTrack = trackToPlay.ia ? undefined : trackToPlay.yt;
                if (this.internetArchiveTrack || this.youtubeTrack) {
                    this.playAfterNextRender();
                } else {
                    this.jukeboxService.trackCannotBePlayed(trackToPlay);
                }
            } else {
                delete this.discToPlay;
                delete this.internetArchiveTrack;
                delete this.youtubeTrack;
            }
        });
    }

    // À appeler si on vient de changer l'un des tracks et qu'on souhaite attendre le chargement des composants côté template
    private playAfterNextRender() {
        // On attend le rafraichissement du template qui charge le bon lecteur
        afterNextRender(() => {
            this.play();
        }, {injector: this.injector}); // Pour éviter l'erreur : Error: NG0203: afterNextRender() can only be used within an injection
        // context such as a constructor, a factory function, a field initializer, or a function used with `runInInjectionContext`
    }

    private getSoundCloudTrack(playedTrack: Track, discId: string): SoundCloudTrack {
        // TODO Service de mapping : Exemple avec https://soundcloud.com/gforce-software/the-mighty-cs-80
        return new SoundCloudTrack(new URL('https://cf-media.sndcdn.com/ET63ReAdjjYa?Policy=eyJTdGF0ZW1lbnQiOlt7IlJlc291cmNlIjoiKjovL2NmLW1lZGlhLnNuZGNkbi5jb20vRVQ2M1JlQWRqallhKiIsIkNvbmRpdGlvbiI6eyJEYXRlTGVzc1RoYW4iOnsiQVdTOkVwb2NoVGltZSI6MTc5NjAzMTcxOH19fV19&Signature=IkE~~L-YT5lxoaOnhKEVzX5rLXf~GD7dzFEoUclvJI41IMzm~rdogkV35zvdRv5rOqBYPJj9q-YEBCg2ckO438YvJ8BkYiITrcyoUE5fFPiS8glPZOaubTZ8DMfyZ5i1IG7E6De91XeZrBmulZwtEzUgoQFWRqNeKp547WPr3B2RmtRxPoAAJXh2mJXi5B4~ElPfiLjmdsJ1J~pP0CQKTELCtOXve~zjsNoPyIdBMUR2cTF3qAfsHBKWZSalWpY1pjolh3B5tGAs8dCqTSrLBYblD16c4TlnNTwi3qIfd5k8LN9e0h38GDi4EInMWsj1tRs7SmZpr-pf42TiIJCGtQ__&Key-Pair-Id=APKAI6TU7MMXM5DG6EPQ'));
    }

    play() {
        const player = this.player;
        if (!player) {
            alert(`Aucun lecteur chargé : faudrait sélectionner une piste d'abord, mec !`);
            console.error(new Error());
        }
        player?.play();
    }

    pause() {
        this.player?.pause();
    }

    private setTrackEnded(trackEndedAction: TrackEndedAction) {
        this.jukeboxService.trackEndedAction.next(trackEndedAction);
    }

    protected isPlayingData(isPlaying: boolean): ButtonData {
        if (isPlaying) {
            return {
                title: `Met en pause la lecture. Raccourci clavier : Espace`,
                icon: 'glyphicon-pause',
                inactive: false,
                click: () => this.pause(),
            };
        } else {
            return {
                title: `(Re)Démarre la lecture. Raccourci clavier : Espace`,
                icon: 'glyphicon-play',
                inactive: true,
                click: () => this.play(),
            };
        }
    }

    protected currentTrackChange(externalTrack: ExternalTrack | undefined) {
        const track = this.getTrack(externalTrack);
        this.jukeboxService.currentTrack.next(track);
    }

    private getTrack(externalTrack: ExternalTrack): Track;
    private getTrack(externalTrack: ExternalTrack | undefined): Track | undefined {
        if (!externalTrack) {
            return undefined;
        }

        const track = this.discToPlay?.tracks.find(track => track.ia === externalTrack || track.yt === externalTrack);
        if (!track) {
            console.error('discToPlay', this.discToPlay);
            console.error('externalTrack', externalTrack);
            throw new Error(`Piste externe inconnue du disque`);
        }
        return track;
    }

    protected next(externalTrack: ExternalTrack): void {
        const track = this.getTrack(externalTrack);
        this.jukeboxService.playNextOf(track);
    }

    protected readonly isAlbumVideoTrack = isAlbumVideoTrack;
}

interface ButtonData {
    title: string;
    icon: Glyphicon;
    badge?: string;
    inactive: boolean;
    click: () => void;
}
