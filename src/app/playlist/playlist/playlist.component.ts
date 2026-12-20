import {Component, inject, OnInit} from '@angular/core';
import {injectPlaylist} from '../playlist.resolver';
import {hideLoader} from '../../app.component';
import {Disc, ImageField} from '../../disc/disc';
import {Item} from '../playlist';
import {JukeboxService} from '../../jukebox/jukebox.service';
import {toSignal} from '@angular/core/rxjs-interop';
import {ButtonComponent} from '../../button/button.component';

@Component({
    selector: 'app-playlist',
    imports: [
        ButtonComponent
    ],
    templateUrl: './playlist.component.html',
    styleUrl: './playlist.component.css',
})
export class PlaylistComponent implements OnInit {
    protected playlist = injectPlaylist();
    private readonly jukeboxService = inject(JukeboxService);
    protected currentTrack = toSignal(this.jukeboxService.currentTrack);
    protected showItemsWithoutTrack = false;

    ngOnInit() {
        hideLoader();
    }

    protected getIcon(item: Item) {
        return this.getImage(item, 'icon');
    }

    protected getCover(item: Item) {
        return this.getImage(item, 'cover');
    }

    private getImage(item: Item, field: ImageField) {
        return Disc.getImage(item.track.disc, field);
    }

    protected play(item: Item) {
        this.jukeboxService.play(item.track, this.playlist());
    }
}
