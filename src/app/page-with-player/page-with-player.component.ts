import {Component, ElementRef, ViewChild} from '@angular/core';
import {RouterOutlet} from '@angular/router';
import {GoogleDriveButtonComponent} from '../google-drive/google-drive-button/google-drive-button.component';
import {JukeboxComponent} from '../jukebox/jukebox.component';
import {withInMemoryScrolling} from '../../utils/angular-utils';

// TODO à renommer puisqu'en fait le composant n'est pas player mais jukebox
@Component({
    selector: 'app-page-with-player',
    imports: [
        RouterOutlet,
        GoogleDriveButtonComponent,
        JukeboxComponent,
    ],
    templateUrl: './page-with-player.component.html',
    styleUrl: './page-with-player.component.css',
})
export class PageWithPlayerComponent {

    @ViewChild('main')
    private scrollContainer!: ElementRef<HTMLElement>;

    constructor() {
        withInMemoryScrolling(() => this.scrollContainer);
    }

}
