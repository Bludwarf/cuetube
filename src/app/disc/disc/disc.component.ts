import {Component, computed, effect, HostBinding, inject, OnInit, resource} from '@angular/core';
import {hideLoader} from '../../app.component';
import {injectActivatedRouteData, injectActivatedRouteParam, injectQueryParam, Router} from '../../../utils/angular-utils';
import {JukeboxService} from '../../jukebox/jukebox.service';
import {RouterLink} from '@angular/router';
import {openInNewTab, stopPropagation} from '../../../utils/utils';
import {Track} from '../../track/track';
import {Disc} from '../disc';
import {Title} from '@angular/platform-browser';
import {injectDisc} from '../disc.resolver';
import {toSignal} from '@angular/core/rxjs-interop';
import {ItemsContainerComponent} from '../../item/items-container/items-container.component';
import {CoverComponent} from '../../cover/cover.component';
import {TrackInDiscItem} from './track-in-disc-item';
import {PlaylistService} from '../../playlist/playlist.service';

@Component({
    selector: 'app-disc',
    imports: [
        RouterLink,
        ItemsContainerComponent,
        CoverComponent
    ],
    templateUrl: './disc.component.html',
    styleUrl: './disc.component.css',
})
export class DiscComponent implements OnInit {

    constructor() {
        effect(() => {
            this.title.setTitle(this.disc().title);
        });
    }

    protected readonly disc = injectDisc();
    protected readonly discId = injectActivatedRouteParam('id');
    protected readonly cover = computed(() => Disc.getImage(this.disc(), 'cover', 'cover'));
    protected readonly backRouterLink = injectActivatedRouteData<string>('backRouterLink');
    protected readonly items = computed<TrackInDiscItem[]>(() => {
        if (!this.likedPlaylist.hasValue()) {
            return [];
        }
        const likedPlaylist = this.likedPlaylist.value();
        return this.disc().tracks.map(track => new TrackInDiscItem(track, likedPlaylist.includes(track)));
    });

    private readonly autoplay = injectQueryParam('autoplay', Boolean);
    private readonly jukeboxService = inject(JukeboxService);
    private readonly playlistService = inject(PlaylistService);
    private readonly router = new Router();
    private readonly title = inject(Title);
    private readonly likedPlaylist = resource({
        loader: () => this.playlistService.getLikedPlaylist(),
    });

    protected currentTrack = toSignal(this.jukeboxService.currentTrack);

    protected readonly stopPropagation = stopPropagation;

    @HostBinding('class.active')
    get active(): boolean {
        return this.disc() === this.currentTrack()?.disc;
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
        this.jukeboxService.play(target, this.disc());
    }

    protected openCover() {
        openInNewTab(this.cover());
    }

    protected async openTrack(track: Track) {
        await this.router.navigate(['.', 'tracks', track.number]);
    }
}
