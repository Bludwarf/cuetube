import {Mapper} from '../persistence/mapper';
import {inject, Injectable} from '@angular/core';
import {DiscService} from '../disc/disc.service';
import {Emotions, findEmotion} from '../track/emotion';
import {parseTrackHash, TrackHash} from '../test/elo/types';
import {Playlist, PlaylistItem, PlaylistItemWithoutTrack, PlaylistItemWithTrack} from './playlist';

@Injectable({providedIn: 'root'})
export class PlaylistMapper extends Mapper<Playlist, PlaylistDto> {

    private readonly itemMapper = new ItemMapper();

    fromDto(dto: PlaylistDto): Playlist {
        const playlist = new Playlist(dto.name);

        playlist.items = this.itemMapper.fromDtoArray(dto.items, true);

        if (dto.emotion) {
            playlist.emotion = findEmotion(dto.emotion);
        }
        return playlist;
    }

    toDto(playlist: Playlist): PlaylistDto {
        return {
            name: playlist.name,
            items: this.itemMapper.toDtoArray(playlist.items),
            emotion: playlist.emotion?.key
        };
    }
}

export interface PlaylistDto {
    name: string;
    items: ItemDto[];
    emotion?: keyof Emotions;
}

class ItemMapper extends Mapper<PlaylistItem, ItemDto> {
    private readonly discService = inject(DiscService);

    fromDto(dto: ItemDto): PlaylistItem {
        const {discId, trackNumber} = parseTrackHash(dto.track);
        const disc = this.discService.getDisc(discId, false, false);
        const added = new Date(dto.added);
        if (disc) {
            return new PlaylistItemWithTrack(disc.getTrackByNumber(trackNumber), added);
        } else {
            return new PlaylistItemWithoutTrack(dto.track, added);
        }
    }

    toDto(item: PlaylistItem): ItemDto {
        return {
            track: item.trackHash,
            added: item.addedDate.toISOString(),
        };
    }
}

export interface ItemDto {
    track: TrackHash;
    // TODO typeof Date.toISOString()
    added: string;
}
