import {CueDisc} from '../../cue-disc';
import {AlbumVideoTrack, SingleVideoTrack} from '../../google/youtube/track';
import {discFromDto, discToDto} from './disc';
import {cueDiscToDisc, discToCueDisc} from './cue-disc.mapper';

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

    it('derives a stable ID from the source when an imported CUE has no album title', () => {
        for (const title of [undefined, null, '', '  ']) {
            const cue = newCueDiscWithOneFile('abc12345678', ['Only track']);
            cue.id = undefined;
            cue.title = title;
            expect(cueDiscToDisc(cue).id).toBe('abc12345678');
            cue.files[0].name = 'https://archive.org/download/live-album/intro.mp3';
            expect(cueDiscToDisc(cue).id).toBe('live-album');
            cue.id = 'existing';
            expect(cueDiscToDisc(cue).id).toBe('existing');
        }
    });

    it('cueDiscToDisc maps a multi-track file to AlbumVideoTracks with startSeconds', () => {
        const cue = newCueDiscWithOneFile('abc12345678', ['Track 1', 'Track 2'], [0, 64]);
        const disc = cueDiscToDisc(cue);
        expect(disc.tracks.length).toBe(2);
        expect(disc.tracks[0].yt instanceof AlbumVideoTrack).toBe(true);
        expect((disc.tracks[0].yt as AlbumVideoTrack).startSeconds).toBe(0);
        expect((disc.tracks[1].yt as AlbumVideoTrack).startSeconds).toBe(64);
    });

    it('keeps one CUE file for consecutive timed segments with equivalent video URLs', () => {
        for (const alias of [' abc12345678 ', 'https://www.youtube.com/watch?v=abc12345678 ',
            'https://www.youtube.com/watch?%76=abc12345678']) {
            const disc = discFromDto({id: 'live', title: 'Live', tracks: [
                {yt: 'v=abc12345678&t=0'}, {yt: `v=${alias}&t=62`}, {yt: 'v=abc12345678&t=194'}
            ]});
            const cue = discToCueDisc(disc, 'editor');
            expect(cue.files.length).toBe(1);
            const imported = cueDiscToDisc(cue);
            expect(imported.tracks.map(t => (t.yt as AlbumVideoTrack).endSeconds)).toEqual([62, 194, undefined]);
            for (const model of [disc, discFromDto(discToDto(disc))]) {
                const segments = model.tracks.map(t => t.yt as AlbumVideoTrack);
                expect(segments.map(t => t.endSeconds)).toEqual([62, 194, undefined]);
                expect(segments[0].video.getTrackAt(100) === segments[1]).toBe(true);
                expect(discToDto(model).tracks[1].yt).toBe(`v=${alias}&t=62`);
                const player = discToCueDisc(model);
                expect(player.files.map(f => f.tracks.map(t => t.startSeconds))).toEqual([[0, 194], [62]]);
                expect(player.files[0].tracks[0].endSeconds).toBe(62);
                expect(player.files[1].tracks[0].endSeconds).toBe(194);
                expect(player.files[0].getTrackAt(100) === player.files[1].tracks[0]).toBe(true);
            }
        }
    });

    it('does not reuse an earlier timeline after a restart containing a video alias', () => {
        const disc = discFromDto({id: 'live', title: 'Live', tracks: [
            {yt: 'v=abc12345678&t=0'}, {yt: 'v=abc12345678&t=62'},
            {yt: 'v=abc12345678&t=0'}, {yt: 'v= abc12345678 &t=100'}, {yt: 'v=abc12345678&t=80'}
        ]});
        const expected = [62, undefined, 100, undefined, undefined];
        expect(disc.tracks.map(t => (t.yt as AlbumVideoTrack).endSeconds)).toEqual(expected);
        const cue = discToCueDisc(disc, 'editor');
        expect(cue.files.map(f => f.tracks.map(t => t.startSeconds))).toEqual([[0, 62], [0, 100], [80]]);
        expect(cue.tracks.map(t => t.endSeconds)).toEqual(expected);
    });

    it('keeps complete songs separate from timed segments of the same video', () => {
        for (const source of ['abc12345678', ' abc12345678 ']) {
            const disc = discFromDto({id: 'live', title: 'Live', tracks: [
                {yt: 'v=abc12345678'}, {yt: `v=${source}&t=62`}, {yt: 'v=abc12345678&t=194'}
            ]});
            const cue = discToCueDisc(disc, 'editor');
            expect(cue.files.map(f => f.tracks.map(t => t.startSeconds))).toEqual([[0], [62, 194]]);
            expect(cueDiscToDisc(cue).tracks[0].yt instanceof SingleVideoTrack).toBe(true);
            const player = discToCueDisc(disc);
            const song = player.files[0].tracks[0];
            song.file.duration = 250;
            expect(song.endSeconds).toBe(250);
            expect(song.file.getTrackAt(100) === song).toBe(true);
        }
    });

    it('starts a new FILE at every repeated or decreasing frame without changing track order', () => {
        const cases = [
            {times: [0, 0], frames: [[0], [0]]},
            {times: [0, 62, 0, 45], frames: [[0, 4650], [0, 3375]]},
            {times: [31, 15, 15], frames: [[2325], [1125], [1125]]},
            {times: [0, 0.005, 80], frames: [[0], [0, 6000]]},
            {times: [62.12, 62.132, 62.14], frames: [[4659], [4659, 4660]]},
            {times: [0, 62, 194, 0, 48], alias: 1, frames: [[0, 4650, 14550], [0, 3600]]},
            {times: [0, 0, 80], alias: 1, frames: [[0], [0], [6000]]}
        ];
        for (const {times, frames, alias} of cases) {
            const tracks = times.map((time, i) => ({
                title: String(i), yt: `v=${i === alias ? ' abc12345678 ' : 'abc12345678'}&t=${time}` as const
            }));
            const disc = discFromDto({id: 'live', title: 'Live', tracks});
            const cue = discToCueDisc(disc, 'editor');
            expect(cue.files.map(f => f.tracks.map(t => Math.round(t.startSeconds * 75)))).toEqual(frames);
            expect(cue.tracks.map(t => t.title)).toEqual(tracks.map(t => t.title));
            expect(cue.tracks.map(t => t.number)).toEqual(times.map((_, i) => i + 1));
            expect(discToDto(disc).tracks).toEqual(tracks);
        }
    });

    it('separates two complete songs even when their saved video IDs match', () => {
        const disc = discFromDto({id: 'live', title: 'Live', tracks: [
            {yt: 'v=abc12345678'}, {yt: 'v=abc12345678'}
        ]});
        expect(discToCueDisc(disc, 'editor').files.map(f => f.tracks.length)).toEqual([1, 1]);
        expect(discToCueDisc(disc).files.map(f => f.tracks.length)).toEqual([2]);
    });

    it('uses the saved video URLs for every file independently of the editor page', () => {
        const disc = discFromDto({id: 'live', title: 'Live', tracks: [
            {title: 'Intro', yt: 'v=abc12345678&t=0'},
            {title: 'Final', yt: 'v=abc12345678&t=194'},
            {title: 'Encore', yt: 'v=bbc12345678'}
        ]});
        const cue = discToCueDisc(disc);
        expect(cue.files.map(file => file.name)).toEqual([
            disc.tracks[0].yt.video.url.href,
            disc.tracks[2].yt.video.url.href
        ]);
        expect(cue.files.map(file => file.tracks.length)).toEqual([2, 1]);
    });

    it('leaves a saved watch link without an ID incomplete until corrected', () => {
        const disc = discFromDto({id: 'live', title: 'Live', tracks: [
            {title: 'Intro', yt: 'v=https://www.youtube.com/watch?list=PL1'}
        ]});
        const file = discToCueDisc(disc).files[0];
        expect(file.name).toBe('');
        expect(file.videoId).toBeNull();
        file.videoId = 'abc12345678';
        expect(file.name).toBe('https://www.youtube.com/watch?v=abc12345678');
    });

    it('imports legacy editor links without treating other FILE paths as YouTube videos', () => {
        const old = new CueDisc(CueParser.parse(`TITLE "Live"
FILE "https://example.test/edit-cue?id=live&v=abc12345678" MP3
  TRACK 01 AUDIO
  INDEX 01 00:00:00
FILE "https://example.test/cuetube/edit-cue?id=live&v=bbc12345678" MP3
  TRACK 02 AUDIO
  INDEX 01 00:00:00`));
        const dto = discToDto(cueDiscToDisc(old));
        expect(dto.tracks.map(track => track.yt)).toEqual(['v=abc12345678', 'v=bbc12345678']);
        expect(old.files.map(file => file.name)).toEqual([
            'https://www.youtube.com/watch?v=abc12345678',
            'https://www.youtube.com/watch?v=bbc12345678'
        ]);
        for (const name of ['local.mp3', 'https://archive.example/watch?v=abc12345678',
            'https://archive.org/download/folder/file%ZZ', 'https://archive.org/download/folder/song.mp3?x=1', '']) {
            old.files[0].name = name;
            expect(old.files[0].videoId).toBeNull();
            expect(old.files[0].name).toBe(name);
            const track = discToDto(cueDiscToDisc(old)).tracks[0];
            expect(track.yt).toBeUndefined();
            expect(track.ia).toBeUndefined();
        }
    });

    it('keeps Archive-only tracks in order in the editor without changing the player queue', () => {
        const disc = discFromDto({id: 'live', title: 'Live', tracks: [
            {title: 'Start', yt: 'v=abc12345678'},
            {title: 'Middle', ia: 'folder/CD 1/Été.mp3'},
            {title: 'End', yt: 'v=abc12345678&t=194'}
        ]});
        const cue = discToCueDisc(disc, 'editor');
        expect(cue.tracks.map(track => track.title)).toEqual(['Start', 'Middle', 'End']);
        expect(cue.files[1].name).toBe('https://archive.org/download/folder/CD%201%2F%C3%89t%C3%A9.mp3');
        expect(discToDto(cueDiscToDisc(cue)).tracks).toEqual(discToDto(disc).tracks);
        expect(discToCueDisc(disc).tracks.map(track => track.title)).toEqual(['Start', 'End']);
    });

    it('keeps a separate editable FILE for each missing or invalid source', () => {
        const disc = discFromDto({id: 'live', title: 'Live', tracks: [
            {title: 'Missing'}, {title: 'No file', ia: 'folder/ '}, {title: 'No folder', ia: '/song.mp3'},
            {title: 'Invalid', yt: 'v='}
        ]});
        const cue = discToCueDisc(disc, 'editor');
        expect(cue.files.map(file => file.name)).toEqual(['', '', '', '']);
        expect(cue.tracks.map(track => track.title)).toEqual(['Missing', 'No file', 'No folder', 'Invalid']);
        cue.files[0].videoId = 'abc12345678';
        expect(cue.files[0].hasValidSource).toBe(true);
        expect(cue.files[1].hasValidSource).toBe(false);
    });

    it('preserves frame boundaries and truncates fractional frames', () => {
        const times = [1 + 27 / 75, 59.999999, 60, 62.119999, 62.12, 62.132, 3600 + 74 / 75];
        const disc = discFromDto({id: 'live', title: 'Live', tracks: times.map(time => ({yt: `v=abc12345678&t=${time}` as const}))});
        const tracks = discToCueDisc(disc, 'editor').tracks;
        expect(tracks.map(track => track.startSeconds)).toEqual([
            1 + 27 / 75, 59 + 74 / 75, 60, 62 + 8 / 75, 62 + 9 / 75, 62 + 9 / 75, 3600 + 74 / 75
        ]);
    });

    it('keeps the original player file and track indices when a video reappears', () => {
        const disc = discFromDto({id: 'live', title: 'Live', tracks: [
            {title: 'Intro', yt: 'v=abc12345678&t=0'},
            {title: 'Verse', yt: 'v=abc12345678&t=62'},
            {title: 'Guest', yt: 'v=bbc12345678'},
            {title: 'Encore', yt: 'v=abc12345678&t=194'}
        ]});
        const cue = discToCueDisc(disc);
        expect(cue.files.map(f => f.videoId)).toEqual(['abc12345678', 'bbc12345678']);
        expect(cue.tracks.map(t => t.title)).toEqual(['Intro', 'Verse', 'Encore', 'Guest']);
        expect(cue.tracks.map(t => t.number)).toEqual([1, 2, 3, 4]);
        expect(cue.tracks.map(t => t.startSeconds)).toEqual([0, 62, 194, 0]);
        expect(cue.files[0].tracks[1].endSeconds).toBe(194);

        const editor = discToCueDisc(disc, 'editor');
        const saved = discToDto(cueDiscToDisc(editor));
        expect(saved.tracks).toEqual(discToDto(disc).tracks);
        expect(discToCueDisc(discFromDto(saved), 'editor').tracks.map(t => t.startSeconds)).toEqual([0, 62, 0, 194]);
    });

    it('keeps invalid DTO sources available for correction without selecting a video', () => {
        for (const yt of ['v=', 'v=  ', 'v=null', 'v=undefined', 'v=abc&v=def', 'v=https://youtube.com/watch?v=',
            'v=https://www.youtube.com/watch?v=abc12345678&v=bbc12345678'] as const) {
            const disc = discFromDto({id: 'live', title: 'Live', tracks: [
                {title: 'Fix me', yt}, {title: 'OK', yt: 'v=abc12345678'}
            ]});
            const files = discToCueDisc(disc).files;
            expect(files[0].hasValidSource).toBe(false);
            expect(files[1].videoId).toBe('abc12345678');
            expect(discToDto(disc).tracks[0].yt).toBe(yt);
        }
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
