import {Disc, discFromDto, discToDto} from './disc';
import {Track} from '../track/track';
import {InternetArchiveTrack} from '../internet-archive/track';
import {AlbumVideoTrack, SingleVideoTrack} from '../../google/youtube/track';
import {YouTubeVideo} from '../../google/youtube/video';

describe('Disc', () => {

    it('constructor', () => {
        const disc = new Disc('minecraft', 'Minecraft');
        expect(disc).toBeDefined();
    });

    it('track iterator', () => {
        const disc = new Disc('minecraft', `Minecraft`);
        const track1 = disc.newTrack(`Key`);
        const track2 = disc.newTrack(`Subwoofer Lullaby`);

        const tracks: Track[] = [];
        for (const track of disc) {
            tracks.push(track);
        }

        expect(tracks).toEqual([
            track1,
            track2,
        ]);
    });

    it('getTrackByNumber', () => {
        const disc = new Disc('minecraft', `Minecraft`);
        const track1 = disc.newTrack(`Key`);
        const track2 = disc.newTrack(`Subwoofer Lullaby`);

        expect(disc.getTrackByNumber(1)).toBe(track1);
        expect(disc.getTrackByNumber(2)).toBe(track2);
    });

    it('playable', () => {
        const disc = new Disc('d', 'd');
        disc.newTrack('a');
        expect(disc.playable).toBe(false);
        disc.tracks[0].yt = new SingleVideoTrack(new YouTubeVideo('abc12345678'));
        expect(disc.playable).toBe(true);
    });

    it('getImage falls back to first YouTube track, then to the other field', () => {
        const disc = new Disc('d', 'd');
        expect(Disc.getImage(disc, 'cover', 'icon')).toBeUndefined();
        const track = disc.newTrack('a');
        track.yt = new SingleVideoTrack(new YouTubeVideo('abc12345678'));
        expect(Disc.getImage(disc, 'icon', 'cover').toString()).toBe('https://img.youtube.com/vi/abc12345678/default.jpg');
        disc.cover = new URL('https://example.com/cover.jpg');
        expect(Disc.getImage(disc, 'cover', 'icon').toString()).toBe('https://example.com/cover.jpg');
        expect(Disc.getImage(disc, 'icon', 'cover').toString()).toBe('https://img.youtube.com/vi/abc12345678/default.jpg');
    });

    it('discToDto / discFromDto round-trip', () => {
        const disc = new Disc('Minecraft', 'Minecraft');
        disc.performer = 'C418';
        const track1 = disc.newTrack('Key');
        track1.yt = new AlbumVideoTrack(new YouTubeVideo('Dg0IjOzopYU'), 0);
        const track2 = disc.newTrack('Door');
        track2.yt = new SingleVideoTrack(new YouTubeVideo('abc12345678'));
        const track3 = disc.newTrack(null);
        track3.ia = new InternetArchiveTrack('folder', 'file.mp3');

        const dto = discToDto(disc);
        expect(dto).toEqual({
            id: 'Minecraft',
            title: 'Minecraft',
            performer: 'C418',
            tracks: [
                {title: 'Key', yt: 'v=Dg0IjOzopYU&t=0'},
                {title: 'Door', yt: 'v=abc12345678'},
                {ia: 'folder/file.mp3'},
            ],
        });

        const parsed = discFromDto(JSON.parse(JSON.stringify(dto)));
        expect(parsed.id).toBe('Minecraft');
        expect(parsed.performer).toBe('C418');
        expect(parsed.tracks.length).toBe(3);
        expect(parsed.tracks[0].yt instanceof AlbumVideoTrack).toBe(true);
        expect((parsed.tracks[0].yt as AlbumVideoTrack).startSeconds).toBe(0);
        expect((parsed.tracks[0].yt as AlbumVideoTrack).video.id).toBe('Dg0IjOzopYU');
        expect(parsed.tracks[1].yt instanceof SingleVideoTrack).toBe(true);
        expect(parsed.tracks[2].title).toBeNull();
        expect(parsed.tracks[2].ia.folder).toBe('folder');
        expect(parsed.tracks[2].ia.file).toBe('file.mp3');
    });

    it('discToDto omits null/undefined attributes', () => {
        const disc = new Disc('SOS', 'SOS');
        disc.performer = null;
        disc.newTrack(null);
        const dtoJson = JSON.stringify(discToDto(disc));
        expect(dtoJson).not.toContain('null');
        expect(dtoJson).not.toContain('undefined');
    });

    it('discFromDto parses decimal t and full YouTube URL', () => {
        const parsed = discFromDto({
            id: 'Le_Grand_Bleu',
            title: 'Le Grand Bleu',
            tracks: [
                {title: 'Sailing to Death', yt: 'v=F2lZbBLHB-I&t=381.8666666666667'},
                {title: 'Castle Age Combat', yt: 'v=https://music.youtube.com/watch?v=QqVJPIcRzvk'},
            ],
        });
        const albumTrack = parsed.tracks[0].yt as AlbumVideoTrack;
        expect(albumTrack instanceof AlbumVideoTrack).toBe(true);
        expect(albumTrack.startSeconds).toBeCloseTo(381.8666666666667);
        expect(albumTrack.video.id).toBe('F2lZbBLHB-I');
        const singleTrack = parsed.tracks[1].yt as SingleVideoTrack;
        expect(singleTrack instanceof SingleVideoTrack).toBe(true);
        expect(singleTrack.video.id).toBe('QqVJPIcRzvk');
    });

});
