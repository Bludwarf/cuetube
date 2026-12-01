import {Component, effect, ElementRef, ViewChild} from '@angular/core';
import {RouterLink, RouterOutlet} from '@angular/router';
import {GoogleDriveButtonComponent} from '../google-drive/google-drive-button/google-drive-button.component';
import {JukeboxComponent} from '../jukebox/jukebox.component';
import {injectActivatedRouteData, withInMemoryScrolling} from '../../utils/angular-utils';
import Collection from '../../Collection';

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

    @ViewChild('main')
    private scrollContainer!: ElementRef<HTMLElement>;

    constructor() {
        effect(() => {
            console.log('collection', this.collection());
        });
        withInMemoryScrolling(() => this.scrollContainer);
    }

}
