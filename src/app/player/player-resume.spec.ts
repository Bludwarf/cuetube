import {BehaviorSubject} from 'rxjs';
import {CueDisc} from '../../cue-disc';
import {AlbumVideoTrack} from '../../google/youtube/track';
import {CurrentPlayerState} from '../../LocalStorageTypes';
import {discToCueDisc} from '../disc/cue-disc.mapper';
import {discFromDto, discToDto} from '../disc/disc';
import {JukeboxComponent} from '../jukebox/jukebox.component';
import {JukeboxService, TrackEndedAction} from '../jukebox/jukebox.service';
import {AlbumVideoTrackPlayerComponent} from '../youtube/album-video-track-player/album-video-track-player.component';
import {LocalStoragePrefsService} from '../local-storage-prefs.service';
import {PlayerComponent} from './player.component';

describe('Playback of saved discs', () => {
    // Exercise the real resume and loadTrack paths without starting an iframe or reading local storage.
    function resume(disc: CueDisc, state: CurrentPlayerState, shuffle = false) {
        // The original player can log circular track objects when handling stale times.
        const loadVideoById = jasmine.createSpy('loadVideoById');
        const player: PlayerComponent = Object.assign(Object.create(PlayerComponent.prototype), {
            prefs: {getCurrentPlayerState: () => ({discId: disc.id, ...state})},
            discs: [disc], shuffle,
            showOnlyPlaylist: () => {},
            currentTrackSubject: new BehaviorSubject(undefined),
            player: {loadVideoById},
        });
        player.onYouTubeIframeAPIReady();
        return {track: player.currentTrack, loadVideoById};
    }

    const saved = discFromDto({id: 'live', title: 'Live', tracks: [
        {title: 'Intro', yt: 'v=abc12345678&t=0'},
        {title: 'Verse', yt: 'v=abc12345678&t=62'},
        {title: 'Guest', yt: 'v=bbc12345678'},
        {title: 'Encore', yt: 'v=abc12345678&t=194'}
    ]});

    it('opens the CUE editor with the source ID when the video has no track list', () => {
        const setItem = jasmine.createSpy('setItem');
        const player: PlayerComponent = Object.assign(Object.create(PlayerComponent.prototype), {
            persistenceService: {localStoragePersistence: {setItem}},
            getVideoSnippet: (_, done) => done(null, {title: 'Live', description: '', channelTitle: 'Band'})
        });
        const open = spyOn(window, 'open').and.returnValue({focus() {}} as Window);
        spyOn(window, 'alert');
        spyOn(console, 'error');
        player.createNewDiscFromVideoId('abc12345678', 'https://www.youtube.com/watch?v=abc12345678', undefined);
        expect(setItem.calls.mostRecent().args[0]).toBe('discToCreate');
        expect(open).toHaveBeenCalledWith('edit-cue?id=abc12345678', '_blank');
    });

    it('resumes the third track of the first video at the saved position', () => {
        const result = resume(discToCueDisc(saved), {fileIndex: 0, trackIndex: 2, time: 201});
        expect(result.track.title).toBe('Encore');
        expect(result.loadVideoById).toHaveBeenCalledWith({
            videoId: 'abc12345678', startSeconds: 201, endSeconds: undefined
        });
    });

    it('keeps the saved file index after two identical ambiguous links and skips both entries', () => {
        const yt = 'v=https://www.youtube.com/watch?v=abc12345678&v=bbc12345678';
        const model = discFromDto({id: 'mix', title: 'Mix', tracks: [
            {title: 'Bad 1', yt}, {title: 'Bad 2', yt}, {title: 'OK', yt: 'v=ccc12345678'}
        ]});
        const disc = discToCueDisc(model);
        expect(disc.files.map(file => file.tracks.length)).toEqual([2, 1]);
        expect(disc.nextTrack(false).title).toBe('OK');
        disc.nextTracks = [1, 2, 3];
        expect(disc.nextTrack(true).title).toBe('OK');
        expect(resume(disc, {fileIndex: 0, trackIndex: 1, time: 5}).loadVideoById).not.toHaveBeenCalled();
        const result = resume(disc, {fileIndex: 1, trackIndex: 0, time: 17});
        expect(result.track.title).toBe('OK');
        expect(result.loadVideoById).toHaveBeenCalledWith({
            videoId: 'ccc12345678', startSeconds: 17, endSeconds: undefined
        });
        const service = new JukeboxService();
        service.play(model);
        expect(service.currentTrack.value?.yt.video.id).toBe('ccc12345678');
    });

    it('distinguishes old grouped indices from newly saved positions after an ambiguous link', () => {
        const model = discFromDto({id: 'mix', title: 'Mix', tracks: [
            {title: 'Bad', yt: 'v=https://www.youtube.com/watch?v=abc12345678&v=bbc12345678'},
            {title: 'A', yt: 'v=abc12345678'}, {title: 'C', yt: 'v=ccc12345678'}
        ]});
        const disc = discToCueDisc(model);
        const old = {fileIndex: 1, trackIndex: 0, time: 17};
        const result = resume(disc, old);
        expect(result.track.title).toBe('C');
        expect(result.loadVideoById).toHaveBeenCalledWith({
            videoId: 'ccc12345678', startSeconds: 17, endSeconds: undefined
        });
        expect(resume(disc, {...old, fileIndex: 0, trackIndex: 1}).track.title).toBe('A');
        expect(resume(disc, {...old, fileIndex: 0}).loadVideoById).not.toHaveBeenCalled();
        expect(resume(disc, {...old, fileIndex: 2}).loadVideoById).not.toHaveBeenCalled();
        const set = jasmine.createSpy('set');
        const prefs: LocalStoragePrefsService = Object.assign(Object.create(LocalStoragePrefsService.prototype), {set});
        for (const fileIndex of [1, 2]) {
            const currentTrack = disc.files[fileIndex].tracks[0];
            prefs.savePlayerState({currentTrack, getCurrentCollectionNames: () => [], slider: {value: 17}} as PlayerComponent);
            const state = set.calls.mostRecent().args[1];
            expect(state.videoId).toBe(currentTrack.file.videoId);
            expect(resume(discToCueDisc(model), state).track.title).toBe(currentTrack.title);
            expect(resume(disc, {...state, videoId: 'mismatch'}).loadVideoById).not.toHaveBeenCalled();
        }
    });

    it('ignores invalid Archive paths in the queue and binds only the usable source', () => {
        const model = discFromDto({id: 'mix', title: 'Mix', tracks: [
            {yt: 'v=', ia: '/file'}, {ia: 'folder/ '}, {ia: 'folder/..'},
            {yt: 'v=abc12345678', ia: '/file'}, {yt: 'v=', ia: 'folder/song.mp3'}
        ]});
        const service = new JukeboxService();
        const component = Object.assign(Object.create(JukeboxComponent.prototype), {
            jukeboxService: service, playAfterNextRender: jasmine.createSpy('render')
        });
        component.ngOnInit();
        expect(model.tracks.map(t => t.playable)).toEqual([false, false, false, true, true]);
        expect(discToCueDisc(model, 'editor').files.map(f => f.hasValidSource)).toEqual([false, false, false, true, true]);
        service.play(model);
        expect(component.internetArchiveTrack).toBeUndefined();
        expect(component.youtubeTrack).toBe(model.tracks[3].yt);
        service.next();
        expect(component.internetArchiveTrack).toBe(model.tracks[4].ia);
        expect(component.youtubeTrack).toBeUndefined();
    });

    it('ends the verse at 194 and never uses a stale time to select another track', () => {
        spyOn(console, 'error');
        for (const time of [1, 194, 201]) {
            const result = resume(discToCueDisc(saved), {fileIndex: 0, trackIndex: 1, time});
            expect(result.track.title).toBe('Verse');
            expect(result.loadVideoById).toHaveBeenCalledWith({
                videoId: 'abc12345678', startSeconds: 62, endSeconds: 194
            });
        }
    });

    it('restores a saved slider string only within the selected track', () => {
        for (const value of ['113', '194', '201', '', 'not a time']) {
            const state = JSON.parse(JSON.stringify({fileIndex: 0, trackIndex: 1, time: value}));
            const result = resume(discToCueDisc(saved), state);
            expect(result.track.title).toBe('Verse');
            expect(result.loadVideoById).toHaveBeenCalledWith({
                videoId: 'abc12345678', startSeconds: value === '113' ? 113 : 62, endSeconds: 194
            });
        }
    });

    it('ignores a missing file or track without applying its time to a different song', () => {
        for (const [fileIndex, trackIndex] of [[9, 0], [0, 9], [-1, 0], [0, -1]]) {
            const result = resume(discToCueDisc(saved), {fileIndex, trackIndex, time: 201});
            expect(result.loadVideoById).not.toHaveBeenCalled();
        }
    });

    it('does not discard a second history entry when the previous source no longer exists', () => {
        const disc = discToCueDisc(discFromDto({id: 'mix', title: 'Mix', tracks: [
            {yt: 'v=abc12345678'}, {yt: 'v='}, {yt: 'v=ccc12345678'}
        ]}));
        for (const [fileIndex, trackIndex] of [[1, 0], [9, 0], [0, 9]]) {
            const first = {discIndex: 0, fileIndex: 0, trackIndex: 0};
            const previous = {discIndex: 0, fileIndex, trackIndex};
            const current = {discIndex: 0, fileIndex: 2, trackIndex: 0};
            const history = [first, previous, current];
            const loadTrack = jasmine.createSpy('loadTrack');
            const player = Object.assign(Object.create(PlayerComponent.prototype), {discs: [disc], history, loadTrack});
            player.previous();
            expect(loadTrack).not.toHaveBeenCalled();
            expect(history).toEqual([first, current]);
        }
    });

    it('uses the same segment boundaries as the export while retaining old file positions', () => {
        const model = discFromDto({id: 'mix', title: 'Mix', tracks: [
            {title: 'A', yt: 'v=abc12345678&t=0'},
            {title: 'B', yt: 'v=https://www.youtube.com/watch?%76=abc12345678&t=62'},
            {title: 'C', yt: 'v=abc12345678&t=194'}
        ]});
        const disc = discToCueDisc(model);
        expect(disc.files.map(f => f.tracks.map(t => t.title))).toEqual([['A', 'C'], ['B']]);
        const exported = discToCueDisc(model, 'editor').tracks;
        for (const [fileIndex, trackIndex, position, time] of [[0, 0, 0, 1], [1, 0, 1, 63], [0, 1, 2, 195]]) {
            const result = resume(disc, {fileIndex, trackIndex, time});
            expect(result.track.title).toBe(exported[position].title);
            expect(result.loadVideoById).toHaveBeenCalledWith({
                videoId: 'abc12345678', startSeconds: time, endSeconds: [62, 194, undefined][position]
            });
        }
    });

    function preferences(saved) {
        const prefs: LocalStoragePrefsService = Object.assign(Object.create(LocalStoragePrefsService.prototype), {
            hasDisc: () => true, getDisc: () => saved, saveDisc: (_, value) => saved = value
        });
        return prefs;
    }

    for (const source of [' abc12345678 ', 'https://www.youtube.com/watch?v=abc12345678 ',
        'https://www.youtube.com/watch?%76=abc12345678']) {
        it('keeps resume, disabled and shuffle indices for ' + source, () => {
            const model = discFromDto({id: 'mix', title: 'Mix', tracks: [
                {title: 'A', yt: 'v=abc12345678'}, {title: 'Other', yt: `v=${source}`},
                {title: 'C', yt: 'v=ccc12345678'}, {title: 'D', yt: 'v=ddd12345678'}
            ]});
            const prefs = preferences({disabledByYouTubeFileIndices: [2, 8], disabledTrackIndices: [1], nextTracks: [3, 2, 4]});
            const check = (disc: CueDisc) => {
                expect(disc.files.map(f => f.videoId)).toEqual(['abc12345678', 'abc12345678', 'ccc12345678', 'ddd12345678']);
                expect(resume(disc, {fileIndex: 2, trackIndex: 0, time: 17}).track.title).toBe('C');
                prefs.restoreDisc(disc);
                expect(disc.disabledByYouTubeFiles.map(f => f.tracks[0].title)).toEqual(['C']);
                expect(disc.disabledTracks.map(t => t.title)).toEqual(['Other']);
                expect(resume(disc, {fileIndex: 0, trackIndex: 0, time: 17}, true).track.title).toBe('A');
                expect(disc.nextTracks.map(n => disc.tracks[n - 1].title)).toEqual(['C', 'Other', 'D']);
                prefs.saveDiscs([disc]);
            };
            check(discToCueDisc(model));
            model.title = 'Renamed';
            const dto = discToDto(model);
            expect(dto.tracks[1].yt).toBe(`v=${source}`);
            check(discToCueDisc(discFromDto(dto)));
        });

        it('keeps the first segment playing at one second for ' + source, () => {
            const model = discFromDto({id: 'mix', title: 'Mix', tracks: [
                {yt: 'v=abc12345678&t=0'}, {yt: `v=${source}&t=0`}, {yt: 'v=abc12345678&t=80'}
            ]});
            for (const disc of [model, discFromDto(discToDto(model))]) {
                const first = disc.tracks[0].yt as AlbumVideoTrack;
                expect(first.video).toBe(disc.tracks[2].yt.video);
                expect(first.video).not.toBe(disc.tracks[1].yt.video);
                expect(first.endSeconds).toBe(80);
                expect(discToCueDisc(disc).files[0].tracks[0].endSeconds).toBe(80);
                expect(discToCueDisc(disc, 'editor').files.map(f => f.tracks.length)).toEqual([1, 1, 1]);
                const next = jasmine.createSpy('next');
                const player = Object.assign(Object.create(AlbumVideoTrackPlayerComponent.prototype), {
                    currentTrack: () => first, videoToPlay: () => first.video, youtubePlayerComponent: {getCurrentTime: () => 1},
                    currentTime: {set: () => {}}, trackEndedAction: () => TrackEndedAction.NEXT, next: {emit: next}
                });
                player.checkCurrentTime();
                player.stopCheckingCurrentTime();
                expect(next).not.toHaveBeenCalled();
            }
        });
    }

    it('restores a shared legacy group without playing the wrong video for encoded query keys', () => {
        const model = discFromDto({id: 'mix', title: 'Mix', tracks: [
            {yt: 'v=https://youtube.com/watch?%76=abc12345678'}, {yt: 'v=ccc12345678'},
            {yt: 'v=https://youtube.com/watch?%76=bbc12345678'}
        ]});
        const disc = discToCueDisc(discFromDto(discToDto(model)));
        const result = resume(disc, {fileIndex: 0, trackIndex: 1, time: 13});
        expect(result.loadVideoById).toHaveBeenCalledWith({
            videoId: 'bbc12345678', startSeconds: 13, endSeconds: undefined
        });
        preferences({disabledByYouTubeFileIndices: [0], nextTracks: [1, 2, 3]}).restoreDisc(disc);
        expect(disc.disabledByYouTubeFiles.map(f => f.videoId)).toEqual(['abc12345678', 'bbc12345678']);
        expect(disc.nextTracks).toEqual([1, 3, 2]);
    });

    it('stops disc repeat when no enabled track remains and wraps to an enabled track otherwise', () => {
        const disc = discToCueDisc(discFromDto({id: 'mix', title: 'Mix', tracks: [
            {yt: 'v=abc12345678'}, {yt: 'v=https://www.youtube.com/watch?v=abc12345678&v=bbc12345678'},
            {yt: 'v=ccc12345678'}
        ]}));
        const [first, invalid, last] = disc.tracks;
        last.file.disabledByYouTube = true;
        const loadTrack = jasmine.createSpy('loadTrack');
        const player = Object.assign(Object.create(PlayerComponent.prototype), {
            discs: [disc], currentTrack: last, repeatMode: 'disc', shuffle: false, loadTrack
        });
        player.next();
        expect(loadTrack).toHaveBeenCalledTimes(1);
        expect(loadTrack).toHaveBeenCalledWith(first, true);
        loadTrack.calls.reset();
        first.enabledByUser = false;
        for (const track of disc.tracks) {
            // Fail promptly if a regression tries to cycle through an unplayable disc.
            spyOnProperty(track, 'next', 'get').and.throwError('No playable track');
        }
        player.next();
        expect(loadTrack).not.toHaveBeenCalled();
        expect(invalid.file.videoId).toBeNull();
        expect(last.file.disabledByYouTube).toBe(true);
    });

    it('translates legacy file, track and shuffle preferences once, ignoring stale indices', () => {
        const yt = 'v=https://www.youtube.com/watch?v=abc12345678&v=bbc12345678';
        const a = {title: 'A', yt: 'v=abc12345678'} as const;
        const c = {title: 'C', yt: 'v=ccc12345678'} as const;
        for (const order of [[a, c], [c, a]]) {
            const model = discFromDto({id: 'mix', title: 'Mix', tracks: [{title: 'Bad', yt}, ...order]});
            const prefs = preferences({
                disabledByYouTubeFileIndices: [9, 1], disabledTrackIndices: [8, 1], nextTracks: [9, 3, 2]
            });
            for (let round = 0; round < 2; round++) {
                const disc = discToCueDisc(model);
                prefs.restoreDisc(disc);
                expect(disc.disabledByYouTubeFiles.map(f => f.tracks[0].title)).toEqual(['C']);
                expect(disc.disabledTracks.map(t => t.title)).toEqual(['A']);
                expect(disc.nextTracks.map(n => disc.tracks[n - 1].title)).toEqual(['C', 'A']);
                prefs.saveDiscs([disc]);
                expect(prefs.getDisc('mix').indexVersion).toBe(2);
            }
        }
    });

    it('skips Archive-only discs when saving the legacy player queue', () => {
        const archive = discFromDto({id: 'archive', title: 'Archive', tracks: [{ia: 'live/song.mp3'}]});
        const saveDisc = jasmine.createSpy('saveDisc');
        const prefs = Object.assign(Object.create(LocalStoragePrefsService.prototype), {saveDisc});
        prefs.saveDiscs([discToCueDisc(archive), discToCueDisc(saved)]);
        expect(saveDisc.calls.count()).toBe(1);
        expect(saveDisc.calls.first().args[0]).toBe(saved.id);
    });

    it('restores existing disabled files and tracks despite stale preference indices', () => {
        const disc = discToCueDisc(saved);
        const prefs: LocalStoragePrefsService = Object.assign(Object.create(LocalStoragePrefsService.prototype), {
            hasDisc: () => true, getDisc: () => ({
                disabledByYouTubeFileIndices: [9, 1], disabledTrackIndices: [2], nextTracks: [9, 4, 3, 2]
            })
        });
        prefs.restoreDisc(disc);
        expect(disc.files[1].disabledByYouTube).toBe(true);
        expect(disc.files[0].tracks[2].enabledByUser).toBe(false);
        expect(disc.nextTrack(true).title).toBe('Verse');
    });

    it('skips empty video IDs for automatic selection and resume', () => {
        const disc = discToCueDisc(discFromDto({id: 'mix', title: 'Mix', tracks: [
            {yt: 'v='}, {yt: 'v=bbc12345678'}
        ]}));
        expect(disc.files[0].enabled).toBe(false);
        expect(disc.tracks[0].enabled).toBe(false);
        expect(disc.nextTrack(false)?.number).toBe(2);
        disc.nextTracks = [1, 2];
        expect(disc.nextTrack(true)?.number).toBe(2);
        expect(resume(disc, {fileIndex: 0, trackIndex: 0, time: 5}).loadVideoById).not.toHaveBeenCalled();
        disc.removeFile(disc.files[1]);
        expect(disc.playable).toBe(false);
        expect(disc.nextTrack(true)?.number).toBeUndefined();
    });

    it('advances from a disabled track in playlist order, skipping unplayable entries', () => {
        const disc = discFromDto({id: 'mix', title: 'Mix', tracks: [
            {yt: 'v=abc12345678'}, {yt: 'v=bbc12345678'}, {yt: 'v='}, {ia: 'folder/file.mp3'}
        ]});
        const service = new JukeboxService();
        const errors = spyOn(console, 'error');
        service.play(disc.tracks[1], disc);
        disc.tracks[1].yt.video.disabledByYouTube = true;
        service.next();
        expect(service.currentTrack.value?.number).toBe(4);
        expect(errors).not.toHaveBeenCalled();
    });

    it('shuffles to the only playable alternative and stops emitting when none remain', () => {
        const disc = discFromDto({id: 'mix', title: 'Mix', tracks: [
            {yt: 'v=abc12345678'}, {yt: 'v='}, {yt: 'v=bbc12345678'}
        ]});
        const service = new JukeboxService();
        service.shuffle = true;
        service.play(disc.tracks[2], disc);
        disc.tracks[2].yt.video.disabledByYouTube = true;
        service.next();
        expect(service.currentTrack.value?.number).toBe(1);
        const emit = spyOn(service.currentTrack, 'next').and.callThrough();
        service.next();
        expect(emit).toHaveBeenCalledTimes(1);
        disc.tracks[0].yt.video.disabledByYouTube = true;
        spyOn(console, 'error');
        service.next();
        service.play(disc);
        expect(emit).toHaveBeenCalledTimes(1);
    });

    it('skips invalid video IDs in the jukebox and preserves an alternative audio source', () => {
        const disc = discFromDto({id: 'mix', title: 'Mix', tracks: [
            {yt: 'v='}, {yt: 'v=bbc12345678'}, {yt: 'v=abc&v=def'}, {yt: 'v=', ia: 'folder/file.mp3'}
        ]});
        expect(disc.tracks.map(t => t.playable)).toEqual([false, true, false, true]);
        const service = new JukeboxService();
        service.play(disc.tracks[0]);
        expect(service.currentTrack.value?.number).toBeUndefined();
        service.play(disc);
        expect(service.currentTrack.value?.number).toBe(2);
        service.next();
        expect(service.currentTrack.value?.number).toBe(4);
        service.play(disc.tracks[1], disc);
        service.next();
        expect(service.currentTrack.value?.number).toBe(4);
        service.shuffle = true;
        service.next();
        expect(service.currentTrack.value?.number).toBe(2);
    });
});
