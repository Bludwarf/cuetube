import {Component, ElementRef, ViewChild} from '@angular/core';
import {RouterLink, RouterOutlet} from '@angular/router';
import {GoogleDriveButtonComponent} from '../google-drive/google-drive-button/google-drive-button.component';
import {JukeboxComponent} from '../jukebox/jukebox.component';
import {withInMemoryScrolling} from '../../utils/angular-utils';

// TODO à renommer puisqu'en fait le composant n'est pas player mais jukebox
@Component({
    selector: 'app-page-with-jukebox',
    imports: [
        RouterOutlet,
        GoogleDriveButtonComponent,
        JukeboxComponent,
        RouterLink,
    ],
    templateUrl: './page-with-jukebox.component.html',
    styleUrl: './page-with-jukebox.component.css',
})
export class PageWithJukeboxComponent {

    @ViewChild('main')
    private scrollContainer!: ElementRef<HTMLElement>;

    constructor() {
        withInMemoryScrolling(() => this.scrollContainer);
    }

}
