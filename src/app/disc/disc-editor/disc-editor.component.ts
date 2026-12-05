import {Component, inject, OnInit} from '@angular/core';
import {FormArray, FormControl, FormGroup, FormRecord, FormsModule, ReactiveFormsModule, Validators} from '@angular/forms';
import {hideLoader} from '../../app.component';
import {MatIcon} from '@angular/material/icon';
import {MatIconButton} from '@angular/material/button';
import {Title} from '@angular/platform-browser';
import {AlbumVideoTrack, isYouTubeTrack, SingleVideoTrack, YouTubeTrack} from '../../../google/youtube/track';
import {YouTubeVideo} from '../../../google/youtube/video';
import {MappedDisc} from '../../../refacto-2026/mapped-disc';
import {DiscService} from '../../../refacto-2026/disc.service';
import {injectActivatedRouteParam} from '../../../utils/angular-utils';
import {YouTubeMappedDiscService} from '../../../refacto-2026/you-tube-mapped-disc.service';
import {notify} from '../../../utils/utils';
import {computeMappedDisc, injectDisc} from '../disc.resolver';
import {RouterLink} from '@angular/router';
import {InternetArchiveTrack, isInternetArchiveTrack} from '../../internet-archive/track';
import {Track} from '../../../refacto-2026/track';
import {Disc} from '../../../refacto-2026/disc';
import {ExternalTrack} from '../../../refacto-2026/external-track';
import {CompoundMappedDiscService} from '../../../refacto-2026/compound-mapped-disc.service';
import {ReleaseRepository} from '../../musicbrainz/release-repository';
import {ITrack} from 'musicbrainz-api';

interface TrackControls {
    title: FormControl<string>;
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
    performer: FormControl<string>;
    date: FormControl<string>;
    icon: FormControl<string>;
    cover: FormControl<string>;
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
    private mappedDiscService = inject(YouTubeMappedDiscService);
    private compoundMappedDiscService = inject(CompoundMappedDiscService);
    private readonly releaseRepository = inject(ReleaseRepository);

    protected formGroup: FormGroup<DiscControl>;

    private title = inject(Title);

    protected readonly YouTubeVideo = YouTubeVideo;

    ngOnInit() {
        const disc = this.disc();

        this.title.setTitle(disc.title);
        this.formGroup = new FormGroup({
            title: new FormControl<string>(disc.title, Validators.required),
            performer: new FormControl<string>(disc.performer),
            date: new FormControl<string>(disc.date),
            icon: new FormControl<string>(disc.icon?.toString()),
            cover: new FormControl<string>(disc.cover?.toString()),
            tracks: new FormArray<FormGroup<TrackControls>>(disc.tracks.map(track => {
                return this.newTrackControl(track);
            })),
            iaTracks: new FormRecord<FormGroup<IATrackControls>>({}),
            ytTracks: new FormRecord<FormGroup<YTTrackControls>>({}),
        });

        const mappedDisc = computeMappedDisc(this.disc, this.discId, this.compoundMappedDiscService)();
        for (const track of disc.tracks) {
            const extTracks = mappedDisc.mappedTracksByTrackIndex[track.index];
            for (const extTrack of extTracks) {
                if (isYouTubeTrack(extTrack)) {
                    this.addYTTrack(track.index, extTrack);
                } else if (isInternetArchiveTrack(extTrack)) {
                    this.addIATrack(track.index, extTrack);
                }
            }
        }

        hideLoader();
    }

    private newTrackControl(track?: Track) {
        return new FormGroup({
            title: new FormControl(track?.title, Validators.required),
        });
    }

    // TODO facto avec newTrackControl
    private newTrackControlFromMusicBrainz(track: ITrack) {
        return new FormGroup({
            title: new FormControl(track?.title, Validators.required),
        });
    }

    protected async save() {
        if (!this.formGroup.valid) {
            throw new Error('Formulaire invalide');
        }

        const disc = this.toDisc();
        this.discService.setDisc(this.discId(), disc);
        this.compoundMappedDiscService.setMappedDisc(this.discId(), this.toMappedDisc(disc));

        await this.discService.save();
        await this.compoundMappedDiscService.save();
        notify('Disque sauvegardé');
    }

    protected export() {
        this.discService.export();
        this.mappedDiscService.export();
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
        const disc = new Disc(value.title);
        disc.performer = value.performer;
        disc.date = value.date;
        disc.icon = value.icon ? new URL(value.icon) : undefined;
        disc.cover = value.cover ? new URL(value.cover) : undefined;

        for (const track of value.tracks) {
            disc.newTrack(track.title);
        }

        return disc;
    }

    private toMappedDisc(disc: Disc) {
        return MappedDisc.withMappingBuilder(disc, trackIndex => {
            const externalTracks: ExternalTrack[] = [];

            const iaTrackControl = this.getIATrack(trackIndex);
            if (iaTrackControl) {
                const iaTrack = new InternetArchiveTrack(
                    iaTrackControl.controls.folder.value,
                    iaTrackControl.controls.file.value);
                externalTracks.push(iaTrack);
            }

            const ytTrackControl = this.getYTTrack(trackIndex);
            if (ytTrackControl) {
                const video = new YouTubeVideo(ytTrackControl.controls.videoId.value);
                const startSeconds = ytTrackControl.controls.startSeconds.value;
                const ytTrack = startSeconds === undefined
                    ? new SingleVideoTrack(video)
                    : new AlbumVideoTrack(video, startSeconds);
                externalTracks.push(ytTrack);
            }

            return externalTracks;
        });
    }

    protected async importTracksFromMusicBrainz() {
        const releaseId = prompt(`ID de release MusicBrainz`, '5e396e48-5bc1-4d28-ab34-ee77dc534fed');
        if (!releaseId) {
            return;
        }

        const iTracks = await this.releaseRepository.getTracks(releaseId);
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
}
