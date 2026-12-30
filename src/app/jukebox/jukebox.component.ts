import {afterNextRender, Component, computed, inject, Injector, OnInit, ViewChild} from '@angular/core';
import {JukeboxService, TrackEndedAction} from './jukebox.service';
import {YouTubeTrack} from '../../google/youtube/track';
import {
    InternetArchiveTrackPlayerComponent
} from '../internet-archive/internet-archive-track-player/internet-archive-track-player.component';
import {InternetArchiveTrack} from '../internet-archive/track';
import {Track} from '../track/track';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {Glyphicon} from '../../styles/bootstrap-types';
import {ExternalTrack} from '../track/external-track';
import {TrackPlayerComponent} from '../player/track-player-component';
import {YoutubeTrackPlayerComponent} from '../youtube/youtube-track-player/youtube-track-player.component';

@Component({
    selector: 'app-jukebox',
    imports: [
        InternetArchiveTrackPlayerComponent,
        FormsModule,
        YoutubeTrackPlayerComponent
    ],
    templateUrl: './jukebox.component.html',
    styleUrl: './jukebox.component.css',
    standalone: true,
})
export class JukeboxComponent implements OnInit {

    private get player(): TrackPlayerComponent | undefined {
        if (this.internetArchiveTrack) {
            return this.internetArchivePlayer;
        } else if (this.youtubeTrack) {
            return this.youtubeTrackPlayerComponent;
        }
        return undefined;
    }

    protected internetArchiveTrack: InternetArchiveTrack;
    protected youtubeTrack: YouTubeTrack;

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
    private youtubeTrackPlayerComponent: YoutubeTrackPlayerComponent;

    get shuffle(): boolean {
        return this.jukeboxService.shuffle;
    }

    set shuffle(shuffle: boolean) {
        this.jukeboxService.shuffle = shuffle;
    }

    ngOnInit() {
        this.jukeboxService.currentTrack.subscribe(currentTrack => {
            if (currentTrack) {
                this.internetArchiveTrack = currentTrack.ia?.playable ? currentTrack.ia : undefined;
                this.youtubeTrack = !this.internetArchiveTrack && currentTrack.yt?.video.playable ? currentTrack.yt : undefined;
                if (this.internetArchiveTrack || this.youtubeTrack) {
                    this.playAfterNextRender();
                } else {
                    this.jukeboxService.trackCannotBePlayed(currentTrack);
                }
            } else {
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

        const currentTrack = this.jukeboxService.currentTrack.getValue();
        const track = currentTrack?.disc?.tracks.find(aTrack => aTrack.ia === externalTrack || aTrack.yt === externalTrack);
        if (!track) {
            console.error('currentTrack', currentTrack);
            console.error('externalTrack', externalTrack);
            throw new Error(`Piste externe inconnue du disque courant`);
        }
        return track;
    }

    protected next(): void {
        this.jukeboxService.next();
    }
}

interface ButtonData {
    title: string;
    icon: Glyphicon;
    badge?: string;
    inactive: boolean;
    click: () => void;
}
