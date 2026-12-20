import {Mapper} from '../persistence/mapper';
import {Item, Playlist} from './playlist';
import {inject, Injectable} from '@angular/core';
import {DiscService} from '../disc/disc.service';
import {Emotions, findEmotion} from '../track/emotion';
import {hashTrack, splitTrackHash, TrackHash} from '../test/elo/types';
import {NotFoundError} from '../../persistence';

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

class ItemMapper extends Mapper<Item, ItemDto> {
    private readonly discService = inject(DiscService);

    fromDto(dto: ItemDto): Item {
        const {discId, trackNumber} = splitTrackHash(dto.track);
        const disc = this.discService.getDisc(discId);
        if (!disc) {
            throw new NotFoundError(`Disque introuvable ${discId}`);
        }
        return new Item(disc.getTrackByNumber(trackNumber), new Date(dto.added));
    }

    toDto(item: Item): ItemDto {
        return {
            track: hashTrack(item.track),
            added: item.addedDate.toISOString(),
        };
    }
}

export interface ItemDto {
    track: TrackHash;
    // TODO typeof Date.toISOString()
    added: string;
}
