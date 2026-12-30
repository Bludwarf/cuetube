import {Component, inject, OnInit, Signal} from '@angular/core';
import {AbstractControl, FormArray, FormControl, FormGroup, FormRecord, FormsModule, ReactiveFormsModule, Validators} from '@angular/forms';
import {hideLoader} from '../../app.component';
import {MatIcon} from '@angular/material/icon';
import {MatIconButton} from '@angular/material/button';
import {Title} from '@angular/platform-browser';
import {AlbumVideoTrack, SingleVideoTrack, YouTubeTrack} from '../../../google/youtube/track';
import {YouTubeVideo} from '../../../google/youtube/video';
import {DiscService} from '../disc.service';
import {copyToClipboard, openInNewTab} from '../../../utils/utils';
import {injectDisc} from '../disc.resolver';
import {RouterLink} from '@angular/router';
import {InternetArchiveTrack} from '../../internet-archive/track';
import {Track} from '../../track/track';
import {createVideoLookup, Disc, ImageField, linkVideoSegments} from '../disc';
import {ReleaseRepository} from '../../musicbrainz/release-repository';
import {ITrack} from 'musicbrainz-api';
import {InternetArchiveService} from '../../internet-archive/internet-archive.service';
import {File, isDerivativeFile, isOriginalFile} from '../../internet-archive/metadata';
import {getReleaseId, getReleaseLink, MBID} from '../../musicbrainz/api';
import {Router} from '../../../utils/angular-utils';
import {YouTubeService} from '../../../google/you-tube.service';
import {EMOTIONS, Emotions} from '../../track/emotion';
import {injectAllPlaylists} from '../../playlist/playlist.resolver';
import {PlaylistService} from '../../playlist/playlist.service';

interface TrackControls {
    title: FormControl<string | null>;
    emotions: FormGroup<TrackEmotionControls>;
}

type TrackEmotionControls = Record<keyof Emotions, FormControl<boolean | undefined>>;

interface IATrackControls {
    folder: FormControl<string>;
    file: FormControl<string>;
}

interface YTTrackControls {
    videoId: FormControl<string>;
    startSeconds: FormControl<number>;
}

interface DiscControl {
    id: FormControl<string>;
    aliases: FormArray<FormControl<string>>;
    title: FormControl<string>;
    performer: FormControl<string | null>;
    date: FormControl<string | null>;
    icon: FormControl<string | null>;
    cover: FormControl<string | null>;
    originalCover: FormControl<string | null>;
    releaseId: FormControl<MBID | null>;
    tracks: FormArray<FormGroup<TrackControls>>;
    iaTracks: FormRecord<FormGroup<IATrackControls>>;
    ytTracks: FormRecord<FormGroup<YTTrackControls>>;
}

type Tab = 'mappings' | 'emotions';

@Component({
    selector: 'app-disc-editor',
    imports: [
        FormsModule,
        MatIcon,
        MatIconButton,
        RouterLink,
        ReactiveFormsModule,
    ],
    templateUrl: './disc-editor.component.html',
    styleUrl: './disc-editor.component.css',
})
export class DiscEditorComponent implements OnInit {
    protected disc: Signal<Disc | undefined> = injectDisc();
    private discService = inject(DiscService);
    private readonly releaseRepository = inject(ReleaseRepository);
    private readonly internetArchiveService = inject(InternetArchiveService);
    private readonly youTubeService = inject(YouTubeService);
    private readonly router = new Router();

    protected formGroup: FormGroup<DiscControl>;
    protected currentTab: Tab = 'mappings';
    protected saving = false;

    // Deux mappings d'une même vidéo peuvent avoir des ID historiques distincts.
    private readonly legacyBareIds = new WeakMap<FormGroup<YTTrackControls>, string>();

    private title = inject(Title);

    protected readonly YouTubeVideo = YouTubeVideo;

    private allPlaylists = injectAllPlaylists();
    protected readonly emotions = EMOTIONS.filter(emotion => this.allPlaylists()
        .some(playlist => playlist.emotion === emotion));
    private playlistService = inject(PlaylistService);

    ngOnInit() {
        const disc = this.disc();

        if (disc) {
            this.title.setTitle(disc.title);
        } else {
            this.title.setTitle('Nouveau disque');
        }
        this.formGroup = new FormGroup({
            id: new FormControl<string>({
                value: disc?.id,
                disabled: true,
            }),
            aliases: new FormArray(disc?.aliases?.length
                ? disc.aliases.map(alias => this.newAliasControl(alias))
                : [this.newAliasControl()]),
            title: new FormControl<string>(disc?.title, Validators.required),
            performer: new FormControl<string | null>(disc?.performer ?? null),
            date: new FormControl<string | null>(disc?.date ?? null),
            icon: new FormControl<string | null>(disc?.icon?.toString() ?? null),
            cover: new FormControl<string | null>(disc?.cover?.toString() ?? null),
            originalCover: new FormControl<string | null>(disc?.originalCover?.toString() ?? null),
            releaseId: new FormControl<MBID | null>(disc?.releaseId ?? null),
            tracks: new FormArray<FormGroup<TrackControls>>((disc?.tracks ?? []).map(track => {
                return this.newTrackControl(track);
            })),
            iaTracks: new FormRecord<FormGroup<IATrackControls>>({}),
            ytTracks: new FormRecord<FormGroup<YTTrackControls>>({}),
        });

        if (disc) {
            for (const track of disc.tracks) {
                if (track.yt) {
                    this.addYTTrack(track.index, track.yt);
                    if (track.yt.legacyBareId) {
                        this.legacyBareIds.set(this.getYTTrack(track.index), track.yt.legacyBareId);
                    }
                }
                if (track.ia) {
                    this.addIATrack(track.index, track.ia);
                }
            }
        }

        hideLoader();
    }

    private newTrackControl(track?: Track): FormGroup<TrackControls> {
        const emotions = this.getEmotions(track);
        return this.newTrackControlFrom(track?.title, emotions);
    }

    private getEmotions(track: Track): Emotions {
        const emotions: Emotions = {};
        if (track) {
            const allPlaylists = this.allPlaylists();
            for (const playlist of allPlaylists) {
                if (playlist.emotion) {
                    emotions[playlist.emotion.key] = playlist.includes(track);
                }
            }
        }
        return emotions;
    }

    private newTrackControlFromMusicBrainz(track: ITrack): FormGroup<TrackControls> {
        return this.newTrackControlFrom(track.title);
    }

    private newTrackControlFrom(title?: string, emotions?: Emotions): FormGroup<TrackControls> {
        return new FormGroup({
            title: new FormControl<string | null>(title ?? null),
            emotions: new FormGroup<TrackEmotionControls>({
                calm: new FormControl(emotions?.calm),
                happy: new FormControl(emotions?.happy),
                focused: new FormControl(emotions?.focused),
                motivated: new FormControl(emotions?.motivated),
                amused: new FormControl(emotions?.amused),
                sad: new FormControl(emotions?.sad),
                anxious: new FormControl(emotions?.anxious),
            })
        });
    }

    protected async save() {
        if (this.saving) {
            return;
        }
        if (!this.formGroup.valid) {
            throw new Error('Formulaire invalide');
        }

        this.saving = true;
        try {
            await this.persistDisc();
        } finally {
            this.saving = false;
        }
    }

    private async persistDisc() {
        const {disc, changedSources} = this.toDisc();
        // Des lignes peuvent être supprimées pendant l'enregistrement du disque.
        const emotions = disc.tracks.map(track => this.getTrackFormGroup(track.index).controls.emotions.value);
        this.discService.setDisc(disc);
        await this.discService.save();
        for (const mapping of changedSources) {
            this.legacyBareIds.delete(mapping);
        }

        if (this.areSomePlaylistsModified(disc, emotions)) {
            await this.playlistService.save();
        }

        const newDisc = !this.disc();
        if (newDisc) {
            await this.router.navigate(['..', disc.id, 'edit']);
        }
    }

    protected export() {
        this.discService.export();
    }

    private clearTracks(keepMappings: number) {
        const {tracks, iaTracks, ytTracks} = this.formGroup.controls;
        tracks.clear();
        // L'import MusicBrainz remplace les titres mais conserve les sources par numéro.
        for (const mappings of [iaTracks, ytTracks]) {
            for (const key of Object.keys(mappings.controls)) {
                if (Number(key) >= keepMappings) {
                    mappings.removeControl(key);
                }
            }
        }
    }

    private getOrAddTrackIfNotExists(number: number, addTrack: () => FormGroup<TrackControls>): FormGroup<TrackControls> {
        const existingTrack = this.formGroup.controls.tracks.at(number - 1);
        if (existingTrack) {
            return existingTrack;
        } else {
            const indexToAdd = number - 1;
            for (let index = this.formGroup.controls.tracks.length; index < indexToAdd; index++) {
                this.addTrack();
            }
            const track = addTrack();
            this.addTrack(track);
            return track;
        }
    }

    protected addTrack(trackControl = this.newTrackControl()) {
        this.formGroup.controls.tracks.push(trackControl);
    }

    protected addIATrack(trackIndex: number, track ?: InternetArchiveTrack): void {
        this.formGroup.controls.iaTracks.addControl(trackIndex.toString(), new FormGroup<IATrackControls>({
            folder: new FormControl(track?.folder, {nonNullable: true, validators: [Validators.required]}),
            file: new FormControl(track?.file, {nonNullable: true, validators: [Validators.required]}),
        }));
    }

    protected addYTTrack(trackIndex: number, track ?: YouTubeTrack): void {
        this.formGroup.controls.ytTracks.addControl(trackIndex.toString(), new FormGroup<YTTrackControls>({
            videoId: new FormControl(track?.video?.input, {nonNullable: true, validators: [Validators.required]}),
            startSeconds: new FormControl(track instanceof AlbumVideoTrack ? track?.startSeconds : undefined),
        }));
    }

    private getTrackFormGroup(trackIndex: number): FormGroup<TrackControls> | undefined {
        return this.formGroup.controls.tracks.controls[trackIndex.toString()];
    }

    protected getIATrack(trackIndex: number): FormGroup<IATrackControls> | undefined {
        return this.formGroup.controls.iaTracks.controls[trackIndex.toString()];
    }

    protected getYTTrack(trackIndex: number): FormGroup<YTTrackControls> | undefined {
        return this.formGroup.controls.ytTracks.controls[trackIndex.toString()];
    }

    protected deleteTrack(trackIndex: number) {
        // Les mappings sont facultatifs. Décaler leurs clés sans recréer les contrôles
        // pour conserver les saisies et l'identité des sources des pistes restantes.
        function withoutTrack<T extends AbstractControl>(record: FormRecord<T>) {
            const remaining: Record<string, T> = {};
            for (const [key, control] of Object.entries(record.controls)) {
                const index = Number(key);
                if (index !== trackIndex) {
                    remaining[index > trackIndex ? index - 1 : index] = control;
                }
            }
            return new FormRecord(remaining);
        }
        const {tracks, iaTracks, ytTracks} = this.formGroup.controls;
        tracks.removeAt(trackIndex);
        this.formGroup.setControl('iaTracks', withoutTrack(iaTracks));
        this.formGroup.setControl('ytTracks', withoutTrack(ytTracks));
    }

    protected deleteIATrack(trackIndex: number): void {
        this.formGroup.controls.iaTracks.removeControl(trackIndex.toString());
    }

    protected deleteYTTrack(trackIndex: number): void {
        this.formGroup.controls.ytTracks.removeControl(trackIndex.toString());
    }

    private toDisc() {
        const value = this.formGroup.value;
        const changedSources: FormGroup<YTTrackControls>[] = [];
        const disc = new Disc(this.disc()?.id ?? Disc.suggestId(value.title), value.title);
        disc.aliases = value.aliases.filter(Boolean);
        disc.performer = value.performer;
        disc.date = value.date;
        disc.icon = value.icon ? new URL(value.icon) : undefined;
        disc.cover = value.cover ? new URL(value.cover) : undefined;
        disc.originalCover = value.originalCover ? new URL(value.originalCover) : undefined;
        disc.releaseId = value.releaseId;

        const getOrCreateVideo = createVideoLookup();
        value.tracks.forEach((trackValue, trackIndex) => {
            const track = disc.newTrack(trackValue.title);

            const iaTrackControl = this.getIATrack(trackIndex);
            if (iaTrackControl) {
                track.ia = new InternetArchiveTrack(
                    iaTrackControl.controls.folder.value,
                    iaTrackControl.controls.file.value);
            }

            const ytTrackControl = this.getYTTrack(trackIndex);
            if (ytTrackControl) {
                const raw = ytTrackControl.controls.videoId.value;
                const id = YouTubeVideo.normalizeId(raw);
                const legacyBareId = this.legacyBareIds.get(ytTrackControl);
                const keepSource = legacyBareId && id === YouTubeVideo.normalizeId(legacyBareId);
                const video = getOrCreateVideo(keepSource ? legacyBareId : id ?? raw);
                const startSeconds = ytTrackControl.controls.startSeconds.value;
                track.yt = startSeconds === undefined || startSeconds === null
                    ? new SingleVideoTrack(video)
                    : new AlbumVideoTrack(video, startSeconds);
                if (keepSource) {
                    track.yt.legacyBareId = legacyBareId;
                } else if (legacyBareId) {
                    changedSources.push(ytTrackControl);
                }
            }
        });

        linkVideoSegments(disc);
        return {disc, changedSources};
    }

    private areSomePlaylistsModified(disc: Disc, emotions: Emotions[]): boolean {
        let areSomePlaylistsModified = false;
        disc.tracks.forEach((track, trackIndex) => {
            const newEmotions = emotions[trackIndex];
            const allPlaylists = this.allPlaylists();
            for (const playlist of allPlaylists) {
                if (playlist.emotion) {
                    const willBeIncluded = newEmotions[playlist.emotion.key];
                    if (willBeIncluded !== undefined && willBeIncluded !== null) {
                        const wasIncluded = playlist.includes(track);
                        if (wasIncluded !== willBeIncluded) {
                            if (willBeIncluded) {
                                // Ajout
                                playlist.add(track);
                                console.debug(`➕ Ajout à la playlist ${playlist.name} de la piste ${track}`);
                            } else {
                                // Retrait
                                playlist.remove(track);
                                console.debug(`➖ Retrait de la playlist ${playlist.name} de la piste ${track}`);
                            }
                            areSomePlaylistsModified = true;
                        }
                    }
                }
            }
        });

        return areSomePlaylistsModified;
    }

    protected async searchInMusicBrainz() {
        const title = this.formGroup.controls.title.value;
        const params = new URLSearchParams({
            query: title,
            type: 'release_group',
            method: 'indexed',
        });
        openInNewTab(`https://musicbrainz.org/search?${params}`);
    }

    protected async importFromMusicBrainz() {
        const controls = this.formGroup.controls;

        const releaseIdOrUrl = prompt(`ID ou URL de release MusicBrainz`, controls.releaseId.value || undefined);
        const releaseId = getReleaseId(releaseIdOrUrl);
        if (!releaseId) {
            return;
        }

        controls.releaseId.setValue(releaseId);

        const release = await this.tryToGetRelease(releaseId);
        controls.title.setValue(release.title);
        const artistName = release['artist-credit']?.[0]?.name;
        if (artistName) {
            controls.performer.setValue(artistName);
        }
        if (release.date?.length >= 4) {
            controls.date.setValue(release.date.substring(0, 4));
        }

        const iTracks = await this.tryToGetTracks(releaseId);
        if (iTracks.length === 0) {
            return;
        }

        // iTracks.sort(localComparing('position')); // TODO met le bazar

        // TODO besoin de vérifier l'ordre des position et des number piste après piste ?
        this.clearTracks(iTracks.length);
        for (const iTrack of iTracks) {
            const trackControl = this.newTrackControlFromMusicBrainz(iTrack);
            this.addTrack(trackControl);
        }
    }

    private async tryToGetRelease(releaseId: MBID) {
        try {
            return await this.releaseRepository.get(releaseId);
        } catch (e) {
            alert(`Erreur d'accès à MusicBrainz (tu peux réessayer plusieurs fois) : ${e.message}`);
            throw e;
        }
    }

    private async tryToGetTracks(releaseId: MBID) {
        try {
            return await this.releaseRepository.getTracks(releaseId);
        } catch (e) {
            alert(`Erreur d'accès à MusicBrainz (tu peux réessayer plusieurs fois) : ${e.message}`);
            throw e;
        }
    }

    protected eraseInTitles() {
        const searchString = prompt(`Chaîne à effacer dans les titres des pistes`);
        if (!searchString) {
            return;
        }

        for (const trackControl of this.formGroup.controls.tracks.controls) {
            const newTitle = trackControl.value.title.replace(searchString, '');
            trackControl.controls.title.setValue(newTitle);
        }
    }

    protected async searchInInternetArchive() {
        const title = this.formGroup.controls.title.value;
        const params = new URLSearchParams({
            tab: 'all',
            query: title,
            'and[]': 'mediatype:"audio"',
        });
        openInNewTab(`https://archive.org/search?${params}`);
    }

    protected async importTrackMappingsFromInternetArchive() {
        const folder = prompt(`Dossier/ID Internet Archive`, '5e396e48-5bc1-4d28-ab34-ee77dc534fed');
        if (!folder) {
            return;
        }

        const metadata = await this.internetArchiveService.getMetadata(folder);
        if (!metadata) {
            return;
        }

        const originalFiles = metadata.files.filter(isOriginalFile);
        const derivativeFiles = metadata.files.filter(isDerivativeFile);
        for (const originalFile of originalFiles) {
            if (!originalFile.track) {
                console.warn(`Aucun track pour ce fichier`, originalFile);
                continue;
            }
            const trackIndex = Number(originalFile.track) - 1;

            if (this.isMP3(originalFile)) {
                this.addIATrackFromMP3(folder, trackIndex, originalFile);
            } else {
                const mp3Files = derivativeFiles
                    .filter(file => file.original === originalFile.name)
                    .filter(file => this.isMP3(file));

                if (mp3Files.length === 0) {
                    console.warn(`Aucun MP3 pour ce fichier`, originalFile);
                } else if (mp3Files.length > 1) {
                    console.warn(`Plusieurs MP3 pour ce fichier`, originalFile, mp3Files);
                } else {
                    const mp3File = mp3Files[0];
                    this.addIATrackFromMP3(folder, trackIndex, mp3File);
                }
            }
        }
    }

    protected async searchInYouTubeMusic() {
        const title = this.formGroup.controls.title.value;
        const params = new URLSearchParams({
            q: title,
        });
        openInNewTab(`https://music.youtube.com/search?${params}`);
    }

    protected async importFromYouTubePlaylist() {
        const url = prompt(`URL YouTube (Music)`);
        if (!url) {
            return;
        }

        const disc = await this.youTubeService.createNewDiscFromVideoOrPlaylist(url);
        if (!disc) {
            return;
        }

        for (const track of disc.tracks) {
            const formTrack = this.getOrAddTrackIfNotExists(track.number, () => this.newTrackControlFrom(track.title));

            if (!formTrack.controls.title.value) {
                formTrack.controls.title.setValue(track.title);
            }

            const ytTrack = track.yt;
            if (!ytTrack) {
                console.warn(`Aucun mapping YouTube pour cette piste`, track);
                continue;
            }

            this.addYTTrack(track.index, ytTrack);
        }
    }

    private addIATrackFromMP3(folder: string, trackIndex: number, mp3File: File) {
        const iaTrack = new InternetArchiveTrack(folder, mp3File.name);
        this.addIATrack(trackIndex, iaTrack);
        console.log(`Piste ${trackIndex} ajoutée depuis le fichier MP3 ${mp3File.name}`, mp3File);
    }

    private isMP3(file: File) {
        return file.name.toLowerCase().endsWith('.mp3');
    }

    protected async copyId() {
        await copyToClipboard(this.formGroup.controls.id.value);
    }

    protected openMusicBrainzRelease() {
        const mbid = this.formGroup.controls.releaseId.value;
        if (!mbid) {
            return;
        }

        openInNewTab(getReleaseLink(mbid));
    }

    protected getImagePlaceholder(field: ImageField): string {
        const releaseId = this.formGroup.controls.releaseId.value;
        if (releaseId) {
            return Disc.getCoverArtArchiveImage(field, releaseId).toString();
        }

        switch (field) {
            case 'originalCover':
                return 'Icône du disque';
            case 'cover':
                return 'Pochette du disque';
            case 'icon':
                return 'Pochette originale';
        }
    }

    protected toggleFormButton(target: EventTarget, formControl: FormControl<boolean>) {
        if (target instanceof HTMLElement) {
            const active = target.classList.contains('active');
            formControl.setValue(!active);
        }
    }

    protected addAlias() {
        this.formGroup.controls.aliases.push(this.newAliasControl());
    }

    private newAliasControl(alias?: string): FormControl<string> {
        return new FormControl(alias);
    }
}
