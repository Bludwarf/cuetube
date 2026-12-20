import {ActivatedRouteSnapshot, ResolveFn} from '@angular/router';
import {inject, Signal} from '@angular/core';
import {injectActivatedRouteData} from '../../utils/angular-utils';
import {PlaylistService} from './playlist.service';
import {Playlist} from './playlist';

export const playlistResolver: ResolveFn<Playlist> = async (
    route: ActivatedRouteSnapshot,
) => {
    const playlistService = inject(PlaylistService);
    const playlistName = route.paramMap.get('name');
    return await playlistService.getPlaylist(playlistName);
};

export function injectPlaylist(): Signal<Playlist> {
    return injectActivatedRouteData('playlist');
}

export const allPlaylistsResolver: ResolveFn<Playlist[]> = async () => {
    const playlistService = inject(PlaylistService);
    return await playlistService.getPlaylists();
};

export function injectAllPlaylists(): Signal<Playlist[]> {
    return injectActivatedRouteData('allPlaylists');
}
