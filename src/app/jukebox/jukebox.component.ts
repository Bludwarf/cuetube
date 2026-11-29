import {Component, inject, OnInit} from '@angular/core';
import {YoutubeTrackPlayerComponent} from '../youtube/youtube-track-player/youtube-track-player.component';
import {JukeboxService} from './jukebox.service';
import {YouTubeTrack} from '../../google/youtube/track';
import {DiscService} from '../../refacto-2026/disc.service';
import {YouTubeMappedDiscService} from '../../refacto-2026/you-tube-mapped-disc.service';

@Component({
    selector: 'app-jukebox',
    imports: [
        YoutubeTrackPlayerComponent
    ],
    templateUrl: './jukebox.component.html',
    styleUrl: './jukebox.component.css',
    standalone: true,
})
export class JukeboxComponent implements OnInit {

    private readonly jukeboxService = inject(JukeboxService);
    private readonly discService = inject(DiscService);
    private readonly youTubeMappedDiscService = inject(YouTubeMappedDiscService);
    protected youtubeTrack: YouTubeTrack;

    ngOnInit() {

        this.jukeboxService.playedTrack$.subscribe(playedTrack => {
            const discId = this.discService.getDiscId(playedTrack.disc);

            // YouTube
            const youTubeMappedDisc = this.youTubeMappedDiscService.getMappedDisc(discId, playedTrack.disc);
            const trackIndex = playedTrack.number - 1; // TODO embêtant d'avoir à faire ça, alors qu'on voulait éviter ces manipulations extérieures
            const mappedTracks = youTubeMappedDisc.mappedTracksByTrackIndex[trackIndex];
            const youtubeTracks = mappedTracks.filter(mappedTrack => mappedTrack instanceof YouTubeTrack);
            if (youtubeTracks.length === 0) {
                throw new Error(`Aucune piste YouTube mappée à la piste ${playedTrack.toString()}`);
            }
            this.youtubeTrack = youtubeTracks[0];

        });

    }

}
