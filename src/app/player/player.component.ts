import {Component, EventEmitter, inject, NgZone, OnDestroy, OnInit, Output, ViewChild} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {LocalStoragePersistence} from '../../persistence/LocalStoragePersistence';
import {CueDisc} from '../../cue-disc';
import {Collection} from '../../Collection';
import {CueService} from '../../CueService';
import * as _ from 'underscore';
import {SliderComponent} from '../slider/slider.component';
import {ytparser} from '../../yt-parser';
import {HistoryUtils} from '../../HistoryUtils';
import {Location as AngularLocation} from '@angular/common';
import {BehaviorSubject, SubscriptionLike as ISubscription} from 'rxjs';
import {LocalStoragePrefsService} from '../local-storage-prefs.service';
import $ from 'jquery';
import {environment} from '../../environments/environment-with-dot-env';
import {
    copyToClipboard,
    formatHMSS,
    getParameterByName,
    notify,
    openInNewTab,
    pasteFromClipboard,
    stopPropagation,
    weightedRandom
} from '../../utils/utils';
import {MatSnackBar} from '@angular/material/snack-bar';
import {
    AllTracksFilter,
    EditableTrackFilter,
    HashTrackFilter,
    isEditableTrackFilter,
    NoTrackFilter,
    TrackFilter,
    TrackTitleContainingFilter,
    UndefinedTrackFilter
} from '../track-filter/track-filter';
import {PersistenceService} from '../persistence/persistence.service';
import {CollectionService} from '../collection/collection.service';
import {DiscService} from '../disc/disc.service';
import {cueDiscToDisc, discToCueDisc} from '../disc/cue-disc.mapper';
import {YouTubeService} from '../../google/you-tube.service';
import {hideLoader, showLoader} from '../app.component';
import {hashTrack, parseTrackHash, TrackHash} from '../test/elo/types';
import {EloLogService} from '../test/elo/elo-log.service';
import {getIdOrUrl} from '../../yt-helper';
import {PlayerCollectionsComponent} from '../player-collections/player-collections.component';
import {GoogleDriveButtonComponent} from '../google-drive/google-drive-button/google-drive-button.component';
import {FormsModule} from '@angular/forms';
import Track = CueDisc.Track;

const YT_STATES = [
    'ENDED',
    'PLAYING',
    'PAUSED',
    'BUFFERING',
    null,
    'CUED',
];

const DEFAULT_COLLECTION = '_DEFAULT_';

@Component({
    selector: 'app-player',
    templateUrl: './player.component.html',
    styleUrls: ['./player.component.css'],
    imports: [
        PlayerCollectionsComponent,
        GoogleDriveButtonComponent,
        FormsModule,
        SliderComponent
    ],
    standalone: true
})
export class PlayerComponent implements OnInit, OnDestroy {

    get collectionNames(): string[] {
        return this._collectionNames;
    }

    set collectionNames(collectionNames: string[]) {
        this._collectionNames = collectionNames;
        this.currentCollectionNames = this.currentCollectionNames.filter(
            collectionNameI => this._collectionNames.includes(collectionNameI)
        );
    }

    get currentCollectionNames(): string[] {
        return this._currentCollectionNames;
    }

    set currentCollectionNames(currentCollectionNames: string[]) {
        this._currentCollectionNames = currentCollectionNames;
        this.pushStateOnlyNewOnCurrentCollectionNames();
    }

    constructor(
        public http: HttpClient,
        private zone: NgZone,
        private location: AngularLocation,
        public prefs: LocalStoragePrefsService,
        public readonly snackBar: MatSnackBar,
    ) {
    }

    get appVersion(): string {
        return environment.appVersion;
    }

    get shortRevisionNumber(): string {
        return environment.shortRevisionNumber;
    }

    private get localPersistence(): LocalStoragePersistence {
        return this.persistenceService.localStoragePersistence;
    }

    private readonly eloLogService = inject(EloLogService);
    private readonly persistenceService = inject(PersistenceService);
    private readonly collectionService = inject(CollectionService);
    private readonly discService = inject(DiscService);
    private readonly youTubeService = inject(YouTubeService);

    private cueService: CueService;

    private discsParam: string;
    private discIds: string[];
    public lastCheckedDisc: CueDisc;
    public lastCheckedTrack: CueDisc.Track;
    protected previousAndCurrentTrackAlreadyEloMatched: boolean;
    protected baseAndCurrentTrackAlreadyEloMatched: boolean;
    protected baseTrackHash: TrackHash = 'Ng-mSbF-kd8:05';

    /** disque ouvert dans la liste des pistes (tooltip) */
    protected discInTracklist: CueDisc;

    /** Toutes les collections indexées par nom de collection */
    private discIdsByCollection: { [key: string]: string[] } = {};

    /**
     * Nom de toutes les collections disponibles
     */
    _collectionNames: string[] = [];

    /**
     * Nom de toutes les collections en cours de lecture
     */
    _currentCollectionNames = [];

    /** Utilisé par la persistance */
    public debugData: any;

    repeatMode: string;

    /** Disques chargés par index */
    public discs: CueDisc[];

    public shuffle = true;
    public history = [];
    public previousTrack: CueDisc.Track = null;
    public currentTrack: CueDisc.Track = null;
    public currentTrackSubject = new BehaviorSubject<CueDisc.Track | undefined>(undefined); // TODO éviter undefined
    public trackIsLoading = false;
    loadingDiscIndex: number;
    loadingFileIndex: number;

    private player: YT.Player;
    private isInitYT = false;


    /**
     * Le player YouTube a déjà lu une video après avoir été prêt ?
     */
    private videoPlayingAfterPlayerReady = false;

    /** On souhaite arrêter la vidéo juste après l'avoir chargée ? */
    private pauseAfterVideoIsLoaded = false;

    /** latence si on passe par this.player.getPlayerStat() */
    isPlaying: boolean = undefined;

    // EVENTS //////////////////////

    @Output() videoStarted: EventEmitter<void> = new EventEmitter();
    @Output() videoPlaying: EventEmitter<void> = new EventEmitter();
    @Output() videoEnded: EventEmitter<void> = new EventEmitter();
    @Output() videoManualSeeked: EventEmitter<void> = new EventEmitter();
    @Output() unstartedVideo: EventEmitter<void> = new EventEmitter();
    @Output() deletedVideo: EventEmitter<void> = new EventEmitter();
    @Output() trackStarted: EventEmitter<void> = new EventEmitter();
    @Output() trackPlaying: EventEmitter<void> = new EventEmitter();

    private fileSlider = {
        min: 0,
        value: 0,
        max: 100
    };
    @ViewChild(SliderComponent, {static: true})
    slider: SliderComponent;

    private lastCheckedTime: number;
    private nextCheckCurrentTime: number;
    /** prochain appel */
    private checkCurrentTimeTimeout: number;
    private deletedVideoTimeout: number;

    /** @see YT_STATES */
    private lastPlayerStates: number[] = [];

    private lastToggledTracklist: HTMLElement;

    // FIXME : à remettre dans le constructeur
    private cuetubeConf = {
        debug: false,
        addDisc: {
            autoplay: true
        }
    };

    private locationSubscription: ISubscription;

    protected readonly formatHMSS = formatHMSS;

    protected trackFiltersEditMode = false;
    protected readonly trackFilters: Record<string, TrackFilter> = {
        '(tout)': new AllTracksFilter(),
        '(undefined)': new UndefinedTrackFilter(),
        '(rien)': new NoTrackFilter(),
        '😌 Calme': new HashTrackFilter([
            'Bs5QGN-zhwM:01', // The Sims - 1. The Sims Soundtrack: Building Mode 1
            'Bs5QGN-zhwM:02', // The Sims - 2. The Sims Soundtrack: Building Mode 2
            'Bs5QGN-zhwM:03', // The Sims - 3. The Sims Soundtrack: Building Mode 3
            'Bs5QGN-zhwM:04', // The Sims - 4. The Sims Soundtrack: Building Mode 4
            'Bs5QGN-zhwM:05', // The Sims - 5. The Sims Soundtrack: Building Mode 5
            'Bs5QGN-zhwM:06', // The Sims - 6. The Sims Soundtrack: Building Mode 6
            'Bs5QGN-zhwM:07', // The Sims - 7. The Sims Soundtrack: Buy Mode 1
            'Bs5QGN-zhwM:08', // The Sims - 8. The Sims Soundtrack: Buy Mode 2
            'Bs5QGN-zhwM:09', // The Sims - 9. The Sims Soundtrack: Buy Mode 3
            'Bs5QGN-zhwM:10', // The Sims - 10. The Sims Soundtrack: Buy Mode 4
            'Bs5QGN-zhwM:11', // The Sims - 11. The Sims Soundtrack: Neighborhood 1
            'Bs5QGN-zhwM:12', // The Sims - 12. The Sims Soundtrack: Neighborhood 2
            'Bs5QGN-zhwM:13', // The Sims - 13. The Sims Soundtrack: Neighborhood 3
            'Bs5QGN-zhwM:14', // The Sims - 14. The Sims Soundtrack: Neighborhood 4
            'Bs5QGN-zhwM:15', // The Sims - 15. The Sims Soundtrack: Neighborhood 5
            'Bs5QGN-zhwM:16', // The Sims - 16. The Sims Soundtrack: Neighborhood 6
            'Bs5QGN-zhwM:17', // The Sims - 17. The Sims Soundtrack: Neighborhood 7
            'Ng-mSbF-kd8:01', // Loddlenaut (Original Game Soundtrack) - 1. Menu Theme
            'Ng-mSbF-kd8:02', // Loddlenaut (Original Game Soundtrack) - 2. Entering GUP-14...
            'Ng-mSbF-kd8:03', // Loddlenaut (Original Game Soundtrack) - 3. A Loddlenaut's Home
            'Ng-mSbF-kd8:04', // Loddlenaut (Original Game Soundtrack) - 4. Ripple Reef (Polluted)
            'Ng-mSbF-kd8:05', // Loddlenaut (Original Game Soundtrack) - 5. Ripple Reef (Recovering)
            'Ng-mSbF-kd8:06', // Loddlenaut (Original Game Soundtrack) - 6. Ripple Reef (Clean)
            'RRtlWfi6jiM:02', // Age of Empires 2: Age of Kings - 2. Track 1 : Shamburger
            'RRtlWfi6jiM:04', // Age of Empires 2: Age of Kings - 4. Track 3 : Drizzle (Firelight Smoove Mix)
            'RRtlWfi6jiM:06', // Age of Empires 2: Age of Kings - 6. Track 5 : T Station
        ]),
        '😌 Calme (elo Loddlenaut)': new HashTrackFilter([
            'Bs5QGN-zhwM:04', // The Sims - 4. The Sims Soundtrack: Building Mode 4
            'Bs5QGN-zhwM:05', // The Sims - 5. The Sims Soundtrack: Building Mode 5
            'Bs5QGN-zhwM:08', // The Sims - 8. The Sims Soundtrack: Buy Mode 2
            'Bs5QGN-zhwM:10', // The Sims - 10. The Sims Soundtrack: Buy Mode 4
            'Bs5QGN-zhwM:11', // The Sims - 11. The Sims Soundtrack: Neighborhood 1
            'Bs5QGN-zhwM:13', // The Sims - 13. The Sims Soundtrack: Neighborhood 3
            'Bs5QGN-zhwM:16', // The Sims - 16. The Sims Soundtrack: Neighborhood 6
            'Bs5QGN-zhwM:17', // The Sims - 17. The Sims Soundtrack: Neighborhood 7
            'Dg0IjOzopYU:04', // Minecraft FULL SOUNDTRACK - 4. Haggstrom
            'Dg0IjOzopYU:14', // Minecraft FULL SOUNDTRACK - 14. Blind Spots
            'Ng-mSbF-kd8:03', // Loddlenaut (Original Game Soundtrack) - 3. A Loddlenaut's Home
            'Ng-mSbF-kd8:04', // Loddlenaut (Original Game Soundtrack) - 4. Ripple Reef (Polluted)
            'Ng-mSbF-kd8:05', // Loddlenaut (Original Game Soundtrack) - 5. Ripple Reef (Recovering)
            'Ng-mSbF-kd8:06', // Loddlenaut (Original Game Soundtrack) - 6. Ripple Reef (Clean)
            'RRtlWfi6jiM:04', // Age of Empires 2: Age of Kings - 4. Track 3 : Drizzle (Firelight Smoove Mix)
            'RRtlWfi6jiM:06', // Age of Empires 2: Age of Kings - 6. Track 5 : T Station
            'zvHQELG1QHE:02', // Démons et Manants - 2. Flow my tears
            'zvHQELG1QHE:03', // Démons et Manants - 3. null
            'zvHQELG1QHE:04', // Démons et Manants - 4. null
            'zvHQELG1QHE:05', // Démons et Manants - 5. null
            'zvHQELG1QHE:06', // Démons et Manants - 6. (Say Love If Ever Thou Didst Find) ?
            'zvHQELG1QHE:07', // Démons et Manants - 7. null
        ]),
        // '😌 Calme (MB)': new MusicBrainzTrackFilter(
        //     CALME_COLLECTION_MBID,
        //     '😌 Calme',
        //     this.collectionRepository,
        //     this.recordingRepository,
        // ),
        '🏇 Épique': new TrackTitleContainingFilter([
            'Main',
        ]),
        '😧 Stessant': new TrackTitleContainingFilter([
            'Operation Monkey',
        ]),
    };
    trackFiltersDisabled = false;

    protected readonly Object = Object;
    protected readonly stopPropagation = stopPropagation;

    protected readonly isEditableTrackFilter = isEditableTrackFilter;
    protected readonly Track = Track;
    protected readonly hashTrack = hashTrack;

    /** Charge les discIds d'une collection depuis la persistence */
    private async getCollectionDiscIds(collectionName: string): Promise<string[]> {
        return (await this.collectionService.getOrCreateCollection(collectionName)).discIds;
    }

    /** @return le CueDisc correspondant à un disque, ou undefined si inconnu de la persistence */
    private async findDiscPersisted(discId: string): Promise<CueDisc | undefined> {
        try {
            return discToCueDisc(this.discService.getDisc(discId));
        } catch (e) {
            return undefined;
        }
    }

    /** Sauvegarde un CueDisc via la persistence (mapping CueDisc -> Disc) */
    private async saveDisc(disc: CueDisc): Promise<void> {
        const savedDisc = cueDiscToDisc(disc);
        this.discService.setDisc(savedDisc);
    }

    private pushStateOnlyNewOnCurrentCollectionNames(): void {
        const isDefaultCollection = this.currentCollectionNames.length === 0;

        // Historique navigateur
        const state = {
            currentCollectionNames: this.currentCollectionNames
        };
        // Uniquement si le statut est différent de celui actuel
        HistoryUtils.pushStateOnlyNew(state, stateBuilder => {
            if (isDefaultCollection) {
                stateBuilder.title('CueTube')
                    .searchParam('collection', null);
            } else {
                stateBuilder.title('CueTube - ' + this.currentCollectionNames.join(' + '))
                    .searchParam('collection', this.currentCollectionNames);
            }
            return stateBuilder;
        });
    }

    async ngOnInit() {

        // FIXME pour debugger
        this.enrichWindow((<any>window));

        this.discsParam = getParameterByName('discs', document.location.search);

        // Paramètres
        this.prefs.restorePlayerPrefs(this);
        const current = this.prefs.getCurrentPlayerState();
        if (current) {
            this.slider.value = current.time;
        }

        /** Temps d'attente avant de déclarer une vidéo supprimée (en secondes) */
        const DELETED_VIDEO_TIMEOUT = 60;

        await this.init(); // TODO : on devrait attendre l'authent Google avant d'initialiser

        this.debugData = {
            getVideoSnippet: undefined
        };

        this.videoStarted.subscribe(() => {
            this.trackStarted.emit();
        });

        this.trackStarted.subscribe(() => {
            console.log('on video started');
            const player = this.player;
            const track: CueDisc.Track = this.currentTrack; // loadingTrack vide si manual seeking

            // On en profite pour renseigner la durée de la vidéo maintenant qu'on la connait
            const file = track.file;
            if (!file.duration) {
                file.duration = player.getDuration();
            }
            // TODO : on pourrait stocker cette information sur le serveur

            // Incrémentation du nombre de lectures de la piste courante
            track.played = track.played ? track.played + 1 : 1;

            const disc = file.disc;
            const nonNullTrackTitle = this.nonNullTrackTitle(track);
            document.title = nonNullTrackTitle + ' - CueTube'; // Youtube affiche : disc.title + " - m3u-YouTube"

            $('.background-overlay').css('background-image', `url(${track.file.background})`);

            // Notif
            notify(nonNullTrackTitle, {
                tag: 'onTrackStarted',
                body: disc.title,
                icon: track.file.icon
            });

            // Historique
            this.history.push({
                discId: disc.discId,
                discIndex: this.indexOf(track.disc),
                fileIndex: track.file.index,
                trackIndex: track.index,
                date: new Date()
            });

            this.loadingDiscIndex = null;
            this.loadingFileIndex = null;
            this.trackIsLoading = false;

            if (this.pauseAfterVideoIsLoaded) {
                this.pauseAfterVideoIsLoaded = false;
                player.pauseVideo();
            } else {
                this.trackPlaying.emit();
            }
        });

        this.trackPlaying.subscribe(() => {
            const track = this.currentTrack;
            const file = track.file;

            // Pour les vidéos à une seule piste on ne connaissait pas la durée de la vidéo avant
            // const slider = document.getElementById("player-controls-form").trackPosition;
            const slider = this.slider;
            if (slider && (!slider.max)) {
                console.log('Pour les vidéos à une seule piste on ne connaissait pas la durée de la vidéo avant');
                slider.max = file.duration;
            }
            this.fileSlider.max = file.duration;

            this.isPlaying = true;
            this.changeVideoIHM(); // au cas ou on a déplacé le curseur
        });

        this.videoPlaying.subscribe(() => {
            console.log('on video playing');
            this.videoPlayingAfterPlayerReady = true;

            // On vient en fait de démarrer une nouvelle piste ?
            if (this.trackIsLoading) {
                return this.trackStarted.emit();
            } else {
                return this.trackPlaying.emit();
            }
        });

        this.videoEnded.subscribe(() => {
            console.log('on video ended"');
            this.next();
        });

        this.videoManualSeeked.subscribe(() => {
            // on cherche la piste courant uniquement pour une vidéo multipiste
            if (this.currentTrack.disc.tracks.length > 1) {
                this.checkCurrentTrack();
            }
        });

        /** On vient de lancer une vidéo retirée de YouTube */
        this.unstartedVideo.subscribe(() => {
            console.log('on unstarted video', this.videoPlayingAfterPlayerReady);
            if (this.videoPlayingAfterPlayerReady) {
                // On démarre un chrono de 2 seconde pour détecter si la vidéo a été supprimée
                if (!this.deletedVideoTimeout) {
                    console.log(`La vidéo n'a pas encore démarré. On attend ${DELETED_VIDEO_TIMEOUT}`
                        + ` secondes avant de la déclarer comme supprimée de YouTube...`);
                    const thisComponent = this;
                    this.deletedVideoTimeout = window.setTimeout(function () {
                        console.error(`La vidéo n'a toujours pas démarrée depuis ${DELETED_VIDEO_TIMEOUT} secondes. On la déclare supprimée.`);
                        thisComponent.deletedVideo.emit();
                    }, DELETED_VIDEO_TIMEOUT * 1000);
                }
            }
        });

        /** On vient de lancer une vidéo retirée de YouTube */
        this.deletedVideo.subscribe(() => {
            if (!this.currentTrack) {
                return;
            }

            const file = this.currentTrack.file;
            console.error(`La vidéo ${file.videoId} du disque "${file.disc.title}" n'existe plus sur YouTube.`
                + ` On la désactive et on passe à la suivante...`);
            file.disabledByYouTube = true;
            this.next();
        });

        // FIXME Contournement pour : Perte du history.state suite à plusieurs aller-retour #171
        HistoryUtils.getState = () => {
            return history.state || this.getStateFromLocation(document.location);
        };

        this.locationSubscription = this.location.subscribe(() => {
            const state = HistoryUtils.getState();
            if (state) {
                console.log('state', state);
                if ('currentCollectionNames' in state) {
                    this.setCurrentCollectionNames(state.currentCollectionNames);
                }
            }
        });

        // Attente de notif entre les onglets de l'appli
        this.prefs.discSaved.subscribe(discId => {
            console.log(`Le disque ${discId} a été modifié => on le recharge...`);
            this.reloadDisc(discId);
        });

        this.currentTrackSubject.subscribe(currentTrack => {
            if (currentTrack) {
                this.baseAndCurrentTrackAlreadyEloMatched = this.tracksAlreadyMatchedBased(currentTrack);
                console.log('this.baseAndCurrentTrackAlreadyEloMatched', this.baseAndCurrentTrackAlreadyEloMatched);

                if (this.previousTrack) {
                    this.previousAndCurrentTrackAlreadyEloMatched = this.tracksAlreadyMatched(this.previousTrack, currentTrack);
                }
            }
        });

    }

    protected nonNullTrackTitle(track: Track) {
        return track.title ?? `Track ${track.number}`;
    }

    enrichWindow(window: Window) {
        const component = this;
        window['$scope'] = component;

        // Avant fermeture de la page
        window.onbeforeunload = function () {
            console.log('Sauvegarde avant fermeture...');
            component.save();
        };

        // Raccourcis clavier. Ne pas utiliser onkeypress (#159).
        window.onkeydown = function (event) {
            const code = event.code;
            switch (code) {
                case 'Space':
                    component.playPause();
                    event.stopPropagation();
                    event.preventDefault();
                    break;
                case 'ArrowUp':
                    component.previous();
                    break;
                case 'ArrowDown':
                    component.next();
                    break;
                case 'ArrowLeft':
                    // ...
                    break;
                case 'ArrowRight':
                    // ...
                    break;
                default:
                    return;
            }
            event.stopPropagation();
            event.preventDefault();
        };

        window['toggleDiscList'] = function (discListElement: HTMLElement) {
            $(discListElement).toggle();
        };

        // Fermeture de la tracklist ouverte si click ailleurs
        window.document.addEventListener('click', function () {
            const lastToggled = component.lastToggledTracklist;
            if (lastToggled != null) {
                $(lastToggled).hide();
            }
        });

    }

    async init(): Promise<any> {

        const collectionParam = this.getCollectionParam();

        // Collections
        await this.loadCollectionNames();

        await this.eloLogService.load();

        /** @deprecated TODO à remplacer par discsById */
        this.discs = []; // au cas où personne ne l'initialise

        // Tracklist togglée
        this.lastToggledTracklist = null;

        // Liste des disque en paramètre ?
        if (this.discsParam) {
            this.discIds = this.discsParam.split(',');
            return this.loadDiscs(this.discIds);
        }

        if (collectionParam) {
            const requestedCollectionNames = collectionParam.split(',');
            return this.loadDiscsFromCollections(requestedCollectionNames);
        }

        // Récup de l'état de la lecture précédente
        const current = this.prefs.getCurrentPlayerState();
        if (current) {
            if (current.collectionNames) {
                console.log('On reprend la lecture des collections ' + current.collectionNames.join(', '));
                return this.loadDiscsFromCollections(current.collectionNames);
            }
        }

        return this.loadDiscsFromCollections([DEFAULT_COLLECTION]);

        // discIds = [
        //   "Dg0IjOzopYU",
        //   "RRtlWfi6jiM",
        //   "TGXwvLupP5A",
        //   "WGmHaMRAXuI",
        //   "_VlTKjkDdbs",
        //   //"8OS4A2a-Fxg", // sushi
        //   //"zvHQELG1QHE" // démons et manants
        // ];
    }

    async loadCollectionNames(): Promise<void> {
        let collectionNames = this.collectionService.getCollections().map(collection => collection.name);
        collectionNames = collectionNames
            .filter(collectionName => collectionNames && collectionName.toLowerCase() !== DEFAULT_COLLECTION.toLowerCase());

        try {
            collectionNames.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase())); // tri alphabétique
            this.collectionNames = collectionNames;
            console.log('Noms des collections chargés', collectionNames);
            return;
        } catch (e) {
            console.error(e);
            alert('Erreur lors du chargement de la liste des collections :' + e);
            throw e;
        }
    }

    async loadDiscsFromCollections(requestedCollectionNames: string[]): Promise<CueDisc[]> {

        const knownCollectionNames = this.collectionNames;

        const collectionNames = [];
        const unknownCollectionNames = [];
        requestedCollectionNames.forEach(collectionName => {
            if (collectionName === DEFAULT_COLLECTION) {
                // Collection par défaut
            } else if (knownCollectionNames.includes(collectionName) && !collectionNames.includes(collectionName)) {
                collectionNames.push(collectionName);
            } else {
                unknownCollectionNames.push(collectionName);
            }
        });
        if (unknownCollectionNames.length) {
            alert('Les collections suivantes n\'ont pas été trouvées : ' + unknownCollectionNames.join(', '));
        }
        this.currentCollectionNames = collectionNames;

        const promises = [];
        this.discIdsByCollection = {};
        collectionNames.forEach(collectionName => {

            promises.push((async () => {
                const discIds = this.discIdsByCollection[collectionName];
                if (discIds) {
                    return discIds;
                }

                try {
                    return this.getCollectionDiscIds(collectionName);
                } catch (e) {
                    // alert("Impossible d'ouvrir la collection : " + collectionParam + " : " + err);
                    try {
                        const collection = await this.collectionService.getOrCreateCollection(collectionName);
                        this.addCollection(collectionName);
                        console.log('Collection "' + collectionName + '" créée');
                        return collection.discIds;
                    } catch (e) {
                        alert('Erreur lors de la création de cette collection');
                        history.back();
                    }
                }
            })());

        });

        return Promise.all(promises.map(p => p.catch((e: Error) => e)))
            .then(collections => {
                // Liste des disques pour chaque collection
                collectionNames.forEach((collectionName, i) => {
                    this.discIdsByCollection[collectionName] = collections[i];
                });
                return this.loadDiscsFromCurrentCollections();
            })
            .catch(e => {
                console.error('Erreur après le chargement des collections ' + requestedCollectionNames.join(', '), e);
                return [];
            });

    }

    /**
     * Par défaut on se place toujours dans une collection pour éviter de perdre toutes ses données
     */
    getCollectionParam(): string | null {
        const param = getParameterByName('collection', document.location.search);
        if (!param) {
            return null;
        }
        return decodeURIComponent(param);
    }

    toggleRepeatMode() {
        if (!this.repeatMode) {
            this.repeatMode = 'disc';
        } else if (this.repeatMode === 'disc') {
            this.repeatMode = 'track';
        } else {
            this.repeatMode = '';
        }
    }

    onYouTubeIframeAPIReady() {

        console.log('YouTube initialisé');

        hideLoader();

        // Si chargement
        const current = this.prefs.getCurrentPlayerState();
        if (current) {
            const disc: CueDisc = _.find(this.discs, (discI) => discI && discI.id === current.discId);

            if (!disc) {
                console.warn(`Disque anciennement joué d'id ${current.discId} non retrouvé. On lance un disque aléatoirement`);
                this.repeatMode = null;
                this.next(); // FIXME que faire si aucun disque n'est trouvé ?
                return;
            } else {
                console.log('Chargement de la précédente lecture...', current);

                const legacy = current.videoId === undefined && disc.legacyPlayerFiles;
                const track = legacy ? legacy[current.fileIndex]?.[current.trackIndex]
                    : disc.files[current.fileIndex]?.tracks[current.trackIndex];
                if (!track?.file.videoId || track.enabled === false ||
                    (current.videoId !== undefined && current.videoId !== track.file.videoId)) {
                    return;
                }

                // Une position périmée ne doit pas faire choisir une autre piste à loadTrack.
                const end = track.endSeconds;
                // Le curseur HTML a aussi pu enregistrer le nombre de secondes sous forme de texte.
                const savedTime: unknown = current.time;
                const time = typeof savedTime === 'string' && savedTime.trim() ? Number(savedTime) : savedTime;
                const inTrack = typeof time === 'number' && Number.isFinite(time)
                    && time >= track.startSeconds && (end == null || time < end);
                this.loadTrack(track, true, inTrack ? time : undefined);

                return;
            }
        }

        // Premier lancement ...
        if ((!this.discs || !this.discs.length)) {
            // ... de l'application
            if (!this.getCollectionParam()) {
                alert('Bienvenue sur CueTube mec ! Pour lancer du gros son ajoute un album avec le bouton en haut à droite. Enjoy !');
            } else {
                alert('Cette collection est vide pour le moment. Ajoute un disque et fais péter les watts.');
            }
            return;
        }

        this.next();
    }


    initYT() {
        if (!this.isInitYT) {
            // TODO : éviter l'erreur : Uncaught ReferenceError: ytcfg is not defined
            console.log('Initialisation de YouTube');


            // 3. This function creates an <iframe> (and YouTube player)
            //    after the API code downloads.
            // Appelé automatiquement par l'IFRAME YouTube
            const component = this;
            (<any>window).onYouTubeIframeAPIReady = function () {
                component.onYouTubeIframeAPIReady();
            };

            // 2. This code loads the IFrame Player API code asynchronously.
            const tag = document.createElement('script');

            tag.src = 'https://www.youtube.com/iframe_api';
            const firstScriptTag = document.getElementsByTagName('script')[0];
            firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

            this.isInitYT = true;
        }
    }

    /**
     * @param track piste à charger TODO devrait être remplacé par file pour éviter des désynchro
     * @param automatic true si l'utilisateur a directement cliqué sur cette piste
     * @param time temps sur lequel se positionner
     */
    loadTrack(track: CueDisc.Track, automatic: boolean, time?: number) {

        if (!track?.file.videoId) {
            return;
        }
        clearTimeout(this.checkCurrentTimeTimeout); // suppression de tous les timers

        const file = track.file;
        const disc = file.disc;
        const multiTrack = (track.playbackTracks ?? file.tracks).length > 1;

        if (time < track.startSeconds || time > track.endSeconds) {
            console.error(`Impossible de charger la piste #${track.index} du disque ${disc.title} à t=${time} car`
                + ` début=${track.startSeconds} et fin =${track.endSeconds}.`, track);
            track = file.getTrackAt(time, track);
            console.log(`On charge la piste #${track.index} à la place`);
        }

        // On active automatiquement cette piste et ce disque
        if (!automatic) {
            disc.enabledByUser = true;
            track.enabledByUser = true;
        }

        // On tente également de réactiver la vidéo pour voir si elle est de nouveau dispo sur YouTube
        file.disabledByYouTube = false;

        // Suppression dans la liste des suivants auto
        if (this.shuffle) {
            const nextTracks = disc.nextTracks;
            const i = nextTracks.indexOf(track.number);
            if (i !== -1) {
                nextTracks.splice(i, 1);
            }
        }

        this.showOnlyPlaylist(this.indexOf(disc));

        const start = getYouTubeStartSeconds(track, time); // YouTube n'accèpte que des entiers
        const end = multiTrack && track.endSeconds ? Math.floor(track.endSeconds) : undefined; // YouTube n'accèpte que des entiers
        if (start || end) {
            console.log(`Piste ${track.number} du disque ${disc.id} (de ${start}s à ${end}s) : ${track.title}`);
        }

        this.previousTrack = this.currentTrack;
        this.currentTrack = track;
        this.currentTrackSubject.next(track);
        this.trackIsLoading = true;
        if (!this.player) {
            const component = this;
            // On peut récupérer cette variable a posteriori avec : YT.get("player")
            const aspect = 16 / 9;
            const height = 180;
            this.player = new YT.Player('player', {
                height: height,
                width: height * aspect,
                videoId: track.file.videoId,
                playerVars: { // https://developers.google.com/youtube/player_parameters?hl=fr
                    autoplay: 1,
                    start: start,
                    end: end
                },
                events: {
                    // 4. The API will call this function when the video player is ready.
                    onReady: component.onPlayerReady.bind(component), // https://stackoverflow.com/a/38245500/1655155
                    onStateChange: component.onPlayerStateChange.bind(component) // https://stackoverflow.com/a/38245500/1655155
                }
            });
        } else {

            const player = this.player;

            // TODO Ne pas recharger si on ne change pas de vidéo (videoId)
            if (this.previousTrack === this.currentTrack || player && player.getVideoUrl
                && getParameterByName('v', player.getVideoUrl()) === track.file.videoId) {
                this.seekToTrack(track);
            } else {
                if (!this.isPlaying && automatic) {
                    this.pauseAfterVideoIsLoaded = true;
                }
                // FIXME : graphiquement on ne voit plus les bornes start et end
                player.loadVideoById({
                    videoId: track.file.videoId,
                    startSeconds: start,
                    endSeconds: end,
                    // suite : KO Angular4
                    // playerVars: { // https://developers.google.com/youtube/player_parameters?hl=fr
                    //   autoplay: 1,
                    //   start: start,
                    //   end: end
                    // }
                });
            }
        }
    }

    /**
     * Charge une piste de la vidéo (file) déjà en cours de lecture
     * @param track piste à charger
     */
    seekToTrack(track = this.currentTrack) {
        this.trackIsLoading = true;
        const start = getYouTubeStartSeconds(track); // YouTube n'accèpte que des entiers
        this.seekTo(start ? start : 0); // start undefined quand video non multitrack
    }

    seekTo(time: number) {
        if (isNaN(time)) {
            return false;
        }
        if (this.checkCurrentTimeTimeout) {
            clearTimeout(this.checkCurrentTimeTimeout);
        }
        // console.log("TODO : seekTo("+time+")");
        this.player.seekTo(time, true);
        this.slider.value = time;
        this.fileSlider.value = time;
    }

    /**
     * Prochaine piste (si disponible, sinon aucune action mais aucune erreur)
     */
    next() {
        const discs = this.discs;
        let track = this.currentTrack;
        let disc = track && track.disc;

        const possibleDiscs: CueDisc[] = [];
        // Répétition du disque ? (uniquement si disque existant)
        if (!this.repeatMode || !disc) {
            for (let i = 0; i < discs.length; ++i) {
                const nextDisc = discs[i];
                if (nextDisc && nextDisc.enabled && nextDisc.playable) {
                    possibleDiscs.push(nextDisc);
                }
            }
        } else if (disc.playable) {
            possibleDiscs.push(disc);
        }

        // Aucun disque jouable ?
        if (!possibleDiscs.length) {
            console.warn('Aucun disque activé (ou sans piste activées)');
            return;
        }

        const discIndex = possibleDiscs.indexOf(disc);

        // Répétition de la piste ?
        if (this.repeatMode === 'track') {
            if (track?.enabled === false) {
                return;
            }
            console.log('On répète la même piste comme demandé');
        } else if (this.shuffle) {
            disc = weightedRandom(possibleDiscs, (discI: CueDisc) => discI.tracks.length);
            track = disc.nextTrack(this.shuffle, this.currentTrack); // FIXME : arrêter la lecture si plus aucune piste
        } else {

            // Parcourir au plus la fin du disque courant puis le prochain disque jouable.
            const nextDisc = possibleDiscs[(discIndex + 1) % possibleDiscs.length];
            track = (discIndex >= 0 && disc.nextTrack(false, track)) || nextDisc.nextTrack(false);
        }

        // loadTrack sorti de apply pour éviter l'erreur "$apply already in progress"
        if (track) {
            this.loadTrack(track, true);
        } else {
            alert('Aucun disque à lire !');
        }
    }

    previous() {

        const previousEntry = this.history.length >= 2 && this.history[this.history.length - 2];
        if (!previousEntry) {
            return;
        }

        const disc = this.discs[previousEntry.discIndex];
        const track = disc?.files[previousEntry.fileIndex]?.tracks[previousEntry.trackIndex];
        if (!track?.file.videoId) {
            // La lecture ne change pas. Retirer uniquement la référence périmée.
            this.history.splice(this.history.length - 2, 1);
            return;
        }
        this.history.pop();
        this.loadTrack(track, true);
        this.history.pop(); // suppression du previous (ajouté par loadTrack)
    }

    showOnlyPlaylist(discIndex: number) {
        const discs = $('#playlist .disc');
        discs.each(function () {
            const list = $('.disc-list', this);
            if (Number(this.dataset.index) === discIndex) {
                list.show();
            } else {
                list.hide();
            }
        });
    }

    getVideoUrlFromId(id: string) {
        return 'https://www.youtube.com/watch?v=' + id;
    }

    /** @return Promise https://developers.google.com/youtube/v3/docs/videos#resource */
    getVideoSnippet(videoId: string, cb: (err: Error, videoSnippet?) => any) {
        // TODO comment recréer une Promise par dessus le promise de getVideo .
        this.youTubeService.getVideo(videoId, environment.googleApiKey).then(video => {
            cb(null, video.snippet);
        }).catch(err => {
            cb(err);
        });
    }

    checkCurrentTrack() {
        const track = this.currentTrack.file.getTrackAt(this.player.getCurrentTime(), this.currentTrack);
        if (track && track !== this.currentTrack) {
            console.log(`On est passé à la piste #${track.number} ${track.title}`);
            this.currentTrack = track;
            this.currentTrackSubject.next(track);
            this.videoStarted.emit();
        }
    }

    /**
     * Déclenché à chaque mise à jour de la position
     */
    changeVideoIHM() {
        const track = this.currentTrack;

        // Slider
        // const form = document.getElementById("player-controls-form");
        // const slider = form.trackPosition;
        const slider = this.slider;
        slider.min = track.startSeconds;
        slider.max = track.endSeconds;
        this.fileSlider.max = track.file.duration;

        this.checkCurrentTime();
    }

    playPause() {
        const player = this.player;
        if (!player) {
            return;
        }
        const state = player.getPlayerState();
        if (state === YT.PlayerState.PLAYING) {
            this.pause();
        } else {
            this.play();
        }
    }

    play() {
        const player = this.player;
        if (!player) {
            return;
        }
        hideLoader();
        player.playVideo();
        this.isPlaying = true;
    }

    pause() {
        const player = this.player;
        if (!player) {
            return;
        }
        player.pauseVideo();
        this.isPlaying = false;
    }

    /** https://developers.google.com/youtube/v3/docs/playlistItems/list */
    // TODO : convertir en promise
    getPlaylistItems(playlistId: string, cb: (err: Error, data?: GoogleApiYouTubePlaylistItemResource[]) => any) {
        this.youTubeService.getPlaylistItems(playlistId).then(data => {
            cb(null, data);
        }).catch(err => {
            cb(err);
        });
    }

    createDisc(disc: CueDisc) {
        console.log('Disque créé');

        const existingDiscIndex = this.indexOf(disc);
        if (existingDiscIndex !== -1) {
            if (!confirm('Ce disque est déjà dans le lecteur. Voulez-vous le remplacer ?')) {
                console.log('Création du disque annulée');
                return;
            }
            this.discs[existingDiscIndex] = disc;
        } else {
            this.discs.push(disc);
        }

        // On ajoute également le disque à la collection courante
        const collectionNames = this.getCurrentCollectionNames();
        collectionNames.forEach(collectionName => {

            // uniquement si non existant
            const discIds = this.discIdsByCollection[collectionName];
            if (discIds.indexOf(disc.id) === -1) {

                if (collectionNames.length > 1 && !confirm(`On ajoute cette vidéo à la collection ${collectionName} ?`)) {
                    return;
                }

                console.log('Ajout du disque dans la collection ' + collectionName);
                discIds.push(disc.id);
                this.collectionService.saveCollectionDiscIds(collectionName, discIds).then(() => {
                    console.log('Disque ajouté avec succès dans la collection ' + collectionName);
                }, () => {
                    alert('Erreur lors de l\'ajout du disque dans la collection ' + collectionName);
                });
            }

        });

        // On affiche l'id du disque pour que l'utilisateur puisse l'ajouter dans sa playlist (URL)
        if (existingDiscIndex === -1 && this.cuetubeConf.debug) {
            prompt('Disque créé avec l\'id suivant', disc.id);
        }
    }

    createNewDiscFromPlaylist(playlistIdOrUrl: string, url: string, cb: (error: string) => any) {
        const playlistId = getIdOrUrl(playlistIdOrUrl, 'Id ou URL de la playlist YouTube', 'list');
        if (!playlistId) {
            return cb('Aucun id de playlist');
        }

        this.getPlaylistItems(playlistId, (err, playlistItems) => {
            if (err) {
                return cb('Erreur createNewDiscFromPlaylist : ' + err.message);
            }

            const disc = ytparser.newDiscFromPlaylistItems(playlistItems, prompt('Nom du disque', playlistItems[0].snippet.title));
            disc.src = url;
            this.importDisc(disc, cb);
        });
    }

    // TODO : cb => Promise
    createNewDiscFromVideoId(videoId: string, srcUrl: string, cb) {
        if (!videoId) {
            return cb(new Error(`ID de la vidéo YouTube non reconnue dans l'URL ${srcUrl}`));
        }
        cb = cb || function () {
        };

        this.getVideoSnippet(videoId, (err, snippet) => {
            if (err) {
                return cb(err);
            }

            const videoUrl = this.getVideoUrlFromId(videoId);
            try {
                const disc = ytparser.newDiscFromVideoSnippet(snippet, videoUrl);
                disc.src = srcUrl;
                this.importDisc(disc, cb);
            } catch (e) {
                if (e.name === 'youtube.notracklist') {
                    const disc = e.disc;
                    this.localPersistence.setItem('discToCreate', disc);
                    alert('La description de la vidéo ne contient aucune tracklist, on va commencer la création du disque...');
                    openInNewTab(`edit-cue?id=${encodeURIComponent(videoId)}`);
                } else {
                    if (confirm(`Erreur lors de la création du disque : ${e.message}. On crée quand même la playlist ?`)) {
                        openInNewTab(`edit-cue?id=${videoId}`);
                    }
                }
            }
        });

    }

    importDisc(disc: CueDisc, cb) {
        enrichDisc(disc, this);

        console.log('Création du disc...', disc);
        // TODO : pouvoir passer le disc en JSON -> problème de circular ref
        this.saveDisc(disc).then(() => {
            this.createDisc(disc);
            if (cb) {
                cb(null, disc);
            }
        }, resKO => {
            alert('Erreur postDisc : ' + resKO.data);
            if (cb) {
                cb(resKO.data);
            }
        });
    }

    /**
     * Création d'un nouveau disque à partir d'une vidéo ou d'une playlist YouTube
     * @param url URL de la vidéo/playlist, si vide alors, on demande à l'utilisateur
     */
    async createNewDiscFromVideoOrPlaylist(url?: string) {

        url = url || prompt('URL de la vidéo/playlist YouTube');
        const cb = (err: string) => {
            console.log('this.$apply(); createNewDiscFromVideoOrPlaylist');
            if (err) {
                console.error(err);
                alert(err);
            }
        };
        if (!url) {
            return;
        }
        const playlistId = getParameterByName('list', url);
        const videoId = this.getVideoIdFromUrl(url);
        const ctrl = this;

        // Si la cue n'est pas connue de CueTube/cues
        function fallback() {
            if (playlistId) {
                return ctrl.createNewDiscFromPlaylist(playlistId, url, cb);
            } else {
                return ctrl.createNewDiscFromVideoId(videoId, url, cb);
            }
        }

        // Vidéo déjà connue sur CueTube/cues ?
        if (playlistId || videoId) {
            const id = playlistId || videoId;
            console.log(`Récupération du disque ${id}...`);

            let disc: CueDisc;
            try {
                disc = discToCueDisc(this.discService.getDisc(id));
            } catch (err) {
                console.error('Erreur lors de la récupération locale :', err);

                const cuesRepositoryName = 'youtube-cues';
                console.log(`On recherche si ` + id + ` n'est pas déjà connu de ${cuesRepositoryName}...`);
                return this.getCueService().getCueFromCueTube(id).then(cue => {
                    if (confirm(`La vidéo/playlist existe déjà dans ${cuesRepositoryName}. Veux-tu l'importer ?\nSi tu annules le disque sera récréé à partir de YouTube.`)) {
                        const disc = new CueDisc(cue);
                        if (!disc.src) {
                            disc.src = url;
                        }
                        this.importDisc(disc, cb);
                        console.log('this.$apply(); createNewDiscFromVideoOrPlaylist3');
                    } else {
                        fallback();
                    }
                }).catch(err2 => {
                    console.error('Erreur lors de la récupération dans CueTube : ' + err2);
                    fallback();
                });
            }

            const msg = 'La vidéo/playlist existe déjà localement. L\'importer ?\nSi vous annulez le disque sera récréé à partir de YouTube.';
            if (confirm(msg)) {
                disc.src = url;
                // Import du disque (sans sauvegarde avec la persistance)
                enrichDisc(disc, this);
                this.createDisc(disc);
                console.log('this.$apply(); createNewDiscFromVideoOrPlaylist2');
            } else {
                fallback();
            }

            // Lecture auto
            if (this.cuetubeConf.addDisc.autoplay) {
                disc.play();
            }

        } else {
            fallback();
        }
    }

    getVideoIdFromUrl(urlString: string): string | undefined {
        if (urlString.match(/:\/\//)) { // URL ?
            const url = new URL(urlString);
            if (url.hostname === 'youtu.be') {
                // Exemple : https://youtu.be/PcXlmQ-52n4?si=IMngg3XUroRED9Ha
                return url.pathname.substring(1);
            } else {
                return url.searchParams.get('v');
            }
        } else {
            return undefined;
        }
    }

    /**
     * Création d'une nouvelle collection vide
     * @param name nom de la collection, si vide alors on demande à l'utilisateur
     */
    createCollection(name?: string) {
        name = name || prompt('Nom de la collection à créer');
        if (name) {
            name = name.trim();
            if (this.collectionNames.indexOf(name) !== -1) {
                alert('Cette collection existe déjà mec !');
                return;
            }
            const collection = new Collection(name);
            this.collectionService.setCollections([...this.collectionService.getCollections(), collection]);
            this.collectionService.save().then(() => {
                this.addCollection(collection.name);
                this.activateOnlyCollection(name);
            });
        }
    }

    addCollection(collectionName: string): void {
        const collectionNames = this.collectionNames ? [...this.collectionNames] : [];
        collectionNames.push(collectionName);
        collectionNames.sort();
        this.collectionNames = collectionNames;
    }

    /**
     * Sauvegarde l'état actuel dans le localStorage
     */
    save() {
        this.prefs.saveAllPlayer(this);
    }

    onPlayerReady() {
        console.log('Lecteur YouTube prêt. Veuillez démarrer la lecture manuellement');
        // Il ne semble pas possible de lire automatiquement une vidéo sans interaction utilisateur
        // cf. https://stackoverflow.com/questions/7281765/how-to-embed-an-autoplaying-youtube-video-in-an-iframe
        // Autre piste : https://medium.com/@mihauco/youtube-iframe-api-without-youtube-iframe-api-f0ac5fcf7c74
        this.videoPlayingAfterPlayerReady = false;
    }

    // 5. The API calls this function when the player's state changes.
    //    The function indicates that when playing a video (state=1),
    // liste des codes : http://stackoverflow.com/a/8204143/1655155
    /**
     * -1 (unstarted)
     * 0  YT.PlayerState.ENDED
     * 1  YT.PlayerState.PLAYING
     * 2  YT.PlayerState.PAUSED
     * 3  YT.PlayerState.BUFFERING
     * 5  YT.PlayerState.CUED
     */
    onPlayerStateChange(event: YT.OnStateChangeEvent) {
        // const player = event.target;
        const state = event.data;

        if (this.lastPlayerStates.length >= 10) {
            this.lastPlayerStates.shift();
        }
        const lastState = this.lastPlayerStates.length ? this.lastPlayerStates[this.lastPlayerStates.length - 1] : undefined;
        this.lastPlayerStates.push(state);

        console.log('%c player state : ' + state + (YT_STATES[state] ? ':' + YT_STATES[state] : ''),
            `background: no-repeat left center url(https://youtube.com/favicon.ico); background-size: 16px; padding-left: 20px;`);

        // N'importe quel évènement après un chrono de deleted video => la supprimée n'est pas supprimée
        if (this.deletedVideoTimeout) {
            window.clearTimeout(this.deletedVideoTimeout);
            delete this.deletedVideoTimeout;
        }

        // Fin de la vidéo
        // On vérifie lastPlayedVideoIndex car cet évènement est souvent appelé deux fois
        // Détail des évènements : 2, 0 => next, -1, 0, -1, 3
        // Quand l'utilisateur scroll après la fin de la cue courante => YT.PlayerState.PAUSED
        if (state === YT.PlayerState.ENDED && (!this.trackIsLoading ||
            this.previousTrack.disc.id !== this.currentTrack.disc.id &&
            this.previousTrack.file.index !== this.currentTrack.file.index &&
            this.previousTrack.index !== this.currentTrack.index)) {
            // est-ce que la vidéo était en lecture actuellement ?
            if (lastState === YT.PlayerState.PLAYING) {
                this.videoEnded.emit();
            } else {
                console.log('La vidéo ne s\'est pas vraiment arrêtée');
            }
        } else if (state === YT.PlayerState.PLAYING) {
            this.isPlaying = true;
            this.videoPlaying.emit();
        } else if (state === YT.PlayerState.PAUSED) {
            this.isPlaying = false;
        }

        // Détection d'une série de 3 évènements
        if (this.lastPlayerStates.length >= 3) {
            const states = new Array(3);
            for (let i = 0; i < 3; ++i) {
                states[i] = this.lastPlayerStates[this.lastPlayerStates.length - (3 - i)];
            }

            if (states[0] === YT.PlayerState.PAUSED &&
                states[1] === YT.PlayerState.BUFFERING &&
                states[2] === YT.PlayerState.PLAYING) {
                this.videoManualSeeked.emit();
            }

            if (states[0] === -1 &&
                states[1] === YT.PlayerState.BUFFERING &&
                states[2] === -1) {
                this.unstartedVideo.emit();
            }
        } else if (state === -1) {
            this.unstartedVideo.emit();
        }
    }

    removeDisc(disc: CueDisc) {
        const collectionParam = this.getCollectionParam() || DEFAULT_COLLECTION;
        const collectionNames = collectionParam.split(',');
        const promises = [];
        let removeConfirmed = true;
        collectionNames.forEach(collectionName => {

            if (collectionNames.length > 1 && !confirm(`Supprimer le disque ${disc.title} de la collection ${collectionName} ?`)) {
                removeConfirmed = false;
                return false;
            }

            promises.push(Promise.resolve(collectionParam)
                .then(collectionParamI => {
                    const discIdsI = this.discIdsByCollection[collectionParamI];
                    if (discIdsI) {
                        return discIdsI;
                    } else {
                        return this.getCollectionDiscIds(collectionName);
                    }
                })
                .then(discIdsI => {
                    const index = discIdsI.indexOf(disc.id);
                    if (index === -1) {
                        return discIdsI;
                    }

                    discIdsI.splice(index, 1);
                    return this.collectionService.saveCollectionDiscIds(collectionName, discIdsI);
                })
                .then(discIds => {
                    this.discIdsByCollection[collectionName] = discIds;
                    console.log(`Disques sauvegardés pour la collection ${collectionName}`, discIds);
                    return discIds;
                })
            );
        });

        // Attente des promises
        Promise.all(promises).then(() => {
            if (removeConfirmed) {
                const index = this.discs.indexOf(disc);
                if (index === -1) {
                    return;
                }

                // Suppression dans les disques actuellement affichés
                this.discs.splice(index, 1);
            }
        });
    }

    toggleCollection(collectionName: string) {
        // Coché ?
        const index = this.currentCollectionNames.indexOf(collectionName);
        const checked = index === -1;
        const currentCollectionNames = [...this.currentCollectionNames];
        if (checked) {
            currentCollectionNames.push(collectionName);
        } else {
            currentCollectionNames.splice(index, 1);
        }
        return this.setCurrentCollectionNames(currentCollectionNames);
    }

    activateOnlyDefaultCollection(): Promise<CueDisc[]> {
        return this.setCurrentCollectionNames([]);
    }

    activateOnlyCollection(collectionName: string): Promise<CueDisc[]> {
        return this.setCurrentCollectionNames([collectionName]);
    }

    setCurrentCollectionNames(currentCollectionNames: string[]): Promise<CueDisc[]> {
        showLoader();
        this.currentCollectionNames = currentCollectionNames;
        return this.loadDiscsFromCurrentCollections();
    }

    async removeCollection(collectionName: string): Promise<boolean> {

        await this.collectionService.deleteCollection(collectionName);

        this.collectionNames = this.collectionNames.filter(collectionNameI => collectionNameI !== collectionName);
        console.log(`Collection "${collectionName}" supprimée avec succès`);
        this.snackBar.open(`Collection "${collectionName}" supprimée`, undefined, {
            duration: 2000,
            verticalPosition: 'top'
        });

        return true;
    }

    // TODO : comment déclarer des services avec Angular ?
    getCueService() {
        if (!this.cueService) {
            this.cueService = new CueService(this.http);
        }
        return this.cueService;
    }

    async getDiscsIds(collectionName): Promise<string[]> {

        // Recherche d'abord dans la mémoire
        let discIds = this.discIdsByCollection[collectionName];
        if (discIds) {
            return discIds;
        }

        // Recherche dans la persistance
        try {
            discIds = await this.getCollectionDiscIds(collectionName);
            return this.discIdsByCollection[collectionName] = discIds; // mémoire
        } catch (err) {
            alert('Impossible d\'ouvrir la collection : ' + collectionName + ' : ' + err);
            return [];
        }
    }

    async loadDiscs(discIdsToLoad: string[]): Promise<CueDisc[]> {

        console.log('Chargement des disques :', discIdsToLoad);
        showLoader();

        this.discs = [];
        const discLoaders = discIdsToLoad.map(discId => this.loadDisc(discId));

        try {
            const loadedAndUndefinedDiscs = await Promise.all(discLoaders.map(p => p.catch(e => {
                console.error('Erreur lors du chargement du disque', e);
                return undefined;
            })));
            const loadedDiscs = loadedAndUndefinedDiscs.filter(disc => disc);
            console.log('Disques chargés :', loadedDiscs);
            this.discs = loadedDiscs;
            if (!this.isInitYT) {
                this.initYT(); // Aucun disque n'est présent ? On charge quand même YouTube pour plus tard
            } else {
                hideLoader();
            }
            return loadedDiscs;
        } catch (e_1) {
            console.error('Erreur après le chargement des disques', e_1);
            return [];
        }

    }

    async loadDisc(discId: string): Promise<CueDisc> {

        console.log(`Chargement du disque ${discId}`);

        // Recherche d'abord dans la mémoire
        const disc = await this.findDiscPersisted(discId);
        if (disc) {
            enrichDisc(disc, this);

            // Reprise des paramètres sauvegardés
            this.prefs.restoreDisc(disc);

            // Ajout dans le player
            this.addDisc(disc);
            return disc;
        }
    }

    /**
     *
     * @param disc
     * @return {number} l'index dans player.discs où le disque a été inséré (ajout ou remplacement)
     */
    addDisc(disc: CueDisc): number {
        const discIndex = this.indexOf(disc);
        if (discIndex !== -1) {
            this.discs[discIndex] = disc;
        } else {
            this.discs.push(disc);
            return this.discs.length - 1;
        }
    }

    reloadDisc(discId: string): Promise<CueDisc> {
        const disc = this.getDisc(discId);
        if (disc) {
            return this.loadDisc(disc.id);
        } else {
            throw new Error(`Impossible de recharger le disque ${discId} car il n'existe pas/plus`);
        }
    }

    getDisc(discId: string): CueDisc {
        return this.discs.find(disc => disc.id === discId);
    }

    indexOf(disc: CueDisc): number {
        return this.discs
            .map((disc: CueDisc) => disc.id)
            .indexOf(disc.id);
    }

    getCurrentCollectionNames(): string[] {
        return this.currentCollectionNames.length ? this.currentCollectionNames : [DEFAULT_COLLECTION];
    }

    loadDiscsFromCurrentCollections(): Promise<CueDisc[]> {
        showLoader();
        const currentCollectionNames = this.getCurrentCollectionNames();

        // On récupère la liste des disques de toutes les collections actives
        const getDiscsIds = currentCollectionNames
            .map(collectionName => this.getDiscsIds(collectionName));
        return Promise.all(getDiscsIds.map(p => p.catch(e => e)))
            .then(discIdsByIndex => discIdsByIndex.reduce((all: Array<string>, array: Array<string>) => {
                // On concatère les disques sans doublons
                array.forEach(item => {
                    if (all.indexOf(item) === -1) {
                        all.push(item);
                    }
                });
                return all;
            }, []))
            .then(discIds => this.loadDiscs(discIds))
            .catch(e => {
                console.error(e);
                alert('Erreur lors du chargement des disques des collections : ' + e);
                throw e;
            });
    }

    /**
     * Actualise l'IHM à chaque changement de seconde ou sur demande (en l'appelant)
     */
    checkCurrentTime() {

        if (this.checkCurrentTimeTimeout) {
            clearTimeout(this.checkCurrentTimeTimeout);
        }
        // FIXME par moment this.player devient un élément IFRAME au lieu d'un objet
        const time = this.player && this.player.getCurrentTime ? this.player.getCurrentTime() : undefined;
        // console.log(`time=${time}`);

        const component = this;

        function scheduleNextCheckCurrentTime() {
            // on actualise qu'au prochain changement de seconde
            component.nextCheckCurrentTime = (1 - (component.player.getCurrentTime() % 1)) * 1000;
            component.checkCurrentTimeTimeout =
                window.setTimeout(component.checkCurrentTime.bind(component), component.nextCheckCurrentTime); // boucle
        }

        // changement de secondes ?
        if (this.lastCheckedTime === undefined || Math.floor(time) !== Math.floor(this.lastCheckedTime)) {
            this.zone.run(() => {
                this.slider.value = time;
                this.fileSlider.value = time;
                this.lastCheckedTime = time;
                // Changement de piste ?
                if (this.slider.value >= this.slider.max) {
                    this.onTrackEnded();
                }
                scheduleNextCheckCurrentTime();
            });
        } else {
            scheduleNextCheckCurrentTime();
        }
    }

    onTrackEnded() {
        if (this.repeatMode === 'track') {
            this.seekToTrack();
        } else if (this.shuffle) {
            this.next();
        } else {
            this.checkCurrentTrack();
        }
    }


    toggleTracklist(tracklist: HTMLElement, disc: CueDisc) {
        const lastToggledTracklist = this.lastToggledTracklist;
        if (lastToggledTracklist !== null && lastToggledTracklist !== tracklist) {
            $(lastToggledTracklist).hide();
        }

        $(tracklist).toggle();

        if ($(tracklist).is(':visible')) {
            this.discInTracklist = disc;
        } else {
            this.discInTracklist = null;
        }

        this.lastToggledTracklist = tracklist;
    }

    /**
     * L'heure actuelle
     * @param offset décalage en secondes
     * @return exemple "12:48"
     */
    getTime(offset = 0): string {
        const d = new Date();
        if (offset) {
            d.setTime(d.getTime() + offset * 1000);
        }
        return d.toTimeString().substring(0, 5);
    }

    ngOnDestroy(): void {
        this.locationSubscription?.unsubscribe();
    }

    /**
     * Contournement pour : Perte du history.state suite à plusieurs aller-retour #171
     * @param location
     */
    getStateFromLocation(location: Location): State {
        const url = new URL(location.toString());
        const state: State = {};
        if (url.searchParams.get('collection')) {
            state.currentCollectionNames = url.searchParams.get('collection').split(',');
        }
        return state;
    }

    protected async applyTrackFilter(filter: TrackFilter) {
        this.trackFiltersDisabled = true;
        try {
            for (const disc of this.discs) {
                for (const track of disc.tracks) {
                    track.enabledByUser = filter.accepts(track);
                }
            }
        } catch (e) {
            this.error(e);
        } finally {
            this.trackFiltersDisabled = false;
        }

        this.checkIfCurrentTrackIsEnabled();
    }

    protected async toggleCurrentTrackFromFilter(filter: EditableTrackFilter) {
        filter.toggle(this.currentTrack);
    }

    protected addCurrentTrackFilter() {
        const includedTracks: Track[] = [];
        const excludedTracks: Track[] = [];
        for (const disc of this.discs) {
            for (const track of disc.tracks) {
                if (track.enabled !== undefined) {
                    if (track.enabledByUser) {
                        includedTracks.push(track);
                    } else {
                        excludedTracks.push(track);
                    }
                }
            }
        }
        const filter = HashTrackFilter.fromTracks(includedTracks, excludedTracks);
        this.addTrackFilter(filter);
        copyToClipboard(filter.toJson());
    }

    protected async importTrackFilter() {
        const filterJson = prompt(`Copier le JSON du HashTrackFilter`, await pasteFromClipboard(false));
        if (!filterJson) {
            return;
        }

        const filter = HashTrackFilter.fromJson(filterJson);
        this.addTrackFilter(filter);
        await this.applyTrackFilter(filter);
    }

    protected async exportEditableTrackFilters() {
        for (const title in this.trackFilters) {
            const trackFilter = this.trackFilters[title];
            if (isEditableTrackFilter(trackFilter)) {
                await trackFilter.export();
            }
        }
    }

    protected addTrackFilter(filter: TrackFilter) {
        const filterName = prompt(`Nom du filtre`) || `#${Object.keys(this.trackFilters).length + 1}`;
        this.trackFilters[filterName] = filter;
        console.log('Filtre ajouté', filter);
    }

    private checkIfCurrentTrackIsEnabled() {
        if (!this.currentTrack.enabledByUser) {
            this.next();
        }
    }

    private error(e: Error) {
        alert(`Erreur : ${e.message}`);
    }

    private tracksAlreadyMatched(previousTrack: Track, currentTrack: Track): boolean {
        const previousTrackHash = hashTrack(previousTrack);
        const currentTrackHash = hashTrack(currentTrack);
        return this.eloLogService.includes(previousTrackHash, currentTrackHash);
    }

    private tracksAlreadyMatchedBased(currentTrack: Track): boolean {
        const currentTrackHash = hashTrack(currentTrack);
        return this.eloLogService.includes(this.baseTrackHash, currentTrackHash);
    }

    protected eloMatch(previousTrack: Track, currentTrack: Track) {
        this.openEloMatch({
            ad: previousTrack.disc.id,
            at: String(previousTrack.number),
            bd: currentTrack.disc.id,
            bt: String(this.currentTrack.number),
        });
    }

    protected openEloMatch(init: { ad: string, at: string, bd: string, bt: string }) {
        const params = new URLSearchParams(init);
        window.open(`test/elo-match?${params}`, '_blank');
    }

    protected setEloMatchBase(currentTrack: Track) {
        this.baseTrackHash = hashTrack(currentTrack);
    }

    protected eloMatchBased(currentTrack: Track) {
        const {discId: ad, trackNumber: at} = parseTrackHash(this.baseTrackHash);
        this.openEloMatch({
            ad,
            at: String(at),
            bd: currentTrack.disc.id,
            bt: String(this.currentTrack.number),
        });
    }

    protected eloStats(currentTrack: Track) {
        const params = new URLSearchParams({
            discId: currentTrack.disc.id,
            trackNumber: String(this.currentTrack.number),
        });
        window.open(`test/track-elo-stats?${params}`, '_blank');
    }
}

interface State {
    currentCollectionNames?: string[];
}

// TODO à déplacer dans yt-helper
function getYouTubeStartSeconds(track: Track, time = track.startSeconds) {
    const file = track.file;
    const multiTrack = (track.playbackTracks ?? file.tracks).length > 1;
    let start = multiTrack ? Math.floor(time) : time; // YouTube n'accèpte que des entiers, on met undefined si !multitrack et pas de time

    // Youtube ne redémarre pas à 0 si on lui indique exactement 0
    if (multiTrack && !start) {
        start = 0.001; // FIXME : OK  alors que YouTube n'accèpte que des entiers ?
    }

    return start;
}

function enrichDisc(disc: CueDisc, player: PlayerComponent) {

    disc.player = player;

    for (let fileIndex = 0; fileIndex < disc.files.length; ++fileIndex) {
        const file = disc.files[fileIndex];

        for (let trackIndex = 0; trackIndex < file.tracks.length; ++trackIndex) {
            const track = file.tracks[trackIndex];

            Object.defineProperties(track, {
                isCurrent: {
                    get: function () {
                        return this.currentTrack &&
                            this.currentTrack.index === this.index &&
                            this.currentTrack.file.index === this.file.index &&
                            this.currentTrack.disc.index === this.file.disc.index;
                    }
                }
            });
        }
    }

    return disc;
}
