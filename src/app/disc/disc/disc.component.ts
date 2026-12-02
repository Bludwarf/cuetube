import {Component, computed, effect, inject, OnInit} from '@angular/core';
import {hideLoader} from '../../app.component';
import {injectActivatedRouteData, injectActivatedRouteParam, injectQueryParam} from '../../../utils/angular-utils';
import {JukeboxService} from '../../jukebox/jukebox.service';
import {RouterLink} from '@angular/router';
import {openInNewTab, stopPropagation} from '../../../utils/utils';
import {Track} from '../../../refacto-2026/track';
import {YouTubeService} from '../../../google/you-tube.service';
import {isYouTubeTrack} from '../../../google/youtube/track';
import {YouTubeMappedDiscService} from '../../../refacto-2026/you-tube-mapped-disc.service';
import {Disc} from '../../../refacto-2026/disc';
import {Title} from '@angular/platform-browser';
import {injectDisc} from '../disc.resolver';
import {toSignal} from '@angular/core/rxjs-interop';

@Component({
    selector: 'app-disc',
    imports: [
        RouterLink
    ],
    templateUrl: './disc.component.html',
    styleUrl: './disc.component.css',
})
export class DiscComponent implements OnInit {
    protected readonly disc = injectDisc();
    protected readonly discId = injectActivatedRouteParam('id');
    protected readonly cover = computed(() => {
        const discId = this.discId();
        const disc = this.disc();
        const mappedDisc = this.youTubeMappedDiscService.getMappedDisc(discId, disc);
        // TODO duplication avec CollectionComponent
        const externalTracks = mappedDisc.mappedTracksByTrackIndex
            // TODO filtrer plus simplement sur les YouTubeTrack
            .map(tracks => tracks.filter(track => isYouTubeTrack(track)))
            .map(tracks => tracks[0]);
        return this.youTubeService.getDiscImage(disc, externalTracks, 'cover', 'icon');
    });
    protected readonly backRouterLink = injectActivatedRouteData<string>('backRouterLink');

    private readonly autoplay = injectQueryParam('autoplay', Boolean);
    private readonly jukeboxService = inject(JukeboxService);
    private readonly youTubeService = inject(YouTubeService);
    private readonly youTubeMappedDiscService = inject(YouTubeMappedDiscService);
    private readonly title = inject(Title);

    protected currentTrack = toSignal(this.jukeboxService.currentlyPlayedTrack$);

    constructor() {
        effect(() => {
            this.title.setTitle(this.disc().title);
        });
    }

    ngOnInit() {
        if (this.autoplay()) {
            const disc = this.disc();
            if (disc) {
                this.jukeboxService.play(disc);
            } else {
                throw new Error(`Aucun disque à lire`);
            }
        }
        hideLoader();
    }

    protected play(target: Disc | Track) {
        this.jukeboxService.play(target);
    }

    protected readonly stopPropagation = stopPropagation;

    protected openCover() {
        openInNewTab(this.cover());
    }
}
