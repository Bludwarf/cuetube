import {Component, computed, effect, inject, OnInit} from '@angular/core';
import {hideLoader} from '../../app.component';
import {injectActivatedRouteData, injectActivatedRouteParam, injectQueryParam} from '../../../utils/angular-utils';
import {JukeboxService} from '../../jukebox/jukebox.service';
import {RouterLink} from '@angular/router';
import {openInNewTab, stopPropagation} from '../../../utils/utils';
import {Track} from '../../../refacto-2026/track';
import {Disc} from '../../../refacto-2026/disc';
import {Title} from '@angular/platform-browser';
import {injectDisc, injectMappedDisc} from '../disc.resolver';
import {toSignal} from '@angular/core/rxjs-interop';
import {CompoundMappedDiscService} from '../../../refacto-2026/compound-mapped-disc.service';

@Component({
    selector: 'app-disc',
    imports: [
        RouterLink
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
    protected readonly mappedDisc = injectMappedDisc();
    protected readonly cover = computed(() => {
        return this.mappedDiscService.getDiscImage(this.mappedDisc(), 'cover', 'icon');
    });
    protected readonly backRouterLink = injectActivatedRouteData<string>('backRouterLink');

    private readonly autoplay = injectQueryParam('autoplay', Boolean);
    private readonly jukeboxService = inject(JukeboxService);
    private readonly mappedDiscService = inject(CompoundMappedDiscService);
    private readonly title = inject(Title);

    protected currentTrack = toSignal(this.jukeboxService.currentTrack);

    protected readonly stopPropagation = stopPropagation;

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

    protected openCover() {
        openInNewTab(this.cover());
    }
}
