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

    protected readonly likeItem = new ActionItem('heart', 'Ajouter aux Titres likés', () => this.like());
    protected readonly unlikeItem = new ActionItem('heart-empty', 'Supprimer des Titres likés', () => this.unlike());
    protected readonly albumItem = new ActionItem('cd', `Accéder à l'album`, () => this.goToAlbum());

    protected get items(): ActionItem[] {
        const items: ActionItem[] = [];
        const item = this.item();
        if (!item) {
            return items;
        }

        if (item.liked) {
            items.push(this.unlikeItem);
        } else {
            items.push(this.likeItem);
        }
        items.push(this.albumItem);
        return items;
    }

    private readonly likedPlaylist = resource({
        loader: () => this.playlistService.getLikedPlaylist(),
    });
    private readonly playlistService = inject(PlaylistService);
    private readonly router = new Router();

    ngOnInit() {
        hideLoader();
    }

    async like() {
        await this.switchLike(true);
    }

    async unlike() {
        await this.switchLike(false);
    }

    async switchLike(liked: boolean) {
        const likedPlaylist = await this.playlistService.getLikedPlaylist();
        const track = this.track();
        if (liked) {
            if (!likedPlaylist.includes(track)) {
                likedPlaylist.add(track);
                await this.playlistService.save();
                this.likedPlaylist.reload();
            }
        } else {
            if (likedPlaylist.includes(track)) {
                likedPlaylist.remove(track);
                await this.playlistService.save();
                this.likedPlaylist.reload();
            }
        }
    }

    async goToAlbum() {
        await this.router.navigate(['../..']);
    }
}
