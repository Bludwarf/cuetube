import {Component, effect, inject, OnInit, Signal} from '@angular/core';
import {toObservable, toSignal} from '@angular/core/rxjs-interop';
import Collection from '../../Collection';
import {FormsModule, ReactiveFormsModule} from '@angular/forms';
import {stopPropagation} from '../../utils/utils';
import {map} from 'rxjs/internal/operators';
import {injectCollection} from './collection.resolver';
import {PersistenceService} from '../persistence/persistence.service';
import {DiscService} from '../../refacto-2026/disc.service';
import {MappedDisc} from '../../refacto-2026/mapped-disc';
import {YouTubeMappedDiscService} from '../../refacto-2026/you-tube-mapped-disc.service';
import {Title} from '@angular/platform-browser';
import {Disc} from '../../refacto-2026/disc';
import {hideLoader} from '../app.component';
import {isYouTubeTrack, YouTubeTrack} from '../../google/youtube/track';
import {RouterLink} from '@angular/router';
import {Track} from '../../refacto-2026/track';
import {JukeboxService} from '../jukebox/jukebox.service';
import {ExternalTrack} from '../../refacto-2026/external-track';

@Component({
    selector: 'app-collection',
    imports: [
        ReactiveFormsModule,
        FormsModule,
        RouterLink
    ],
    templateUrl: './collection.component.html',
    styleUrl: './collection.component.css',
    standalone: true,
})
export class CollectionComponent implements OnInit {

    private readonly persistenceService = inject(PersistenceService);
    private readonly discService = inject(DiscService);
    private readonly mappedDiscService = inject(YouTubeMappedDiscService);
    private readonly jukeboxService = inject(JukeboxService);
    private readonly title = inject(Title);
    protected readonly collection = injectCollection();
    discs: Signal<DiscInCollection[]>;

    protected discIds: string[];

    protected readonly Object = Object;

    // private readonly checkboxSelector: CheckboxSelector<Track>;
    protected mappedDiscsById: Map<string, MappedDisc>;
    protected selectedDisc: DiscInCollection;
    protected showCover = false;

    constructor() {
        this.discs = toSignal(
            toObservable(this.collection).pipe(
                map(collection => this.findDiscs(collection))
            )
        );

        this.discIds = this.discService.getDiscIds();

        effect(() => {
            this.title.setTitle(this.collection().name);
        });
    }

    async ngOnInit() {
        hideLoader();
    }

    findDiscs(collection: Collection): DiscInCollection[] {
        return collection.discIds.map(discId => {
            const disc = this.discService.getDisc(discId);
            const mappedDisc = this.mappedDiscService.getMappedDisc(discId, disc);
            const externalTracks = mappedDisc.mappedTracksByTrackIndex
                // TODO filtrer plus simplement sur les YouTubeTrack
                .map(tracks => tracks.filter(track => isYouTubeTrack(track)))
                .map(tracks => tracks[0]);
            return {
                collection,
                id: discId,
                disc,
                externalTracks,
                icon: this.getDiscImage(disc, externalTracks, 'icon', 'cover'),
                cover: this.getDiscImage(disc, externalTracks, 'cover', 'icon'),
            };
        });
    }

    /**
     * Création d'un nouveau disque à partir d'une vidéo ou d'une playlist YouTube
     * @param url URL de la vidéo/playlist, si vide alors, on demande à l'utilisateur
     * @param cb callback
     */
    async createNewDiscFromVideoOrPlaylist(url?: string, cb?: { (collection: Collection) }) {
        // TODO
    }

    protected readonly stopPropagation = stopPropagation;

    protected removeDisc(disc: Disc) {
        // TODO
    }

    // TODO cache ou service avec cache
    private getDiscImage(disc: Disc, externalTracks: YouTubeTrack[], field: keyof Disc, otherField?: keyof Disc): URL | undefined {
        const discImage = disc[field];
        if (discImage) {
            return discImage as URL; // TODO typage ?
        }

        const firstExternalTrackWithImage = externalTracks.find(track => track[field]);
        const firstExternalTrackImage = firstExternalTrackWithImage[field];
        if (firstExternalTrackImage) {
            return firstExternalTrackImage;
        }

        if (otherField) {
            return this.getDiscImage(disc, externalTracks, otherField);
        }

        return undefined; // TODO renvoyer une image par défaut
    }

    protected selectDisc(disc: DiscInCollection) {
        this.showCover = false;
        this.selectedDisc = disc;
    }

    protected unselectDisc() {
        delete this.selectedDisc;
    }

    protected play(target: Disc | Track) {
        this.jukeboxService.play(target);
    }

}

interface DiscInCollection {
    collection: Collection;
    id: string;
    disc: Disc;
    externalTracks: YouTubeTrack[];
    icon: URL;
}
