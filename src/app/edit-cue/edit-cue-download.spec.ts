import {ComponentFixture, TestBed} from '@angular/core/testing';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, provideRouter, RouterLink} from '@angular/router';
import {EMPTY, of} from 'rxjs';
import {DiscEditorComponent} from '../disc/disc-editor/disc-editor.component';
import {DiscDto, discFromDto, discToDto} from '../disc/disc';
import {cueDiscToDisc, discToCueDisc} from '../disc/cue-disc.mapper';
import {ReleaseRepository} from '../musicbrainz/release-repository';
import {YouTubeService} from '../../google/you-tube.service';
import {YouTubeTrackDto} from '../../google/youtube/track';
import {PlaylistService} from '../playlist/playlist.service';
import {GistService} from '../github/gist.service';
import {InternetArchiveService} from '../internet-archive/internet-archive.service';
import {NotifyService} from '../notify.service';
import {CueDisc} from '../../cue-disc';
import {DiscService} from '../disc/disc.service';
import {EditCueFileComponent} from '../edit-cue-file/edit-cue-file.component';
import {LocalStoragePrefsService} from '../local-storage-prefs.service';
import {EditCueComponent} from './edit-cue.component';

describe('EditCueComponent download', () => {
    let fixture: ComponentFixture<EditCueComponent>;
    let disc: CueDisc;
    let createUrl: jasmine.Spy;
    let click: jasmine.Spy;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            declarations: [EditCueComponent, EditCueFileComponent],
            imports: [FormsModule, MatIconModule, RouterLink],
            providers: [
                provideRouter([]),
                {provide: DiscService, useValue: {}},
                {provide: LocalStoragePrefsService, useValue: {}},
            ]
        }).compileComponents();
        spyOn(EditCueComponent.prototype, 'ngOnInit');
        fixture = TestBed.createComponent(EditCueComponent);
        disc = new CueDisc();
        disc.id = 'live';
        disc.title = 'My "Live" Album';
        disc.date = '2025';
        disc.src = 'https://www.youtube.com/watch?v=first';
        const file = disc.newFile();
        file.newTrack().title = 'Ouverture';
        const track = file.newTrack();
        track.title = 'Original';
        track.indexes[0].time = new cuesheet.Time(1, 2, 37);
        const secondFile = disc.newFile();
        secondFile.videoId = 'second';
        secondFile.newTrack().title = 'Final';
        fixture.componentInstance.disc = disc;
        createUrl = spyOn(URL, 'createObjectURL').and.callThrough();
        click = spyOn(HTMLAnchorElement.prototype, 'click');
        fixture.detectChanges();
        await fixture.whenStable();
    });

    async function download(): Promise<cuesheet.CueSheet> {
        const before = disc.toJSON();
        const button: HTMLButtonElement = fixture.nativeElement.querySelector('button.download');
        expect(button.type).toBe('button');
        button.click();

        expect(click.calls.count()).toBe(1);
        expect((click.calls.mostRecent().object as HTMLAnchorElement).download).toBe('live.cue');
        expect(disc.toJSON()).toBe(before);
        const blob = createUrl.calls.mostRecent().args[0] as Blob;
        return CueParser.parse(await blob.text());
    }

    it('downloads current edits in file and track order without changing the disc', async () => {
        const editor: HTMLElement = fixture.nativeElement;
        const secondTrack = editor.querySelectorAll('fieldset.track')[1];
        function edit(selector: string, value: string) {
            const input = secondTrack.querySelector<HTMLInputElement>(selector);
            input.value = value;
            input.dispatchEvent(new Event('input'));
        }
        edit('input.title', 'Après "la pluie"');
        edit('input.min', '3');
        edit('input.sec', '14');
        const cue = await download();
        expect(cue.title).toBe('My "Live" Album');
        expect(cue.files.map(f => f.name)).toEqual(disc.files.map(file => file.name));
        const tracks = cue.files.flatMap(f => f.tracks);
        expect(tracks.map(t => t.title)).toEqual(['Ouverture', 'Après "la pluie"', 'Final']);
        expect(tracks.map(t => t.number)).toEqual([1, 2, 3]);
        expect(tracks[1].type).toBe('AUDIO');
        expect(tracks[1].indexes[0].time).toEqual(jasmine.objectContaining({min: 3, sec: 14, frame: 37}));
    });

    it('starts a new FILE when an edit moves the next track back to zero', async () => {
        disc = discToCueDisc(discFromDto({id: 'live', title: 'Live', tracks: [
            {title: 'A', yt: 'v=abc12345678&t=0'}, {title: 'B', yt: 'v=abc12345678&t=62'},
            {title: 'C', yt: 'v=abc12345678&t=194'}, {title: 'D', yt: 'v=abc12345678&t=240'}
        ]}), 'editor');
        fixture.componentInstance.disc = disc;
        fixture.detectChanges();
        await fixture.whenStable();
        const row = fixture.nativeElement.querySelectorAll('fieldset.track')[2];
        for (const selector of ['input.min', 'input.sec']) {
            const input = row.querySelector(selector);
            input.value = '0';
            input.dispatchEvent(new Event('input', {bubbles: true}));
        }
        const cue = await download();
        expect(cue.files.map(f => f.tracks.map(t => t.title))).toEqual([['A', 'B'], ['C', 'D']]);
        expect(cue.files.map(f => f.name)).toEqual([disc.files[0].name, disc.files[0].name]);
        expect(cue.files.flatMap(f => f.tracks.map(t => t.number))).toEqual([1, 2, 3, 4]);
        expect(disc.files.length).toBe(1);
    });

    it('does not merge two complete songs using the same video', async () => {
        disc = discToCueDisc(discFromDto({id: 'live', title: 'Live', tracks: [
            {title: 'A', yt: 'v=abc12345678'}, {title: 'B', yt: 'v=abc12345678'}
        ]}), 'editor');
        fixture.componentInstance.disc = disc;
        fixture.detectChanges();
        await fixture.whenStable();
        const cue = await download();
        expect(cue.files.map(f => f.tracks.map(t => t.title))).toEqual([['A'], ['B']]);
    });

    it('shows and downloads the Internet Archive source between two timed YouTube tracks', async () => {
        disc = discToCueDisc(discFromDto({id: 'live', title: 'Live', tracks: [
            {title: 'Start', yt: 'v=abc12345678&t=0'},
            {title: 'Middle', ia: 'album/song.mp3'},
            {title: 'End', yt: 'v=abc12345678&t=62.12'}
        ]}), 'editor');
        fixture.componentInstance.disc = disc;
        fixture.detectChanges();
        await fixture.whenStable();
        const archive = 'https://archive.org/download/album/song.mp3';
        const editor: HTMLElement = fixture.nativeElement;
        expect(editor.querySelector<HTMLInputElement>('.file-source').value).toBe(archive);
        expect(editor.querySelectorAll('fieldset.track').length).toBe(3);
        const cue = await download();
        const video = 'https://www.youtube.com/watch?v=abc12345678';
        expect(cue.files.map(file => file.name)).toEqual([video, archive, video]);
        const tracks = cue.files.flatMap(file => file.tracks);
        expect(tracks.map(track => track.title)).toEqual(['Start', 'Middle', 'End']);
        expect(tracks[2].indexes[0].time).toEqual(jasmine.objectContaining({min: 1, sec: 2, frame: 9}));
    });

    it('downloads an Archive fallback and allows correcting the ambiguous video separately', async () => {
        const raw = 'https://www.youtube.com/watch?v=abc12345678&v=bbc12345678';
        const model = discFromDto({id: 'live', title: 'Live', tracks: [
            {title: 'One', yt: `v=${raw}&t=62`, ia: 'album/first song.mp3'},
            {title: 'Two', yt: `v=${raw}`, ia: 'album/second.mp3'},
            {title: 'Both', yt: 'v=ccc12345678', ia: 'album/third.mp3'}
        ]});
        const original = discToDto(model);
        disc = discToCueDisc(model, 'editor');
        fixture.componentInstance.disc = disc;
        fixture.detectChanges();
        await fixture.whenStable();
        const editor: HTMLElement = fixture.nativeElement;
        const input = editor.querySelector<HTMLInputElement>('input.discId');
        expect(input.value).toBe(raw);
        expect(editor.textContent).toContain('Internet Archive');
        const cue = await download();
        expect(cue.files.map(file => file.name)).toEqual([
            'https://archive.org/download/album/first%20song.mp3',
            'https://archive.org/download/album/second.mp3',
            'https://www.youtube.com/watch?v=ccc12345678'
        ]);
        expect(cue.files[0].tracks[0].indexes[0].time).toEqual(jasmine.objectContaining({min: 0, sec: 0, frame: 0}));
        function editVideo(value: string) {
            input.value = value;
            input.dispatchEvent(new Event('input', {bubbles: true}));
            fixture.detectChanges();
        }
        for (const invalid of [raw, '']) {
            editVideo('abc12345678');
            expect(disc.files[0].videoId).toBe('abc12345678');
            expect(disc.tracks[0].startSeconds).toBe(0);
            editVideo(invalid);
            expect(disc.files[0].invalidVideoInput).toBe(invalid);
            expect(disc.files[0].videoId).toBeNull();
            expect(disc.files[0].name).toBe(cue.files[0].name);
        }
        editVideo('');
        expect(disc.files[0].invalidVideoInput).toBe('');
        click.calls.reset();
        expect((await download()).files[0].name).toBe(cue.files[0].name);
        expect(disc.files[1].name).toBe(cue.files[1].name);
        expect(discToDto(model)).toEqual(original);
    });

    it('identifies a track with no source and lets the user fix it before downloading', async () => {
        disc = discToCueDisc(discFromDto({id: 'live', title: 'Live', tracks: [
            {title: 'Start', yt: 'v=abc12345678'}, {title: 'Missing'}
        ]}), 'editor');
        fixture.componentInstance.disc = disc;
        fixture.detectChanges();
        await fixture.whenStable();
        const message = spyOn(window, 'alert');
        choose('.download');
        expect(message).toHaveBeenCalledWith(jasmine.stringMatching(/Source.*Missing/));
        expect(createUrl).not.toHaveBeenCalled();
        expect(click).not.toHaveBeenCalled();
        const input = fixture.nativeElement.querySelectorAll('input.discId')[1];
        input.value = 'bbc12345678';
        input.dispatchEvent(new Event('input'));
        const cue = await download();
        expect(cue.files[1].tracks[0].title).toBe('Missing');
        expect(cue.files[1].name).toBe('https://www.youtube.com/watch?v=bbc12345678');
    });

    for (const source of ['Archive', 'Archive fallback', 'album URL', 'YouTube']) {
        it(`requires a new source instead of copying the ${source} when adding a file`, async () => {
            const first: DiscDto['tracks'][number] = source.startsWith('Archive')
                ? {ia: 'album/first.mp3', yt: source === 'Archive' ? undefined : 'v=https://www.youtube.com/watch?v=a&v=b'}
                : {yt: 'v=abc12345678'};
            disc = discToCueDisc(discFromDto({id: 'live', title: 'Live', tracks: [first]}), 'editor');
            fixture.componentInstance.disc = disc;
            fixture.detectChanges();
            await fixture.whenStable();
            const editor: HTMLElement = fixture.nativeElement;
            if (source === 'album URL') {
                const album = editor.querySelector<HTMLInputElement>('#source');
                album.value = 'https://example.org/albums/live';
                album.dispatchEvent(new Event('input', {bubbles: true}));
            }
            const message = spyOn(window, 'alert');
            choose('button[title="Ajouter un fichier"]');
            await fixture.whenStable();
            const input = editor.querySelectorAll('app-edit-cue-file')[1].querySelector<HTMLInputElement>('input.discId');
            expect(input.value).toBe('');
            choose('.download');
            expect(message).toHaveBeenCalledWith(jasmine.stringMatching(/Source.*fichier 2/));
            expect(createUrl).not.toHaveBeenCalled();
            expect(click).not.toHaveBeenCalled();
            input.value = 'bbc12345678';
            input.dispatchEvent(new Event('input', {bubbles: true}));
            const cue = await download();
            expect(cue.files.map(file => file.name)).toEqual([
                source.startsWith('Archive') ? 'https://archive.org/download/album/first.mp3'
                    : 'https://www.youtube.com/watch?v=abc12345678',
                'https://www.youtube.com/watch?v=bbc12345678'
            ]);
            expect(cue.files.flatMap(file => file.tracks.map(track => track.number))).toEqual([1, 2]);
        });
    }

    it('does not reuse the album source after the user removes every file and adds a new one', async () => {
        const message = spyOn(window, 'alert');
        choose('button[title="Supprimer ce fichier"]');
        choose('button[title="Supprimer ce fichier"]');
        expect(disc.files.length).toBe(0);
        choose('button[title="Ajouter un fichier"]');
        await fixture.whenStable();
        const input: HTMLInputElement = fixture.nativeElement.querySelector('input.discId');
        expect(input.value).toBe('');
        choose('.download');
        expect(message).toHaveBeenCalledWith(jasmine.stringMatching(/Source.*fichier 1/));
        expect(createUrl).not.toHaveBeenCalled();
        input.value = 'bbc12345678';
        input.dispatchEvent(new Event('input', {bubbles: true}));
        const cue = await download();
        expect(cue.files.map(file => file.name)).toEqual(['https://www.youtube.com/watch?v=bbc12345678']);
        expect(cue.files[0].tracks[0].number).toBe(1);
    });

    it('keeps consecutive track numbers after deleting a file and adding a track', async () => {
        fixture.componentInstance.removeFile(disc.files[0]);
        const file = disc.files[0];
        expect(file.index).toBe(0);
        expect(file.tracks[0].number).toBe(1);
        const encore = file.newTrack();
        encore.title = '"Encore"';
        encore.sec = 1;
        fixture.detectChanges();
        const cue = await download();
        expect(cue.files.length).toBe(1);
        expect(cue.files[0].tracks.map(t => t.title)).toEqual(['Final', '"Encore"']);
        expect(cue.files[0].tracks.map(t => t.number)).toEqual([1, 2]);
    });

    function choose(selector: string) {
        const button: HTMLButtonElement = fixture.nativeElement.querySelector(selector);
        expect(button.type).toBe('button');
        button.click();
        fixture.detectChanges();
    }

    it('keeps the original remarks when downloading a fresh generation comment', async () => {
        disc.rem.push('COMMENT "Mention of Generated by cuetube in unrelated text"');
        const original = disc.rem.slice();
        const cue = await download();
        expect(cue.rem.slice(0, -1)).toEqual(original);
        expect(cue.rem[original.length]).toMatch(/^COMMENT "Generated by cuetube /);
        expect(disc.rem).toEqual(original);
    });

    it('dismisses the compatibility choices when the user fixes the title', () => {
        disc.title = `L'album "Live"`;
        choose('.download');
        expect(fixture.nativeElement.querySelector('.download-libcue')).not.toBeNull();
        const title: HTMLInputElement = fixture.nativeElement.querySelector('input#title');
        title.value = 'Concert';
        title.dispatchEvent(new Event('input', {bubbles: true}));
        fixture.detectChanges();
        expect(disc.title).toBe('Concert');
        expect(fixture.nativeElement.querySelector('.download-libcue')).toBeNull();
        expect(fixture.nativeElement.querySelector('.download')).not.toBeNull();
        expect(createUrl).not.toHaveBeenCalled();
        expect(click).not.toHaveBeenCalled();
    });

    for (const [target, buttonTitle, remaining] of [
        ['file', 'Supprimer ce fichier', ['Final']],
        ['track', 'Supprimer cette piste', ['Original', 'Final']],
    ] as const) {
        it(`restores normal download after removing the only conflicting ${target}`, async () => {
            const editor: HTMLElement = fixture.nativeElement;
            const title = editor.querySelector<HTMLInputElement>('fieldset.track input.title');
            title.value = `Alex's "Live"`;
            title.dispatchEvent(new Event('input', {bubbles: true}));
            choose('.download');
            expect(editor.querySelector('.download-libcue')).not.toBeNull();
            editor.querySelector<HTMLButtonElement>(`button[title="${buttonTitle}"]`).click();
            fixture.detectChanges();
            expect(editor.querySelector('.alert-warning')).toBeNull();
            expect(editor.querySelector('button.download')).not.toBeNull();
            expect(createUrl).not.toHaveBeenCalled();
            const cue = await download();
            expect(cue.files.flatMap(file => file.tracks.map(track => track.title))).toEqual([...remaining]);
        });
    }

    it('keeps the warning when another conflicting track remains', () => {
        disc.tracks[0].title = disc.tracks[2].title = `Alex's "Live"`;
        choose('.download');
        choose('button[title="Supprimer ce fichier"]');
        expect(fixture.nativeElement.querySelector('.download-libcue')).not.toBeNull();
        expect(fixture.nativeElement.querySelector('button.download')).toBeNull();
        expect(createUrl).not.toHaveBeenCalled();
    });

    it('keeps mixed quotes lossless when requested and cancels without side effects', async () => {
        disc.title = `L'album "Live"`;
        const original = disc.toJSON();
        choose('.download');
        expect(createUrl).not.toHaveBeenCalled();
        expect(fixture.nativeElement.textContent).toContain('libcue');
        choose('.cancel-download');
        expect(click).not.toHaveBeenCalled();
        expect(createUrl).not.toHaveBeenCalled();
        expect(disc.toJSON()).toBe(original);
        choose('.download');
        choose('.download-cuetube');
        expect(click.calls.count()).toBe(1);
        expect(CueParser.parse(await createUrl.calls.mostRecent().args[0].text()).title).toBe(disc.title);
        expect(disc.toJSON()).toBe(original);
    });

    it('only converts conflicting metadata after the user chooses libcue', async () => {
        disc.tracks[0].performer = `L'artiste "Invité"`;
        disc.tracks[1].title = 'Live \\';
        disc.performer = "L'artiste";
        const original = disc.toJSON();
        choose('.download');
        expect(createUrl).not.toHaveBeenCalled();
        expect(fixture.nativeElement.textContent).toContain('’');
        choose('.download-libcue');
        const cue = CueParser.parse(await createUrl.calls.mostRecent().args[0].text());
        expect(cue.files[0].tracks[0].performer).toBe('L’artiste "Invité"');
        expect(cue.files[0].tracks[1].title).toBe('Live /');
        expect(cue.performer).toBe(disc.performer);
        expect(cue.files[0].name).toBe(disc.files[0].name);
        expect(disc.toJSON()).toBe(original);
    });

    it('never offers to change a file path to make it compatible', async () => {
        const path = `C:\\Music\\L'album "Live".mp3`;
        disc.files[0].name = path;
        choose('.download');
        expect(fixture.nativeElement.querySelector('.download-libcue')).toBeNull();
        expect(createUrl).not.toHaveBeenCalled();
        choose('.download-cuetube');
        const cue = CueParser.parse(await createUrl.calls.mostRecent().args[0].text());
        expect(cue.files[0].name).toBe(path);
        expect(disc.files[0].name).toBe(path);
    });

    it('rechecks the current file before acting on a compatibility choice', () => {
        const message = spyOn(window, 'alert');
        disc.title = `L'album "Live"`;
        choose('.download');
        disc.files[0].name = `L'album "Live".mp3`;
        choose('.download-libcue');
        expect(fixture.nativeElement.querySelector('.download-libcue')).toBeNull();
        expect(fixture.nativeElement.textContent).toContain('nom de fichier');
        expect(createUrl).not.toHaveBeenCalled();
        disc.files[0].name = '';
        choose('.download-cuetube');
        expect(message).toHaveBeenCalled();
        expect(click).not.toHaveBeenCalled();
        expect(createUrl).not.toHaveBeenCalled();
    });

    it('handles a pasted full URL and blocks ambiguous URLs in the CUE form', async () => {
        const input: HTMLInputElement = fixture.nativeElement.querySelector('input.discId');
        const message = spyOn(window, 'alert');
        function paste(value: string) {
            input.value = value;
            input.dispatchEvent(new Event('input', {bubbles: true}));
            fixture.detectChanges();
        }
        paste('https://www.youtube.com/watch?v=abc12345678&v=bbc12345678');
        choose('.download');
        paste('https://www.youtube.com/watch?list=PL1');
        choose('.download');
        expect(message.calls.count()).toBe(2);
        expect(createUrl).not.toHaveBeenCalled();
        paste('https://music.youtube.com/watch?v=abc12345678&list=PL1');
        const cue = await download();
        expect(cue.files[0].name).toBe('https://www.youtube.com/watch?v=abc12345678');
    });

    it('rejects missing and duplicate YouTube IDs and repairs duplicates on edit', async () => {
        const message = spyOn(window, 'alert');
        const file = disc.files[0];
        for (const query of ['?list=PL1', '?v=%20', '?v=first&v=second', '?v=&v=old&list=PL1#t=20']) {
            file.name = 'https://music.youtube.com/watch' + query;
            choose('.download');
        }
        expect(message.calls.count()).toBe(4);
        expect(createUrl).not.toHaveBeenCalled();
        file.videoId = 'new12345678';
        expect(file.videoId).toBe('new12345678');
        const cue = await download();
        expect(cue.files[0].name).toBe('https://music.youtube.com/watch?v=new12345678&list=PL1#t=20');
    });

    it('preserves local paths and other sources even when they contain an empty v parameter', async () => {
        disc.files[0].name = 'C:\\Music\\live concert.mp3';
        disc.files[1].name = 'https://archive.example/watch?v=&recording=live';
        const expected = disc.files.map(file => file.name);
        disc.files[0].videoId = '';
        disc.files[1].videoId = '';
        const cue = await download();
        expect(cue.files.map(f => f.name)).toEqual(expected);
    });

    it('reports unsupported line breaks and invalid times without starting a download', () => {
        const message = spyOn(window, 'alert');
        disc.title = 'First\nSecond';
        fixture.componentInstance.downloadCue();
        expect(message.calls.count()).toBe(1);
        disc.title = 'Concert';
        disc.tracks[1].sec = 60;
        fixture.componentInstance.downloadCue();
        expect(message.calls.count()).toBe(2);
        expect(message.calls.mostRecent().args[0]).toContain('piste 2');
        disc.tracks[1].indexes = [];
        fixture.componentInstance.downloadCue();
        expect(message.calls.count()).toBe(3);
        expect(message.calls.mostRecent().args[0]).toContain('manquant');
        expect(createUrl).not.toHaveBeenCalled();
    });

    it('reports a disc with no remaining files instead of downloading an empty sheet', () => {
        const message = spyOn(window, 'alert');
        disc.removeFile(disc.files[0]);
        disc.removeFile(disc.files[0]);
        fixture.componentInstance.downloadCue();
        expect(message).toHaveBeenCalled();
        expect(createUrl).not.toHaveBeenCalled();
    });
});

describe('EditCueComponent with the disc library', () => {
    it('loads the other discs and preserves invalid input when the library is saved', async () => {
        const library = {
            broken: {id: 'broken', title: 'Fix me', tracks: [
                {yt: 'v='}, {yt: 'v=https://www.youtube.com/watch?v=abc12345678&v=bbc12345678'}
            ]},
            good: {id: 'good', title: 'Concert', tracks: [{yt: 'v=bbc12345678'}]}
        };
        const update = jasmine.createSpy('updateDiscsJson');
        TestBed.configureTestingModule({providers: [
            {provide: GistService, useValue: {getDiscsJson: async () => JSON.stringify(library), updateDiscsJson: update}},
            {provide: InternetArchiveService, useValue: {initDefaultMappings: () => {}}},
            {provide: NotifyService, useValue: {success: () => {}}},
        ]});
        const service = TestBed.inject(DiscService);
        await service.load();
        expect(service.getDisc('good').tracks[0].yt.video.id).toBe('bbc12345678');
        expect(discToCueDisc(service.getDisc('broken')).files.every(file => !file.hasValidSource)).toBe(true);
        await service.save();
        expect(JSON.parse(update.calls.mostRecent().args[0]).broken.tracks).toEqual(library.broken.tracks);
    });

    let original: string;
    beforeEach(() => { original = location.href; });
    afterEach(() => history.replaceState(history.state, '', original));

    async function openEditor(saved: object) {
        await TestBed.configureTestingModule({
            declarations: [EditCueComponent, EditCueFileComponent],
            imports: [FormsModule, MatIconModule, RouterLink],
            providers: [
                provideRouter([]),
                {provide: GistService, useValue: {getDiscsJson: async () => JSON.stringify(saved)}},
                {provide: InternetArchiveService, useValue: {initDefaultMappings: () => {}}},
                {provide: NotifyService, useValue: {}},
                {provide: LocalStoragePrefsService, useValue: {discSaved: EMPTY, discPrefsSaved: EMPTY}},
            ]
        }).compileComponents();
        const service = TestBed.inject(DiscService);
        await service.load();
        history.replaceState(history.state, '', '/edit-cue?id=live&v=notTheVideo');
        const fixture = TestBed.createComponent(EditCueComponent);
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
        await fixture.whenStable();

        return {fixture, service};
    }

    for (const variant of ['empty', 'stale', 'direct', 'serialized']) {
        it(`creates the requested disc from a ${variant} draft`, async () => {
            const draft = new CueDisc();
            draft.title = 'Draft';
            draft.newFile().name = 'https://www.youtube.com/watch?v=' + (variant === 'stale' ? 'previous' : 'live');
            const raw = variant === 'empty' ? null : variant === 'direct' ? draft.toJSON() : JSON.stringify(draft);
            spyOn(Storage.prototype, 'getItem').and.callFake(key => key === 'discToCreate' ? raw : null);
            const {fixture} = await openEditor({});
            const {disc, discToCreateFromOtherPage} = fixture.componentInstance;
            const restored = variant === 'serialized' || variant === 'direct';
            expect(disc.id).toBe('live');
            expect(discToCreateFromOtherPage).toBe(restored);
            expect(disc.title).toBe(restored ? 'Draft' : null);
            expect(disc.files[0].videoId).toBe('live');
            expect(disc.tracks.length).toBe(1);
        });
    }

    it('reimports an untitled download with the initial video and a usable disc ID', async () => {
        spyOn(Storage.prototype, 'getItem').and.returnValue(null);
        const {fixture} = await openEditor({});
        const click = spyOn(HTMLAnchorElement.prototype, 'click');
        const createUrl = spyOn(URL, 'createObjectURL').and.callThrough();
        const editor: HTMLElement = fixture.nativeElement;
        expect(editor.querySelector<HTMLInputElement>('input.discId').value).toBe('live');
        editor.querySelector<HTMLButtonElement>('button.download').click();
        expect(click).toHaveBeenCalledTimes(1);
        const cue = CueParser.parse(await createUrl.calls.mostRecent().args[0].text());
        expect(cue.title).toBeNull();
        expect(cue.files[0].name).toBe('https://www.youtube.com/watch?v=live');
        const imported = cueDiscToDisc(new CueDisc(cue));
        expect(imported.id?.trim()).toBeTruthy();
        expect(imported.id).not.toBe('null');
        expect(imported.tracks[0].yt.video.id).toBe('live');
    });

    it('does not replace a saved disc with a new one on a mapping error', async () => {
        const {fixture, service} = await openEditor({live: {id: 'live', title: 'Live', tracks: []}});
        Object.defineProperty(service.getDisc('live'), 'tracks', {
            get() { throw new Error('Unreadable tracks'); }
        });
        const result = await fixture.componentInstance.ngOnInit().catch(error => error.message);
        expect(result).toBe('Unreadable tracks');
    });

    it('downloads the mapped videos and blocks a cleared ID until it is entered again', async () => {
        const saved = {live: {id: 'live', title: 'Live', tracks: [
            {title: 'Intro', yt: 'v=abc12345678&t=0'},
            {title: 'Verse', yt: 'v=abc12345678&t=62'},
            {title: 'Guest', yt: 'v=bbc12345678'},
            {title: 'Encore', yt: 'v=abc12345678&t=194'}
        ]}};
        const {fixture, service} = await openEditor(saved);
        const editor: HTMLElement = fixture.nativeElement;
        const input = editor.querySelector<HTMLInputElement>('input.discId');
        const button = editor.querySelector<HTMLButtonElement>('button.download');
        const click = spyOn(HTMLAnchorElement.prototype, 'click');
        const createUrl = spyOn(URL, 'createObjectURL').and.callThrough();
        const message = spyOn(window, 'alert');
        const readDownload = async () => CueParser.parse(await createUrl.calls.mostRecent().args[0].text());
        expect(input.value).toBe('abc12345678');
        button.click();
        expect((await readDownload()).files.map(f => f.name)).toEqual([
            'https://www.youtube.com/watch?v=abc12345678',
            'https://www.youtube.com/watch?v=bbc12345678',
            'https://www.youtube.com/watch?v=abc12345678'
        ]);

        const tracks = (await readDownload()).files.flatMap(file => file.tracks);
        expect(tracks.map(t => t.title)).toEqual(['Intro', 'Verse', 'Guest', 'Encore']);
        expect(tracks.map(t => t.number)).toEqual([1, 2, 3, 4]);
        expect(tracks.map(t => {
            const {min, sec, frame} = t.indexes[0].time;
            return (min * 60 + sec) * 75 + frame;
        })).toEqual([0, 4650, 0, 14550]);

        function editId(value: string) {
            input.value = value;
            input.dispatchEvent(new Event('input', {bubbles: true}));
            fixture.detectChanges();
            button.click();
        }
        editId('');
        editId('   ');
        expect(message.calls.count()).toBe(2);
        expect(createUrl.calls.count()).toBe(1);
        expect(click.calls.count()).toBe(1);
        editId('new12345678');
        expect(click.calls.count()).toBe(2);
        const cue = await readDownload();
        expect(cue.files.map(f => f.name)).toEqual([
            'https://www.youtube.com/watch?v=new12345678',
            'https://www.youtube.com/watch?v=bbc12345678',
            'https://www.youtube.com/watch?v=abc12345678'
        ]);
        expect(cue.files[2].tracks[0].indexes[0].time).toEqual(jasmine.objectContaining({min: 3, sec: 14}));
        expect(fixture.componentInstance.disc.files[0].videoId).toBe('new12345678');
        expect(service.getDisc('live').tracks[0].yt.video.id).toBe('abc12345678');
    });
});

describe('DiscEditorComponent YouTube source', () => {
    async function openEditor(tracks: DiscDto['tracks']) {
        const disc = discFromDto({id: 'live', title: 'Live', tracks});
        const setDisc = jasmine.createSpy('setDisc');
        const save = jasmine.createSpy('save');
        await TestBed.configureTestingModule({
            imports: [DiscEditorComponent],
            providers: [
                provideRouter([]),
                {provide: ActivatedRoute, useValue: {data: of({disc, allPlaylists: []})}},
                {provide: DiscService, useValue: {setDisc, save}},
                {provide: ReleaseRepository, useValue: {}},
                {provide: InternetArchiveService, useValue: {}},
                {provide: YouTubeService, useValue: {}},
                {provide: PlaylistService, useValue: {}},
            ]
        }).compileComponents();
        const fixture = TestBed.createComponent(DiscEditorComponent);
        fixture.detectChanges();
        const editor: HTMLElement = fixture.nativeElement;
        function edit(name: string, value: string, index = 0) {
            const input = editor.querySelectorAll<HTMLInputElement>(`input[formControlName="${name}"]`)[index];
            input.value = value;
            input.dispatchEvent(new Event('input', {bubbles: true}));
            fixture.detectChanges();
        }
        async function submit(value?: string) {
            if (value !== undefined) {
                edit('videoId', value);
            }
            editor.querySelector<HTMLButtonElement>('button.save').click();
            await fixture.whenStable();
        }
        async function saveAndReload(...sources: YouTubeTrackDto[]) {
            const count = save.calls.count();
            await submit();
            expect(setDisc.calls.count()).toBe(count + 1);
            expect(save.calls.count()).toBe(count + 1);
            const dto = discToDto(setDisc.calls.mostRecent().args[0]);
            expect(dto.tracks.map(track => track.yt)).toEqual(sources);
            return discFromDto(dto);
        }
        function expectSaveButtonsDisabled(disabled: boolean) {
            fixture.detectChanges();
            const buttons = editor.querySelectorAll<HTMLButtonElement>('button.save');
            expect(Array.from(buttons, button => button.disabled)).toEqual([disabled, disabled]);
        }
        return {fixture, editor, setDisc, save, edit, submit, saveAndReload, expectSaveButtonsDisabled};
    }

    it('preserves an old ambiguous URL on rename or undo and only removes it on explicit deletion', async () => {
        const yt = 'v=https://www.youtube.com/watch?v=abc12345678&v=bbc12345678';
        const ia = 'folder/song.mp3';
        const {fixture, editor, edit, saveAndReload} = await openEditor([{title: 'Intro', yt, ia}]);
        const message = spyOn(window, 'alert');
        edit('title', 'Renamed');
        const renamed = await saveAndReload(yt);
        expect(renamed.title).toBe('Renamed');
        expect(discToDto(renamed).tracks[0].ia).toBe(ia);
        expect(editor.querySelector<HTMLInputElement>('input[formControlName="videoId"]').value).toBe(yt.slice(2));
        edit('videoId', 'abc12345678');
        edit('videoId', yt.slice(2));
        const restored = await saveAndReload(yt);
        expect(discToDto(restored).tracks[0].ia).toBe(ia);
        editor.querySelector<HTMLButtonElement>('input[formControlName="videoId"] ~ button').click();
        fixture.detectChanges();
        const removed = await saveAndReload(undefined);
        expect(discToDto(removed).tracks[0].ia).toBe(ia);
        expect(message).not.toHaveBeenCalled();
    });

    it('shows both sources, suppresses invalid thumbnails and preserves the Archive mapping on save', async () => {
        const {editor, setDisc, save, submit} = await openEditor([
            {title: 'Intro', yt: 'v=https://www.youtube.com/watch?v=abc12345678&v=bbc12345678', ia: 'folder/song.mp3'}
        ]);
        const input = editor.querySelector<HTMLInputElement>('input[formControlName="videoId"]');
        expect(input.value).toBe('https://www.youtube.com/watch?v=abc12345678&v=bbc12345678');
        expect(editor.querySelector<HTMLInputElement>('input[formControlName="folder"]').value).toBe('folder');
        expect(editor.querySelector<HTMLInputElement>('input[formControlName="file"]').value).toBe('song.mp3');
        expect(input.closest('fieldset').querySelector('img')).toBeNull();
        await submit('https://music.youtube.com/watch?v=abc12345678&list=PL');
        expect(setDisc.calls.count()).toBe(1);
        expect(save.calls.count()).toBe(1);
        const saved = setDisc.calls.mostRecent().args[0];
        const dto = discToDto(saved);
        expect(dto.tracks[0].yt).toBe('v=abc12345678');
        expect(dto.tracks[0].ia).toBe('folder/song.mp3');
        for (const current of [saved, discFromDto(dto)]) {
            expect(discToCueDisc(current).files[0].name).toBe('https://www.youtube.com/watch?v=abc12345678');
        }
    });

    it('preserves separate player groups for tracks sharing a video on an untouched save', async () => {
        const sources = ['v=abc12345678&t=0', 'v= abc12345678 &t=31', 'v=abc12345678&t=62'] as const;
        const titles = ['Intro', 'Bridge', 'End'];
        const {editor, saveAndReload} = await openEditor(sources.map((yt, i) => ({title: titles[i], yt})));
        const inputs = editor.querySelectorAll<HTMLInputElement>('input[formControlName="videoId"]');
        expect(Array.from(inputs, input => input.value)).toEqual(['abc12345678', 'abc12345678', 'abc12345678']);
        const reloaded = await saveAndReload(...sources);
        expect(reloaded.tracks.map(track => track.yt.legacyBareId)).toEqual([undefined, ' abc12345678 ', undefined]);
        expect(discToCueDisc(reloaded).files.map(file => file.tracks.map(track => track.title)))
            .toEqual([['Intro', 'End'], ['Bridge']]);
    });

    it('keeps saved file and disabled track positions after renaming an album', async () => {
        const sources = ['v=abc12345678', 'v=bbb12345678', 'v= abc12345678 ', 'v=ddd12345678'] as const;
        const {edit, saveAndReload} = await openEditor(
            sources.map((yt, index) => ({title: ['A', 'B', 'C', 'D'][index], yt}))
        );
        edit('title', 'Renamed');
        const disc = discToCueDisc(await saveAndReload(...sources));
        expect(disc.files[2].tracks[0].title).toBe('C');
        const prefs: LocalStoragePrefsService = Object.assign(Object.create(LocalStoragePrefsService.prototype), {
            hasDisc: () => true,
            getDisc: () => ({disabledByYouTubeFileIndices: [2], disabledTrackIndices: [1], nextTracks: [2, 3]})
        });
        prefs.restoreDisc(disc);
        expect(disc.disabledByYouTubeFiles.map(f => f.tracks[0].title)).toEqual(['C']);
        expect(disc.disabledTracks.map(t => t.title)).toEqual(['B']);
        expect(disc.nextTracks.map(n => disc.tracks[n - 1].title)).toEqual(['B', 'C']);
    });

    it('keeps video segments in their original groups before and after saving a renamed album', async () => {
        const sources = ['v=abc12345678&t=0', 'v=https://www.youtube.com/watch?v=abc12345678 &t=0',
            'v=abc12345678&t=80', 'v=ddd12345678'] as const;
        const {edit, setDisc, saveAndReload} = await openEditor(sources.map(yt => ({yt})));
        edit('title', 'Renamed');
        const reloaded = await saveAndReload(...sources);
        for (const disc of [setDisc.calls.mostRecent().args[0], reloaded]) {
            const first = disc.tracks[0].yt;
            expect(first.video.getTrackAt(1)).toBe(first);
            expect(first.endSeconds).toBe(80);
            expect(discToCueDisc(disc).files[2].videoId).toBe('ddd12345678');
        }
    });

    it('moves sparse Archive and YouTube mappings with the remaining tracks after deletion', async () => {
        const {fixture, editor, edit, saveAndReload} = await openEditor([
            {title: 'Remove', yt: 'v=aaa12345678', ia: 'old/remove.mp3'},
            {title: 'Archive', ia: 'live/one.mp3'},
            {title: 'Video', yt: 'v= abc12345678 '},
            {title: 'Both', yt: 'v=ddd12345678', ia: 'live/three.mp3'}
        ]);
        edit('file', 'renamed.mp3', 1);
        editor.querySelector<HTMLElement>('button[title="Supprimer cette piste"] mat-icon').click();
        fixture.detectChanges();
        const saved = await saveAndReload(undefined, 'v= abc12345678 ', 'v=ddd12345678');
        expect(saved.tracks.map(t => t.title)).toEqual(['Archive', 'Video', 'Both']);
        expect(discToDto(saved).tracks.map(t => t.ia)).toEqual(['live/renamed.mp3', undefined, 'live/three.mp3']);
    });

    it('drops an invalid last mapping before validation and leaves a new row empty', async () => {
        const {fixture, editor, saveAndReload} = await openEditor([
            {title: 'Keep', yt: 'v=abc12345678'},
            {title: 'Remove', yt: 'v=https://www.youtube.com/watch?v=a&v=b'}
        ]);
        const message = spyOn(window, 'alert');
        editor.querySelectorAll<HTMLElement>('button[title="Supprimer cette piste"] mat-icon')[1].click();
        fixture.detectChanges();
        await saveAndReload('v=abc12345678');
        expect(message).not.toHaveBeenCalled();
        editor.querySelector<HTMLButtonElement>('button[title="Ajouter une piste"]').click();
        fixture.detectChanges();
        expect(editor.querySelectorAll('fieldset.track')[1].querySelector('input[formControlName="videoId"]')).toBeNull();
    });

    it('keeps only mappings still in range when importing a shorter MusicBrainz release', async () => {
        const {fixture, editor, saveAndReload} = await openEditor([
            {title: 'First', yt: 'v= abc12345678 ', ia: 'live/one.mp3'},
            {title: 'Second', yt: 'v=https://www.youtube.com/watch?v=a&v=b', ia: 'live/two.mp3'}
        ]);
        spyOn(window, 'prompt').and.returnValue('a9102496-59fa-39a1-9fbc-bcc1332211e3');
        const releases = TestBed.inject(ReleaseRepository);
        Object.assign(releases, {
            get: async () => ({title: 'Shorter'}),
            getTracks: async () => [{title: 'Renamed'}]
        });
        await fixture.componentInstance['importFromMusicBrainz']();
        fixture.detectChanges();
        const saved = await saveAndReload('v= abc12345678 ');
        expect(saved.tracks[0].title).toBe('Renamed');
        expect(discToDto(saved).tracks[0].ia).toBe('live/one.mp3');
        editor.querySelector<HTMLButtonElement>('button[title="Ajouter une piste"]').click();
        fixture.detectChanges();
        const last = editor.querySelectorAll('fieldset.track')[1];
        expect(last.querySelector('input[formControlName="videoId"], input[formControlName="file"]')).toBeNull();
    });

    it('keeps the original key available for retry if saving a replacement fails', async () => {
        const {fixture, save, edit, saveAndReload, expectSaveButtonsDisabled} = await openEditor([
            {title: 'A', yt: 'v= abc12345678 '},
            {title: 'C', yt: 'v= ccc12345678 '}
        ]);
        edit('videoId', 'bbb12345678');
        edit('videoId', 'ddd12345678', 1);
        save.and.callFake(async () => { throw new Error('Failed to save'); });
        const error = await fixture.componentInstance['save']().catch(e => e.message);
        expect(error).toBe('Failed to save');
        expectSaveButtonsDisabled(false);
        save.and.stub();
        edit('videoId', 'abc12345678');
        await saveAndReload('v= abc12345678 ', 'v=ddd12345678');
        edit('videoId', 'ccc12345678', 1);
        await saveAndReload('v= abc12345678 ', 'v=ccc12345678');
    });

    it('blocks overlapping saves and commits the submitted replacement even if the input changes', async () => {
        const {fixture, save, setDisc, edit, saveAndReload, expectSaveButtonsDisabled} = await openEditor([
            {title: 'A', yt: 'v= abc12345678 '}
        ]);
        let finish: () => void;
        save.and.returnValue(new Promise<void>(resolve => { finish = resolve; }));
        edit('videoId', 'bbb12345678');
        const pending = fixture.componentInstance['save']();
        expectSaveButtonsDisabled(true);
        edit('videoId', 'abc12345678');
        const duplicate = fixture.componentInstance['save']();
        expectSaveButtonsDisabled(true);
        finish();
        await Promise.all([pending, duplicate]);
        expect(setDisc.calls.count()).toBe(1);
        expect(save.calls.count()).toBe(1);
        expect(discToDto(setDisc.calls.first().args[0]).tracks[0].yt).toBe('v=bbb12345678');
        expectSaveButtonsDisabled(false);
        await saveAndReload('v=abc12345678');
    });

    it('finishes an in-flight save even if a track is removed before it resolves', async () => {
        const {fixture, editor, save, setDisc, saveAndReload, expectSaveButtonsDisabled} = await openEditor([
            {title: 'A', yt: 'v=abc12345678'}, {title: 'B', yt: 'v=bbb12345678'}
        ]);
        let finish: () => void;
        save.and.returnValue(new Promise<void>(resolve => { finish = resolve; }));
        const pending = fixture.componentInstance['save']();
        editor.querySelector<HTMLElement>('button[title="Supprimer cette piste"] mat-icon').click();
        fixture.detectChanges();
        finish();
        await pending;
        expectSaveButtonsDisabled(false);
        expect(setDisc.calls.first().args[0].tracks.length).toBe(2);
        await saveAndReload('v=bbb12345678');
    });

    it('keeps the original ID across metadata edits and conversions between single and timed tracks', async () => {
        const {edit, saveAndReload} = await openEditor([{title: 'Intro', yt: 'v= abc12345678 '}]);
        edit('title', 'Renamed');
        expect((await saveAndReload('v= abc12345678 ')).title).toBe('Renamed');
        edit('startSeconds', '0');
        await saveAndReload('v= abc12345678 &t=0');
        edit('startSeconds', '62.12');
        await saveAndReload('v= abc12345678 &t=62.12');
        edit('startSeconds', '');
        await saveAndReload('v= abc12345678 ');
    });

    it('drops only the replaced ID and does not restore its padding when switching back', async () => {
        const {edit, saveAndReload} = await openEditor([
            {title: 'Intro', yt: 'v= abc12345678 '},
            {title: 'End', yt: 'v=abc12345678 &t=62'}
        ]);
        edit('videoId', 'bbb12345678', 1);
        await saveAndReload('v= abc12345678 ', 'v=bbb12345678&t=62');
        edit('videoId', 'abc12345678', 1);
        await saveAndReload('v= abc12345678 ', 'v=abc12345678&t=62');
    });

    it('does not reuse the original ID after deleting and recreating a video mapping', async () => {
        const {fixture, editor, edit, saveAndReload} = await openEditor([{title: 'Intro', yt: 'v= abc12345678 '}]);
        const row = editor.querySelector<HTMLElement>('fieldset.track');
        row.querySelector<HTMLButtonElement>('input[formControlName="videoId"] ~ button').click();
        fixture.detectChanges();
        const buttons = Array.from(row.querySelectorAll('button'));
        buttons.find(button => button.textContent.trim() === 'YouTube').click();
        fixture.detectChanges();
        edit('videoId', 'abc12345678');
        await saveAndReload('v=abc12345678');
    });
});
