import {Component, inject, OnInit} from '@angular/core';
import {FormArray, FormControl, FormGroup, FormRecord, FormsModule, ReactiveFormsModule, Validators} from '@angular/forms';
import {hideLoader} from '../../app.component';
import {MatIcon} from '@angular/material/icon';
import {MatIconButton} from '@angular/material/button';
import {Title} from '@angular/platform-browser';
import {AlbumVideoTrack, SingleVideoTrack, YouTubeTrack} from '../../../google/youtube/track';
import {YouTubeVideo} from '../../../google/youtube/video';
import {DiscService} from '../disc.service';
import {injectActivatedRouteParam} from '../../../utils/angular-utils';
import {notify} from '../../../utils/utils';
import {injectDisc} from '../disc.resolver';
import {RouterLink} from '@angular/router';
import {InternetArchiveTrack} from '../../internet-archive/track';
import {Track} from '../../track/track';
import {Disc} from '../disc';
import {ReleaseRepository} from '../../musicbrainz/release-repository';
import {ITrack} from 'musicbrainz-api';
import {InternetArchiveService} from '../../internet-archive/internet-archive.service';
import {File, isDerivativeFile, isOriginalFile} from '../../internet-archive/metadata';
import {getReleaseId, MBID} from '../../musicbrainz/api';

interface TrackControls {
    title: FormControl<string | null>;
}

interface IATrackControls {
    folder: FormControl<string>;
    file: FormControl<string>;
}

interface YTTrackControls {
    videoId: FormControl<string>;
    startSeconds: FormControl<number>;
}

interface DiscControl {
    title: FormControl<string>;
    performer: FormControl<string | null>;
    date: FormControl<string | null>;
    icon: FormControl<string | null>;
    cover: FormControl<string | null>;
    releaseId: FormControl<MBID | null>;
    tracks: FormArray<FormGroup<TrackControls>>;
    iaTracks: FormRecord<FormGroup<IATrackControls>>;
    ytTracks: FormRecord<FormGroup<YTTrackControls>>;
}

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
    protected disc = injectDisc();
    private discId = injectActivatedRouteParam('id');
    private discService = inject(DiscService);
    private readonly releaseRepository = inject(ReleaseRepository);
    private readonly internetArchiveService = inject(InternetArchiveService);

    protected formGroup: FormGroup<DiscControl>;

    private title = inject(Title);

    protected readonly YouTubeVideo = YouTubeVideo;

    ngOnInit() {
        const disc = this.disc();

        this.title.setTitle(disc.title);
        this.formGroup = new FormGroup({
            title: new FormControl<string>(disc.title, Validators.required),
            performer: new FormControl<string | null>(disc.performer ?? null),
            date: new FormControl<string | null>(disc.date ?? null),
            icon: new FormControl<string | null>(disc.icon?.toString() ?? null),
            cover: new FormControl<string | null>(disc.cover?.toString() ?? null),
            releaseId: new FormControl<MBID | null>(disc.releaseId ?? null),
            tracks: new FormArray<FormGroup<TrackControls>>(disc.tracks.map(track => {
                return this.newTrackControl(track);
            })),
            iaTracks: new FormRecord<FormGroup<IATrackControls>>({}),
            ytTracks: new FormRecord<FormGroup<YTTrackControls>>({}),
        });

        for (const track of disc.tracks) {
            if (track.yt) {
                this.addYTTrack(track.index, track.yt);
            }
            if (track.ia) {
                this.addIATrack(track.index, track.ia);
            }
        }

        hideLoader();
    }

    private newTrackControl(track?: Track) {
        return new FormGroup({
            title: new FormControl<string | null>(track?.title ?? null, Validators.required),
        });
    }

    // TODO facto avec newTrackControl
    private newTrackControlFromMusicBrainz(track: ITrack) {
        return new FormGroup({
            title: new FormControl<string | null>(track?.title ?? null, Validators.required),
        });
    }

    protected async save() {
        if (!this.formGroup.valid) {
            throw new Error('Formulaire invalide');
        }

        const disc = this.toDisc();
        this.discService.setDisc(this.discId(), disc);

        await this.discService.save();
        notify('Disque sauvegardé');
    }

    protected export() {
        this.discService.export();
    }

    protected clearTracks() {
        this.formGroup.controls.tracks.clear();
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
            videoId: new FormControl(track?.video?.id, {nonNullable: true, validators: [Validators.required]}),
            startSeconds: new FormControl(track instanceof AlbumVideoTrack ? track?.startSeconds : undefined),
        }));
    }

    protected getIATrack(trackIndex: number): FormGroup<IATrackControls> | undefined {
        return this.formGroup.controls.iaTracks.controls[trackIndex.toString()];
    }

    protected getYTTrack(trackIndex: number): FormGroup<YTTrackControls> | undefined {
        return this.formGroup.controls.ytTracks.controls[trackIndex.toString()];
    }

    protected deleteIATrack(trackIndex: number): void {
        this.formGroup.controls.iaTracks.removeControl(trackIndex.toString());
    }

    protected deleteYTTrack(trackIndex: number): void {
        this.formGroup.controls.ytTracks.removeControl(trackIndex.toString());
    }

    private toDisc() {
        const value = this.formGroup.value;
        const disc = new Disc(this.discId(), value.title);
        disc.performer = value.performer;
        disc.date = value.date;
        disc.icon = value.icon ? new URL(value.icon) : undefined;
        disc.cover = value.cover ? new URL(value.cover) : undefined;
        disc.releaseId = value.releaseId;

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
                const video = new YouTubeVideo(ytTrackControl.controls.videoId.value);
                const startSeconds = ytTrackControl.controls.startSeconds.value;
                track.yt = startSeconds === undefined || startSeconds === null
                    ? new SingleVideoTrack(video)
                    : new AlbumVideoTrack(video, startSeconds);
            }
        });

        return disc;
    }

    protected async importTracksFromMusicBrainz() {
        const releaseIdOrUrl = prompt(`ID ou URL de release MusicBrainz`, '5e396e48-5bc1-4d28-ab34-ee77dc534fed');
        const releaseId = getReleaseId(releaseIdOrUrl);
        if (!releaseId) {
            return;
        }

        this.formGroup.controls.releaseId.setValue(releaseId);

        const iTracks = await this.tryToGetTracks(releaseId);
        if (iTracks.length === 0) {
            return;
        }

        // iTracks.sort(localComparing('position')); // TODO met le bazar

        // TODO besoin de vérifier l'ordre des position et des number piste après piste ?
        this.clearTracks();
        for (const iTrack of iTracks) {
            const trackControl = this.newTrackControlFromMusicBrainz(iTrack);
            this.addTrack(trackControl);
        }
    }

    private async tryToGetTracks(releaseId: MBID) {
        try {
            return await this.releaseRepository.getTracks(releaseId);
        } catch (e) {
            alert(`Erreur d'accès à MusicBrainz (tu peux réessayer plusieurs fois) : ${e.message}`);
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

    private addIATrackFromMP3(folder: string, trackIndex: number, mp3File: File) {
        const iaTrack = new InternetArchiveTrack(folder, mp3File.name);
        this.addIATrack(trackIndex, iaTrack);
        console.log(`Piste ${trackIndex} ajoutée depuis le fichier MP3 ${mp3File.name}`, mp3File);
    }

    private isMP3(file: File) {
        return file.name.toLowerCase().endsWith('.mp3');
    }
}
