import {Component, inject, OnInit} from '@angular/core';
import {FormArray, FormControl, FormGroup, FormRecord, FormsModule, ReactiveFormsModule, Validators} from '@angular/forms';
import {hideLoader} from '../../app.component';
import {MatIcon} from '@angular/material/icon';
import {MatIconButton} from '@angular/material/button';
import {Title} from '@angular/platform-browser';
import {AlbumVideoTrack, isYouTubeTrack, SingleVideoTrack} from '../../../google/youtube/track';
import {YouTubeVideo} from '../../../google/youtube/video';
import {MappedDisc} from '../../../refacto-2026/mapped-disc';
import {DiscService} from '../../../refacto-2026/disc.service';
import {injectActivatedRouteParam} from '../../../utils/angular-utils';
import {YouTubeMappedDiscService} from '../../../refacto-2026/you-tube-mapped-disc.service';
import {notify} from '../../../utils/utils';
import {YoutubeTrackComponent} from './youtube-track/youtube-track.component';
import {computeMappedDisc, injectDisc} from '../disc.resolver';
import {RouterLink} from '@angular/router';
import {InternetArchiveTrack, isInternetArchiveTrack} from '../../internet-archive/track';
import {Track} from '../../../refacto-2026/track';
import {Disc} from '../../../refacto-2026/disc';
import {ExternalTrack} from '../../../refacto-2026/external-track';
import {CompoundMappedDiscService} from '../../../refacto-2026/compound-mapped-disc.service';
import {ReleaseRepository} from '../../musicbrainz/release-repository';
import {ITrack} from 'musicbrainz-api';
import {comparing, localComparing} from '../../../utils/comparators';

interface TrackControls {
    title: FormControl<string>;
}

interface IATrackControls {
    folder: FormControl<string>;
    file: FormControl<string>;
}

interface DiscControl {
    title: FormControl<string>;
    performer: FormControl<string>;
    date: FormControl<string>;
    icon: FormControl<string>;
    cover: FormControl<string>;
    tracks: FormArray<FormGroup<TrackControls>>;
    iaTracks: FormRecord<FormGroup<IATrackControls>>;
}

@Component({
    selector: 'app-disc-editor',
    imports: [
        FormsModule,
        MatIcon,
        MatIconButton,
        YoutubeTrackComponent,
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

    /** @deprecated utiliser plutôt FormGroup */
    protected mappedDisc = computeMappedDisc(this.disc, this.discId, this.compoundMappedDiscService);

    protected formGroup: FormGroup<DiscControl>;

    private title = inject(Title);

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
        });

        const mappedDisc = computeMappedDisc(this.disc, this.discId, this.compoundMappedDiscService)();
        for (const track of disc.tracks) {
            const extTracks = mappedDisc.mappedTracksByTrackIndex[track.index];
            for (const extTrack of extTracks) {
                if (isYouTubeTrack(extTrack)) {
                    // TODO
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

    protected mapToSingleVideoTrack(trackIndex: number, mappedDisc: MappedDisc): SingleVideoTrack {
        const video = new YouTubeVideo('');
        const externalTrack = new SingleVideoTrack(video); // TODO on pourrait vérifier si la vidéo est compatible (Single)
        mappedDisc.mapTrack(trackIndex, externalTrack);
        return externalTrack;
    }

    protected mapToAlbumVideoTrack(trackIndex: number, mappedDisc: MappedDisc): AlbumVideoTrack {
        const video = new YouTubeVideo('');
        const externalTrack = new AlbumVideoTrack(video, 0); // TODO on pourrait vérifier si la vidéo est compatible (Album)
        mappedDisc.mapTrack(trackIndex, externalTrack);
        return externalTrack;
    }

    protected clearTracks() {
        this.formGroup.controls.tracks.clear();
    }

    protected addTrack(trackControl = this.newTrackControl()) {
        this.formGroup.controls.tracks.push(trackControl);
    }

    protected addIATrack(trackIndex: number, iaTrack ?: InternetArchiveTrack): void {
        this.formGroup.controls.iaTracks.addControl(trackIndex.toString(), new FormGroup<IATrackControls>({
            folder: new FormControl(iaTrack?.folder, {nonNullable: true, validators: [Validators.required]}),
            file: new FormControl(iaTrack?.file, {nonNullable: true, validators: [Validators.required]}),
        }));
    }

    protected getIATrack(trackIndex: number): FormGroup<IATrackControls> | undefined {
        return this.formGroup.controls.iaTracks.controls[trackIndex.toString()];
    }

    protected readonly isYouTubeTrack = isYouTubeTrack;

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

        const iaTracks: InternetArchiveTrack[] = [];
        const iaTracksByNumber = new Map<number, InternetArchiveTrack>();
        for (const track of this.disc()) {
            const trackIndex = track.index;

            const iaTrackControl = this.getIATrack(trackIndex);
            if (iaTrackControl) {
                console.log(iaTrackControl.controls.folder.value);
                const iaTrack = new InternetArchiveTrack(
                    iaTrackControl.controls.folder.value,
                    iaTrackControl.controls.file.value);
                iaTracks[trackIndex] = iaTrack;
                iaTracksByNumber.set(track.number, iaTrack);
            }
        }

        console.log(iaTracks);
        console.log(iaTracksByNumber);
        console.log(disc);

        return disc;
    }

    private toMappedDisc(disc: Disc) {
        return MappedDisc.withMappingBuilder(disc, trackIndex => {
            const externalTracks: ExternalTrack[] = [];

            const iaTrackControl = this.getIATrack(trackIndex);
            if (iaTrackControl) {
                console.log(iaTrackControl.controls.folder.value);
                const iaTrack = new InternetArchiveTrack(
                    iaTrackControl.controls.folder.value,
                    iaTrackControl.controls.file.value);
                externalTracks.push(iaTrack);
            }

            // TODO idem YTTracks

            return externalTracks;
        });
    }

    protected readonly InternetArchiveTrack = InternetArchiveTrack;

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
