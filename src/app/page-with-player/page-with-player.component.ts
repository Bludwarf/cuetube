import {afterNextRender, Component, effect, ElementRef, inject, Injector, OnInit, ViewChild} from '@angular/core';
import {NavigationEnd, NavigationStart, Router, RouterLink, RouterOutlet} from '@angular/router';
import {GoogleDriveButtonComponent} from '../google-drive/google-drive-button/google-drive-button.component';
import {JukeboxComponent} from '../jukebox/jukebox.component';
import {injectActivatedRouteData} from '../../utils/angular-utils';
import Collection from '../../Collection';
import {filter} from 'rxjs/internal/operators';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';

// TODO à renommer puisqu'en fait le composant n'est pas player mais jukebox
@Component({
    selector: 'app-page-with-player',
    imports: [
        RouterOutlet,
        GoogleDriveButtonComponent,
        JukeboxComponent,
        RouterLink
    ],
    templateUrl: './page-with-player.component.html',
    styleUrl: './page-with-player.component.css',
})
export class PageWithPlayerComponent {
    protected readonly elementToEditType = 'collection'; // TODO en dur pour tester
    protected readonly elementToEditId = 'Variété'; // TODO en dur pour tester

    private readonly collection = injectActivatedRouteData<Collection>('collection');
    private router = inject(Router);
    private injector = inject(Injector);
    private scrollPositions = new Map<string, number>();

    @ViewChild('main')
    private scrollContainer!: ElementRef<HTMLElement>;

    constructor() {
        effect(() => {
            console.log('collection', this.collection());
        });
        // Sauvegarde la position AVANT que la navigation ne change le contenu
        this.router.events.pipe(
            filter(event => event instanceof NavigationStart),
            takeUntilDestroyed(),
        ).subscribe(() => {
            // À ce stade, router.url est encore l'URL qu'on quitte
            this.scrollPositions.set(
                this.router.url,
                this.scrollContainer.nativeElement.scrollTop,
            );
        });

        // Restaure la position APRÈS que le nouveau contenu soit rendu
        this.router.events.pipe(
            filter(event => event instanceof NavigationEnd),
            takeUntilDestroyed(),
        ).subscribe(() => {
            afterNextRender(() => {
                const saved = this.scrollPositions.get(this.router.url) ?? 0;
                this.scrollContainer.nativeElement.scrollTop = saved;
            }, {injector: this.injector});
        });
    }

}
