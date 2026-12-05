import {Component, computed, inject, OnInit, ViewChild} from '@angular/core';
import {YoutubeTrackPlayerComponent} from '../youtube/youtube-track-player/youtube-track-player.component';
import {JukeboxService, TrackEndedAction} from './jukebox.service';
import {AlbumVideoTrack, YouTubeTrack} from '../../google/youtube/track';
import {DiscService} from '../../refacto-2026/disc.service';
import {YouTubeMappedDiscService} from '../../refacto-2026/you-tube-mapped-disc.service';
import {
    InternetArchiveTrackPlayerComponent
} from '../internet-archive/internet-archive-track-player/internet-archive-track-player.component';
import {InternetArchiveTrack} from '../internet-archive/track';
import {Track} from '../../refacto-2026/track';
import {SoundCloudTrack} from '../soundcloud/track';
import {InternetArchiveService} from '../internet-archive/internet-archive.service';
import {toSignal} from '@angular/core/rxjs-interop';
import {FormsModule} from '@angular/forms';
import {Glyphicon} from '../../styles/bootstrap-types';

@Component({
    selector: 'app-jukebox',
    imports: [
        YoutubeTrackPlayerComponent,
        InternetArchiveTrackPlayerComponent,
        FormsModule
    ],
    templateUrl: './jukebox.component.html',
    styleUrl: './jukebox.component.css',
    standalone: true,
})
export class JukeboxComponent implements OnInit {

    protected internetArchiveTrack: InternetArchiveTrack;
    protected youtubeTrack: YouTubeTrack;

    private readonly jukeboxService = inject(JukeboxService);
    private readonly discService = inject(DiscService);
    private readonly youTubeMappedDiscService = inject(YouTubeMappedDiscService);
    private readonly internetArchiveService = inject(InternetArchiveService);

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

    private get player(): InternetArchiveTrackPlayerComponent | YoutubeTrackPlayerComponent | undefined {
        if (this.internetArchiveTrack) {
            return this.internetArchivePlayer;
        } else if (this.youtubeTrack) {
            return this.youtubePlayer;
        }
        return undefined;
    }

    ngOnInit() {
        this.jukeboxService.trackToPlay$.subscribe(trackToPlay => {
            if (trackToPlay) {
                const discId = this.discService.getDiscId(trackToPlay.disc);
                this.internetArchiveTrack = this.getInternetArchiveTrack(discId, trackToPlay);
                this.youtubeTrack = this.internetArchiveTrack ? undefined : this.getYouTubeTrack(discId, trackToPlay);
                if (this.internetArchiveTrack || this.youtubeTrack) {
                    this.play();
                } else {
                    this.jukeboxService.trackCannotBePlayed(trackToPlay);
                }
            } else {
                delete this.internetArchiveTrack;
                delete this.youtubeTrack;
            }
        });
    }

    // Internet Archive (archive.org)
    private getInternetArchiveTrack(discId: string, track: Track): InternetArchiveTrack {
        const mappedDisc = this.internetArchiveService.getMappedDisc(discId, track.disc);
        const trackIndex = track.number - 1; // TODO embêtant d'avoir à faire ça, alors qu'on voulait éviter ces manipulations extérieures
        const mappedTracks = mappedDisc.getMappedTracks(trackIndex);
        // TODO on ne devrait pas passer par MappedDisc et filtrer avec instanceof, mais récupérer directement les mappedTracks
        const internetArchiveTracks = mappedTracks.filter(mappedTrack => mappedTrack instanceof InternetArchiveTrack);
        return internetArchiveTracks[0];
    }

    // YouTube
    private getYouTubeTrack(discId: string, track: Track) {
        const mappedDisc = this.youTubeMappedDiscService.getMappedDisc(discId, track.disc);
        const trackIndex = track.number - 1; // TODO embêtant d'avoir à faire ça, alors qu'on voulait éviter ces manipulations extérieures
        const mappedTracks = mappedDisc.getMappedTracks(trackIndex);
        const youtubeTracks = mappedTracks.filter(mappedTrack => mappedTrack instanceof YouTubeTrack);
        return youtubeTracks[0];
    }

    private getSoundCloudTrack(playedTrack: Track, discId: string): SoundCloudTrack {
        // TODO Service de mapping : Exemple avec https://soundcloud.com/gforce-software/the-mighty-cs-80
        return new SoundCloudTrack(new URL('https://cf-media.sndcdn.com/ET63ReAdjjYa?Policy=eyJTdGF0ZW1lbnQiOlt7IlJlc291cmNlIjoiKjovL2NmLW1lZGlhLnNuZGNkbi5jb20vRVQ2M1JlQWRqallhKiIsIkNvbmRpdGlvbiI6eyJEYXRlTGVzc1RoYW4iOnsiQVdTOkVwb2NoVGltZSI6MTc5NjAzMTcxOH19fV19&Signature=IkE~~L-YT5lxoaOnhKEVzX5rLXf~GD7dzFEoUclvJI41IMzm~rdogkV35zvdRv5rOqBYPJj9q-YEBCg2ckO438YvJ8BkYiITrcyoUE5fFPiS8glPZOaubTZ8DMfyZ5i1IG7E6De91XeZrBmulZwtEzUgoQFWRqNeKp547WPr3B2RmtRxPoAAJXh2mJXi5B4~ElPfiLjmdsJ1J~pP0CQKTELCtOXve~zjsNoPyIdBMUR2cTF3qAfsHBKWZSalWpY1pjolh3B5tGAs8dCqTSrLBYblD16c4TlnNTwi3qIfd5k8LN9e0h38GDi4EInMWsj1tRs7SmZpr-pf42TiIJCGtQ__&Key-Pair-Id=APKAI6TU7MMXM5DG6EPQ'));
    }

    play() {
        this.player?.play();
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

    protected onYouTubeAlbumVideoTrackChange(externalTrack: AlbumVideoTrack) {
        const lastTrack = this.jukeboxService.currentTrack.getValue();
        const newTrack = lastTrack.disc.tracks[externalTrack.trackIndex];
        if (!newTrack) {
            throw new Error(`Piste inconnue`);
        }
        this.jukeboxService.currentTrack.next(newTrack);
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
