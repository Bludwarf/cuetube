import {Component, computed, inject, OnInit, resource} from '@angular/core';
import {injectTrack} from '../track.resolver';
import {ItemComponent} from '../../item/item/item.component';
import {PlaylistService} from '../../playlist/playlist.service';
import {StandaloneTrackItem} from './standalone-track-item';
import {hideLoader} from '../../app.component';
import {ActionItem} from './action-item';
import {ItemsContainerComponent} from '../../item/items-container/items-container.component';
import {Router} from '../../../utils/angular-utils';

@Component({
    selector: 'app-track-page',
    imports: [
        ItemComponent,
        ItemsContainerComponent
    ],
    templateUrl: './track-page.component.html',
    styleUrl: './track-page.component.css',
})
export class TrackPageComponent implements OnInit {
    protected readonly track = injectTrack();
    protected readonly item = computed<StandaloneTrackItem | undefined>(() => {
        if (!this.likedPlaylist.hasValue()) {
            return undefined;
        }
        const likedPlaylist = this.likedPlaylist.value();
        const track = this.track();
        return new StandaloneTrackItem(track, likedPlaylist.includes(track));
    });

    private readonly toggleLikeItem = computed(() => {
        const item = this.item();
        if (!item) {
            return;
        }
        const glyphiconCode = item.liked ? 'heart-empty' : 'heart';
        const titlePrefix = item.liked ? 'Supprimer des' : 'Ajouter aux';
        return new ActionItem(glyphiconCode, `${titlePrefix} Titres likés`, () => this.toggleLike());
    });
    private readonly albumItem = computed(() => {
        const discTitle = this.track()?.disc?.title;
        const titleSuffix = discTitle ? ` : ${discTitle}` : '';
        return new ActionItem('cd', `Accéder à l'album${titleSuffix}`, () => this.goToAlbum());
    });

    protected readonly items = computed(() =>
        this.item()
            ? [this.toggleLikeItem(), this.albumItem()].filter(Boolean)
            : []
    );

    private readonly likedPlaylist = resource({
        loader: () => this.playlistService.getLikedPlaylist(),
        equal: () => false, // Toujours considérer la valeur comme nouvelle après un reload()
    });
    private readonly playlistService = inject(PlaylistService);
    private readonly router = new Router();

    ngOnInit() {
        hideLoader();
    }

    async toggleLike() {
        this.playlistService.toggle(this.track(), this.likedPlaylist.value());
        await this.playlistService.save();
        this.likedPlaylist.reload();
    }

    async goToAlbum() {
        await this.router.navigate(['../..']);
    }
}
