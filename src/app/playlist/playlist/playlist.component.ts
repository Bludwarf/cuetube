import {Component, inject, OnInit} from '@angular/core';
import {injectPlaylist} from '../playlist.resolver';
import {hideLoader} from '../../app.component';
import {Disc, ImageField} from '../../disc/disc';
import {isItemWithTrack} from '../playlist';
import {JukeboxService} from '../../jukebox/jukebox.service';
import {toSignal} from '@angular/core/rxjs-interop';
import {ButtonComponent} from '../../button/button.component';
import {Track} from '../../track/track';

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

    protected getIcon(track: Track) {
        return this.getImage(track, 'icon');
    }

    protected getCover(track: Track) {
        return this.getImage(track, 'cover');
    }

    private getImage(track: Track, field: ImageField): URL | undefined {
        if (!track) {
            return undefined; // TODO renvoyer une pochette par défaut
        }
        return Disc.getImage(track.disc, field);
    }

    protected play(track: Track) {
        this.jukeboxService.play(track, this.playlist());
    }

    protected readonly isItemWithTrack = isItemWithTrack;
}
