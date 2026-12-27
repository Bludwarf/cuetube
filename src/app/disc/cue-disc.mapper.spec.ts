import {CueDisc} from '../../cue-disc';
import {AlbumVideoTrack, SingleVideoTrack} from '../../google/youtube/track';
import {cueDiscToDisc, discToCueDisc} from './cue-disc.mapper';
import {discFromDto, discToDto} from './disc';

describe('cue-disc.mapper', () => {

    function newCueDiscWithOneFile(videoId: string, trackTitles: string[], startSeconds: number[] = []): CueDisc {
        const cue = new CueDisc();
        cue.id = 'My_Disc';
        cue.title = 'My Disc';
        const file = cue.newFile();
        file.videoId = videoId;
        trackTitles.forEach((title, i) => {
            const track = file.newTrack();
            track.title = title;
            const s = startSeconds[i] ?? 0;
            track.indexes[0].time = new cuesheet.Time(Math.floor(s / 60), Math.floor(s % 60), Math.floor((s % 1) * 75));
        });
        return cue;
    }

    it('cueDiscToDisc maps a single-track file to a SingleVideoTrack', () => {
        const cue = newCueDiscWithOneFile('abc12345678', ['Only track']);
        const disc = cueDiscToDisc(cue);
        expect(disc.id).toBe('My_Disc');
        expect(disc.title).toBe('My Disc');
        expect(disc.tracks.length).toBe(1);
        expect(disc.tracks[0].title).toBe('Only track');
        expect(disc.tracks[0].yt instanceof SingleVideoTrack).toBe(true);
        expect(disc.tracks[0].yt.video.id).toBe('abc12345678');
    });

    it('cueDiscToDisc maps a multi-track file to AlbumVideoTracks with startSeconds', () => {
        const cue = newCueDiscWithOneFile('abc12345678', ['Track 1', 'Track 2'], [0, 64]);
        const disc = cueDiscToDisc(cue);
        expect(disc.tracks.length).toBe(2);
        expect(disc.tracks[0].yt instanceof AlbumVideoTrack).toBe(true);
        expect((disc.tracks[0].yt as AlbumVideoTrack).startSeconds).toBe(0);
        expect((disc.tracks[1].yt as AlbumVideoTrack).startSeconds).toBe(64);
    });

    it('keeps a second album starting partway through the same video after saving', () => {
        const videoId = 'abc12345678';
        const first = newCueDiscWithOneFile(videoId, ['A', 'B'], [0, 1800]);
        const second = newCueDiscWithOneFile(videoId, ['Suite']);
        second.title = 'Second album';
        second.files[0].tracks[0].indexes[0].time = new cuesheet.Time(62, 5, 1);

        const saved = [first, second].map(cue => discToDto(cueDiscToDisc(cue)));
        const [a, b] = saved.map(dto => discToCueDisc(discFromDto(dto)));
        expect(a.files[0].tracks[1].startSeconds).toBe(1800);
        expect(b.files[0].videoId).toBe(videoId);
        expect(b.files[0].tracks.length).toBe(1);
        expect(b.files[0].tracks[0].startSeconds).toBeCloseTo(3725 + 1 / 75, 6);
    });

    it('uses the playback index after a pregap and preserves each CUE frame', () => {
        const cue = newCueDiscWithOneFile('abc12345678', ['Suite']);
        const track = cue.files[0].tracks[0];
        const index = new cuesheet.Index();
        track.indexes[0].number = 0;
        index.number = 1;
        track.indexes.push(index);
        for (let frame = 0; frame < 75; ++frame) {
            index.time = new cuesheet.Time(62, 5, frame);
            const copy = discToCueDisc(cueDiscToDisc(cue));
            expect(copy.files[0].tracks[0].startSeconds).toBeCloseTo(track.startSeconds, 6);
        }
    });

    it('starts at INDEX 01 even when a later index marks a section', () => {
        const cue = newCueDiscWithOneFile('abc12345678', ['Suite'], [0]);
        const track = cue.files[0].tracks[0];
        track.indexes[0].number = 0;
        const start = new cuesheet.Index(1);
        start.time = new cuesheet.Time(12, 34);
        const section = new cuesheet.Index(2);
        section.time = new cuesheet.Time(14, 56);
        track.indexes.push(start, section);
        const copy = discToCueDisc(cueDiscToDisc(cue));
        expect(copy.files[0].tracks[0].startSeconds).toBe(754);
    });

    it('round-trip cueDiscToDisc -> discToCueDisc', () => {
        const cue = newCueDiscWithOneFile('abc12345678', ['Track 1', 'Track 2'], [0, 64]);
        const cue2 = discToCueDisc(cueDiscToDisc(cue));
        expect(cue2.id).toBe('My_Disc');
        expect(cue2.title).toBe('My Disc');
        expect(cue2.files.length).toBe(1);
        expect(cue2.files[0].videoId).toBe('abc12345678');
        expect(cue2.files[0].tracks.length).toBe(2);
        expect(cue2.files[0].tracks[0].title).toBe('Track 1');
        expect(cue2.files[0].tracks[1].title).toBe('Track 2');
        expect(cue2.files[0].tracks[1].startSeconds).toBe(64);
    });

});
