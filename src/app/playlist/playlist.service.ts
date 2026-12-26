import {inject, Injectable} from '@angular/core';
import {PersistedService} from '../persistence/persisted-service';
import {NotFoundError} from '../../persistence';
import {Playlist} from './playlist';
import {PersistedCache} from '../persistence/persisted-cache';
import {PlaylistMapper} from './playlist-mapper';
import {NotifyService} from '../notify.service';
import {Track} from '../track/track';

@Injectable({providedIn: 'root'})
export class PlaylistService implements PersistedService {

    private readonly persistedCache = new PersistedCache(
        persistence => persistence.getPlaylists(),
        (persistence, dtoArray) => persistence.postPlaylists(dtoArray),
        inject(PlaylistMapper),
    );
    private readonly notifyService = inject(NotifyService);

    private playlists: Playlist[] = [];

    // Lancé uniquement au démarrage de l'appli
    async load(): Promise<void> {
        await this.persistedCache.load();
    }

    async getPlaylists() {
        return await this.persistedCache.get();
    }

    async getPlaylist(playlistName: string) {
        const playlists = await this.getPlaylists();
        return playlists.find(playlist => playlist.name === playlistName); // TODO cache
    }

    async getLikedPlaylist() {
        return await this.getPlaylist('Titres likés');
    }

    setPlaylists(playlists: Playlist[]) {
        this.playlists = playlists;
    }

    updatePlaylist(updatedPlaylist: Playlist) {
        const index = this.requireIndexOf(updatedPlaylist.name);
        this.playlists.splice(index, 1, updatedPlaylist);
    }

    private requireIndexOf(playlistName: string) {
        const index = this.findIndexOf(playlistName);
        if (index === -1) {
            throw new NotFoundError(`Playlist introuvable : ${playlistName}`);
        }
        return index;
    }

    private findIndexOf(playlistName: string): number {
        for (let i = 0; i < this.playlists.length; i++) {
            const playlist = this.playlists[i];
            if (playlist.name === playlistName) {
                return i;
            }
        }
        return -1;
    }

    async save() {
        await this.persistedCache.save();
        this.notifyService.success('Playlists sauvegardées');
    }

    async changePlaylistName(name: string, newName: string) {
        const existingPlaylist = await this.getPlaylist(name);
        if (!existingPlaylist) {
            throw new Error(`Aucun disque à l'ID ${name}`);
        }
        existingPlaylist.name = newName;
    }

    removePlaylist(name: string) {
        const index = this.requireIndexOf(name);
        this.playlists.splice(index, 1);
    }

    async getOrCreatePlaylist(playlistName: string): Promise<Playlist> {
        let playlist = await this.getPlaylist(playlistName);
        if (!playlist) {
            playlist = new Playlist(playlistName);
            this.playlists.push(playlist);
            await this.save();
        }
        return playlist;
    }

    async savePlaylistDiscIds(playlistName: string, discIds: string[]): Promise<string[]> {
        const playlist = await this.getOrCreatePlaylist(playlistName);
        // playlist.discIds = discIds;
        await this.save();
        return discIds;
    }

    async deletePlaylist(playlistName: string): Promise<void> {
        this.removePlaylist(playlistName);
        await this.save();
    }

    toggle(track: Track, playlist: Playlist) {
        if (playlist.includes(track)) {
            playlist.remove(track);
        } else {
            playlist.add(track);
        }
    }
}
