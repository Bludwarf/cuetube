import {Component, inject, input, OnInit} from '@angular/core';
import {RouterLink, RouterOutlet} from '@angular/router';
import {GoogleDriveButtonComponent} from '../google-drive/google-drive-button/google-drive-button.component';
import {Title} from '@angular/platform-browser';
import {JukeboxComponent} from '../jukebox/jukebox.component';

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
export class PageWithPlayerComponent implements OnInit {
    protected readonly title = inject(Title);
    protected readonly elementToEditType = 'collection'; // TODO en dur pour tester
    protected readonly elementToEditId = 'Variété'; // TODO en dur pour tester

    ngOnInit() {
        console.log('PageWithPlayerComponent ngOnInit');
    }
}
