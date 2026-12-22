import {Component, OnInit} from '@angular/core';
import {injectAllPlaylists} from '../playlist.resolver';
import {RouterLink} from '@angular/router';
import {hideLoader} from '../../app.component';

@Component({
    imports: [
        RouterLink
    ],
    templateUrl: './playlist-list.component.html',
    styleUrl: './playlist-list.component.css',
})
export class PlaylistListComponent implements OnInit {
    protected allPlaylists = injectAllPlaylists();

    ngOnInit() {
        hideLoader();
    }
}
